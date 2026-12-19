-- Resilient rate limiting, scheduled cleanup support and permission hardening.
-- NOT APPLIED to the hosted project. See docs/DATABASE.md and ADR-017 to ADR-021.
--
-- Builds on 20261218233000_harden_access_and_rate_limits.sql, which is also
-- unapplied on the hosted project; apply both in order.
--
-- Backward compatible ("expand" step): the function signatures used by the
-- application at 241a8f1 keep working as thin wrappers, so this migration can
-- be applied before the new application is deployed. The wrappers are removed
-- later by supabase/deferred/drop_legacy_rpc_signatures.sql (see
-- docs/DEPLOYMENT.md for the order).
--
-- Changes:
--   1. Counters use a sliding-window estimate (current window plus a weighted
--      share of the previous one), so a sender cannot double their allowance
--      by straddling a window boundary. Each row records when it expires.
--   2. Anonymous submissions are limited per sender address, per sender
--      network, per sender and recipient pair, and per recipient. When a
--      recipient is receiving unusually many messages, pair limits tighten so
--      no single sender or small group can use up the recipient's allowance.
--      Pair buckets store only a 24-bit tag of a server-keyed HMAC, never the
--      sender's key, so stored counters cannot link one sender to several
--      recipients.
--   3. Only accepted messages count towards the recipient limit, and the
--      check is exact under concurrency.
--   4. The pause check locks the recipient's profile row, so a message cannot
--      be accepted after a pause has committed.
--   5. Sign-in, sign-up and password reset are also limited per network and
--      per account. Account-level sign-in throttling counts only passwords
--      Supabase actually rejected, applies only to unrecognised devices, is
--      cleared by a successful sign-in, and never blocks password recovery.
--   6. The random in-request cleanup is replaced by
--      private.prune_rate_limit_counters(), meant to be run by pg_cron. This
--      migration does not enable pg_cron or schedule anything; see
--      supabase/ops/schedule-rate-limit-cleanup.sql.
--   7. Tables and sequences created later in schema public by the postgres
--      role no longer receive Supabase's default grants to anon,
--      authenticated and service_role. New tables must be granted explicitly.

-- ---------------------------------------------------------------------------
-- 7. Default privileges
-- ---------------------------------------------------------------------------

-- Supabase grants every API role full access to new tables in public. That
-- makes forgetting a REVOKE a data leak, so remove the default for objects
-- created by the migration role. (Function EXECUTE cannot be revoked per
-- schema because PostgreSQL grants it to PUBLIC globally; every function must
-- keep its explicit REVOKE. tests/integration/permissions.test.ts checks it.)
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. Sliding-window counters
-- ---------------------------------------------------------------------------

alter table private.rate_limit_counters add column expires_at timestamptz;
update private.rate_limit_counters set expires_at = window_start + interval '2 days';
alter table private.rate_limit_counters alter column expires_at set not null;
alter table private.rate_limit_counters
  add constraint rate_limit_counters_hits_nonnegative check (hits >= 0);

create index rate_limit_counters_expires_at_idx
  on private.rate_limit_counters (expires_at);

-- Old signature; replaced below. Dropping it first also drops nothing else:
-- the functions that call it are recreated in this migration.
drop function private.consume_rate_limit(text, integer, integer);

-- Estimated hits in the sliding window ending now: hits in the current fixed
-- window plus the previous window's hits weighted by how much of it still
-- overlaps the sliding window. Read only.
create function private.rate_limit_usage(p_bucket text, p_window_seconds integer)
returns double precision
language plpgsql
stable
set search_path = ''
as $$
declare
  v_epoch double precision := extract(epoch from pg_catalog.now());
  v_start double precision := pg_catalog.floor(v_epoch / p_window_seconds) * p_window_seconds;
  v_elapsed double precision := (v_epoch - v_start) / p_window_seconds;
  v_current integer;
  v_previous integer;
begin
  select c.hits into v_current
  from private.rate_limit_counters as c
  where c.bucket = p_bucket and c.window_start = pg_catalog.to_timestamp(v_start);

  select c.hits into v_previous
  from private.rate_limit_counters as c
  where c.bucket = p_bucket and c.window_start = pg_catalog.to_timestamp(v_start - p_window_seconds);

  return coalesce(v_current, 0) + coalesce(v_previous, 0) * (1 - v_elapsed);
end;
$$;

-- Records one attempt and returns whether the bucket is within p_limit.
--
-- p_count_rejected = true (sender buckets): rejected attempts still count, so
-- a sender who keeps hammering stays limited.
-- p_count_rejected = false (recipient buckets): a rejected attempt is undone,
-- so only accepted messages use up the allowance. The increment holds the
-- counter row lock until the transaction ends, which makes the check exact
-- when submissions race.
create function private.consume_rate_limit(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer,
  p_count_rejected boolean default true
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_epoch double precision := extract(epoch from pg_catalog.now());
  v_start double precision := pg_catalog.floor(v_epoch / p_window_seconds) * p_window_seconds;
  v_window_start timestamptz := pg_catalog.to_timestamp(v_start);
  v_elapsed double precision := (v_epoch - v_start) / p_window_seconds;
  v_hits integer;
  v_previous integer;
begin
  if p_bucket is null or p_limit is null or p_limit < 1
    or p_window_seconds is null or p_window_seconds < 1 then
    raise exception 'consume_rate_limit: invalid arguments' using errcode = '22023';
  end if;

  insert into private.rate_limit_counters as c (bucket, window_start, hits, expires_at)
  values (
    p_bucket,
    v_window_start,
    1,
    -- The window stays relevant while it is the previous window of the next.
    v_window_start + pg_catalog.make_interval(secs => 2 * p_window_seconds)
  )
  on conflict (bucket, window_start) do update set hits = c.hits + 1
  returning c.hits into v_hits;

  select c.hits into v_previous
  from private.rate_limit_counters as c
  where c.bucket = p_bucket
    and c.window_start = pg_catalog.to_timestamp(v_start - p_window_seconds);

  if v_hits + coalesce(v_previous, 0) * (1 - v_elapsed) <= p_limit then
    return true;
  end if;

  if not p_count_rejected then
    update private.rate_limit_counters as c
    set hits = c.hits - 1
    where c.bucket = p_bucket and c.window_start = v_window_start;
  end if;

  return false;
end;
$$;

revoke all on function private.rate_limit_usage(text, integer)
  from public, anon, authenticated, service_role;
revoke all on function private.consume_rate_limit(text, integer, integer, boolean)
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Cleanup
-- ---------------------------------------------------------------------------

-- Deletes expired counters in batches so a large backlog never holds long
-- locks. Returns the number of rows deleted. Intended for pg_cron, running as
-- postgres; not callable through the API.
create function private.prune_rate_limit_counters(p_batch_size integer default 5000, p_max_batches integer default 100)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_deleted bigint := 0;
  v_batch bigint;
begin
  if p_batch_size < 1 or p_max_batches < 1 then
    raise exception 'prune_rate_limit_counters: invalid arguments' using errcode = '22023';
  end if;

  for i in 1..p_max_batches loop
    delete from private.rate_limit_counters as c
    where c.ctid in (
      select e.ctid
      from private.rate_limit_counters as e
      where e.expires_at < pg_catalog.now()
      limit p_batch_size
    );
    get diagnostics v_batch = row_count;
    v_deleted := v_deleted + v_batch;
    exit when v_batch < p_batch_size;
  end loop;

  return v_deleted;
end;
$$;

revoke all on function private.prune_rate_limit_counters(integer, integer)
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2 to 4. Anonymous message submission
-- ---------------------------------------------------------------------------

-- Returns one of: 'sent', 'invalid', 'not_found', 'paused', 'rate_limited'.
--
-- All keys are opaque HMACs computed by the Next.js server with
-- HINTLY_RATE_LIMIT_SECRET; the database never sees an address:
--   p_client_key        the sender's IPv4 address or IPv6 /64
--   p_network_key       the IPv4 /24 or IPv6 /48 it belongs to
--   p_pair_key          HMAC of (client, recipient username)
--   p_network_pair_key  HMAC of (network, recipient username)
-- Only the first 6 hex characters (24 bits) of the pair keys are stored. A
-- stored pair tag therefore stands for many possible senders, and the same
-- sender's tags for different recipients are unrelated, so the counters do
-- not record who wrote to whom. Neither key is stored with the message.
--
-- Limits (sliding windows):
--   sender address           5 per minute, 30 per hour, 100 per day
--   sender network           120 per hour
--   sender to one recipient  3 per 10 minutes, 5 per hour, 10 per day
--   network to one recipient 10 per hour, 30 per day
--   recipient                200 accepted messages per hour
-- When the recipient has accepted 50 or more messages in the last hour
-- ("under pressure"), the per-pair hourly limits drop to 1 per sender address
-- and 3 per network.
create function public.submit_anonymous_message(
  p_username text,
  p_body text,
  p_client_key text,
  p_network_key text,
  p_pair_key text,
  p_network_pair_key text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Trim all leading and trailing whitespace (btrim() strips only spaces).
  v_body text := pg_catalog.regexp_replace(coalesce(p_body, ''), '^\s+|\s+$', '', 'g');
  v_recipient_id uuid;
  v_accepting boolean;
  v_recipient text;
  v_pressure boolean;
  v_pair text;
  v_network_pair text;
begin
  if p_client_key is null or pg_catalog.char_length(p_client_key) not between 32 and 128
    or p_network_key is null or pg_catalog.char_length(p_network_key) not between 32 and 128
    or p_pair_key is null or pg_catalog.char_length(p_pair_key) not between 32 and 128
    or p_network_pair_key is null or pg_catalog.char_length(p_network_pair_key) not between 32 and 128 then
    raise exception 'submit_anonymous_message: invalid sender keys' using errcode = '22023';
  end if;

  -- Reduce precision here, whatever the caller sends.
  v_pair := pg_catalog.left(p_pair_key, 6);
  v_network_pair := pg_catalog.left(p_network_pair_key, 6);

  if pg_catalog.char_length(v_body) not between 1 and 2000 then
    return 'invalid';
  end if;

  -- Sender limits run before the recipient lookup, so probing usernames also
  -- uses up the caller's allowance. Checked one at a time: a rejected check
  -- stops before the next bucket is touched.
  if not private.consume_rate_limit('send:client:' || p_client_key || ':60', 5, 60) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit('send:client:' || p_client_key || ':3600', 30, 3600) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit('send:client:' || p_client_key || ':86400', 100, 86400) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit('send:network:' || p_network_key || ':3600', 120, 3600) then
    return 'rate_limited';
  end if;

  -- FOR SHARE waits for an in-flight pause to commit and then reads the new
  -- value, so no message is accepted after the recipient pauses. It does not
  -- block other submissions.
  select p.id, p.accepting_messages
    into v_recipient_id, v_accepting
  from public.profiles as p
  where p.username = pg_catalog.lower(pg_catalog.btrim(p_username))
  for share;

  if v_recipient_id is null then
    return 'not_found';
  end if;

  if not v_accepting then
    return 'paused';
  end if;

  v_recipient := v_recipient_id::text;
  v_pressure := private.rate_limit_usage('recv:' || v_recipient || ':3600', 3600) >= 50;

  if not v_pressure
    and not private.consume_rate_limit('pair:c:' || v_pair || ':' || v_recipient || ':600', 3, 600) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit(
    'pair:c:' || v_pair || ':' || v_recipient || ':3600',
    case when v_pressure then 1 else 5 end,
    3600
  ) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit('pair:c:' || v_pair || ':' || v_recipient || ':86400', 10, 86400) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit(
    'pair:n:' || v_network_pair || ':' || v_recipient || ':3600',
    case when v_pressure then 3 else 10 end,
    3600
  ) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit('pair:n:' || v_network_pair || ':' || v_recipient || ':86400', 30, 86400) then
    return 'rate_limited';
  end if;

  -- Aggregate safety limit. Counts accepted messages only.
  if not private.consume_rate_limit('recv:' || v_recipient || ':3600', 200, 3600, false) then
    return 'rate_limited';
  end if;

  insert into public.messages (recipient_id, body) values (v_recipient_id, v_body);

  return 'sent';
end;
$$;

comment on function public.submit_anonymous_message(text, text, text, text, text, text) is
  'The only write path for messages. Executable by service_role only; called by the Next.js server after validation.';

revoke all on function public.submit_anonymous_message(text, text, text, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.submit_anonymous_message(text, text, text, text, text, text) to service_role;

-- LEGACY (application at 241a8f1). Replaces the body of the 3-argument
-- function from 20261218233000 with a wrapper, keeping its name, arguments,
-- result values and service_role-only grant, so the old deployment keeps
-- working until the new one is live. The old application sends only an HMAC
-- of the full IP address, so during the transition that key stands in for the
-- network, and the pair tags are derived in the database from it. Those tags
-- are weaker (reversible by anyone who can read the counters), which is
-- acceptable only for the short transition window. Removed by
-- supabase/deferred/drop_legacy_rpc_signatures.sql.
create or replace function public.submit_anonymous_message(p_username text, p_body text, p_client_key text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pair text;
begin
  if p_client_key is null or pg_catalog.char_length(p_client_key) not between 32 and 128 then
    raise exception 'submit_anonymous_message: invalid client key' using errcode = '22023';
  end if;
  v_pair := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(
      'legacy-pair:' || p_client_key || ':' || pg_catalog.lower(pg_catalog.btrim(coalesce(p_username, ''))),
      'UTF8'
    )),
    'hex'
  );
  return public.submit_anonymous_message(p_username, p_body, p_client_key, p_client_key, v_pair, v_pair);
end;
$$;

comment on function public.submit_anonymous_message(text, text, text) is
  'LEGACY compatibility wrapper for the application at 241a8f1. Executable by service_role only. Drop with supabase/deferred/drop_legacy_rpc_signatures.sql.';

revoke all on function public.submit_anonymous_message(text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.submit_anonymous_message(text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Authentication limits
-- ---------------------------------------------------------------------------

-- Returns true when the action is allowed. Keys are server-computed HMACs:
-- client and network as above, account = the normalised email address,
-- device = a device identifier taken from a signed "known device" cookie that
-- this browser received after signing in to this account (null when absent or
-- invalid). See ADR-021.
--
--   sign_in         address 10 per 15 min and network 100 per 15 min (every
--                   attempt). Then, for a recognised device: allowed unless
--                   that device has 5 or more failed passwords in 15 min.
--                   Otherwise: allowed unless the account has 10 or more
--                   failed passwords in 15 min. Refused attempts never touch
--                   the account or device counters, so they cannot extend a
--                   throttle; only passwords Supabase actually rejected count
--                   (record_failed_sign_in), and a successful sign-in clears
--                   the account's failures (record_successful_sign_in).
--   sign_up         address 5 per hour, network 20 per hour (every attempt);
--                   account 3 per hour (allowed requests only)
--   password_reset  address 5 per hour, network 20 per hour (every attempt);
--                   account 5 per hour (allowed requests only). Independent of
--                   sign-in failures, so recovery stays available.
create function public.check_auth_rate_limit(
  p_action text,
  p_client_key text,
  p_network_key text,
  p_account_key text,
  p_device_key text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_client_key is null or pg_catalog.char_length(p_client_key) not between 32 and 128
    or p_network_key is null or pg_catalog.char_length(p_network_key) not between 32 and 128
    or p_account_key is null or pg_catalog.char_length(p_account_key) not between 32 and 128
    or (p_device_key is not null and pg_catalog.char_length(p_device_key) not between 32 and 128) then
    raise exception 'check_auth_rate_limit: invalid keys' using errcode = '22023';
  end if;

  case p_action
    when 'sign_in' then
      if not private.consume_rate_limit('auth:sign_in:client:' || p_client_key || ':900', 10, 900) then
        return false;
      end if;
      if not private.consume_rate_limit('auth:sign_in:network:' || p_network_key || ':900', 100, 900) then
        return false;
      end if;
      if p_device_key is not null
        and private.rate_limit_usage('auth:sign_in_failed:device:' || p_device_key || ':900', 900) < 5 then
        return true;
      end if;
      return private.rate_limit_usage('auth:sign_in_failed:account:' || p_account_key || ':900', 900) < 10;
    when 'sign_up' then
      if not private.consume_rate_limit('auth:sign_up:client:' || p_client_key || ':3600', 5, 3600) then
        return false;
      end if;
      if not private.consume_rate_limit('auth:sign_up:network:' || p_network_key || ':3600', 20, 3600) then
        return false;
      end if;
      return private.consume_rate_limit('auth:sign_up:account:' || p_account_key || ':3600', 3, 3600, false);
    when 'password_reset' then
      if not private.consume_rate_limit('auth:password_reset:client:' || p_client_key || ':3600', 5, 3600) then
        return false;
      end if;
      if not private.consume_rate_limit('auth:password_reset:network:' || p_network_key || ':3600', 20, 3600) then
        return false;
      end if;
      return private.consume_rate_limit('auth:password_reset:account:' || p_account_key || ':3600', 5, 3600, false);
    else
      raise exception 'check_auth_rate_limit: unknown action' using errcode = '22023';
  end case;
end;
$$;

revoke all on function public.check_auth_rate_limit(text, text, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.check_auth_rate_limit(text, text, text, text, text) to service_role;

-- Called by the server only after Supabase Auth rejected a password for an
-- attempt that check_auth_rate_limit allowed.
create function public.record_failed_sign_in(p_account_key text, p_device_key text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_account_key is null or pg_catalog.char_length(p_account_key) not between 32 and 128
    or (p_device_key is not null and pg_catalog.char_length(p_device_key) not between 32 and 128) then
    raise exception 'record_failed_sign_in: invalid keys' using errcode = '22023';
  end if;
  perform private.consume_rate_limit('auth:sign_in_failed:account:' || p_account_key || ':900', 2147483647, 900);
  if p_device_key is not null then
    perform private.consume_rate_limit('auth:sign_in_failed:device:' || p_device_key || ':900', 2147483647, 900);
  end if;
end;
$$;

-- Called by the server after a successful sign-in or password reset. Clears
-- the account's failure counters, so an earlier attack does not keep
-- throttling the owner's other browsers.
create function public.record_successful_sign_in(p_account_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_account_key is null or pg_catalog.char_length(p_account_key) not between 32 and 128 then
    raise exception 'record_successful_sign_in: invalid key' using errcode = '22023';
  end if;
  delete from private.rate_limit_counters as c
  where c.bucket = 'auth:sign_in_failed:account:' || p_account_key || ':900';
end;
$$;

revoke all on function public.record_failed_sign_in(text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.record_failed_sign_in(text, text) to service_role;

revoke all on function public.record_successful_sign_in(text)
  from public, anon, authenticated, service_role;
grant execute on function public.record_successful_sign_in(text) to service_role;

-- LEGACY (application at 241a8f1). Same name, arguments and grant as in
-- 20261218233000. The old application has no network, account or device key,
-- so its address key stands in for all three: the old per-address behaviour.
-- Removed by supabase/deferred/drop_legacy_rpc_signatures.sql.
create or replace function public.check_auth_rate_limit(p_action text, p_client_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.check_auth_rate_limit(p_action, p_client_key, p_client_key, p_client_key, null);
end;
$$;

comment on function public.check_auth_rate_limit(text, text) is
  'LEGACY compatibility wrapper for the application at 241a8f1. Executable by service_role only. Drop with supabase/deferred/drop_legacy_rpc_signatures.sql.';

revoke all on function public.check_auth_rate_limit(text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.check_auth_rate_limit(text, text) to service_role;
