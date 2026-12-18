-- Hardens the initial schema (20261218223934_initial_schema.sql, already
-- applied to the hosted project) and adds database rate limiting.
-- See docs/DATABASE.md and ADR-012 to ADR-014.
--
-- Changes:
--   1. Revokes Supabase's default table grants and re-grants only what the
--      application uses. Before this, `authenticated` kept every default
--      privilege (for example UPDATE on messages.body, TRUNCATE) and
--      `service_role` could read every message.
--   2. Profiles are created by the signed-in user during onboarding instead of
--      by an auth.users trigger, so choosing a taken or invalid username
--      produces a form error instead of a failed signup.
--   3. Usernames become immutable: changing one would break shared links and
--      let someone else claim the old name.
--   4. Messages must contain a non-whitespace character (btrim() strips only
--      spaces, so newline-only bodies were accepted).
--   5. Replaces submit_anonymous_message(text, text) with a version that takes
--      a server-computed client key, applies shared rate limits in the
--      database and returns a status instead of raising.
--   6. Adds check_auth_rate_limit() for sign-in, sign-up and password reset.

-- ---------------------------------------------------------------------------
-- 1. Least-privilege table grants
-- ---------------------------------------------------------------------------

revoke all on table public.profiles from public, anon, authenticated, service_role;
revoke all on table public.messages from public, anon, authenticated, service_role;

grant select on table public.profiles to authenticated;
grant insert (id, username, display_name) on table public.profiles to authenticated;
grant update (display_name, accepting_messages) on table public.profiles to authenticated;

grant select, delete on table public.messages to authenticated;
grant update (read_at) on table public.messages to authenticated;

-- No insert policy exists on messages: no API role can insert directly.

-- ---------------------------------------------------------------------------
-- 2. Profile creation during onboarding
-- ---------------------------------------------------------------------------

drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

create policy profiles_insert_own
  on public.profiles
  for insert
  to authenticated
  with check (id = (select auth.uid()));

-- Trigger-only function; it must not be callable through the API.
revoke all on function public.set_updated_at() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3 and 4. Constraints
-- ---------------------------------------------------------------------------

alter table public.profiles drop constraint profiles_username_reserved;
alter table public.profiles add constraint profiles_username_reserved check (
  username <> all (array[
    'about', 'admin', 'administrator', 'api', 'auth', 'callback', 'dashboard',
    'help', 'hintly', 'inbox', 'j', 'login', 'logout', 'messages', 'moderator',
    'new', 'null', 'official', 'onboarding', 'privacy', 'root', 'security',
    'settings', 'signup', 'staff', 'support', 'system', 'terms', 'u', 'undefined'
  ]::text[])
);

alter table public.profiles drop constraint profiles_display_name_length;
alter table public.profiles add constraint profiles_display_name_length check (
  display_name is null or (char_length(display_name) between 1 and 80 and display_name ~ '\S')
);

alter table public.messages drop constraint messages_body_length;
alter table public.messages add constraint messages_body_length check (
  char_length(body) between 1 and 2000
);
-- btrim() strips only spaces; require at least one non-whitespace character.
alter table public.messages add constraint messages_body_not_blank check (body ~ '\S');

-- ---------------------------------------------------------------------------
-- Shared fixed-window rate limiter (not exposed through the Data API)
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;

create table private.rate_limit_counters (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null,
  primary key (bucket, window_start)
);

alter table private.rate_limit_counters enable row level security;
revoke all on table private.rate_limit_counters from public, anon, authenticated, service_role;

-- Records one hit in the current window for p_bucket and returns whether the
-- bucket is still within p_limit. Called only from security-definer functions.
create function private.consume_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_window_start timestamptz := pg_catalog.to_timestamp(
    pg_catalog.floor(extract(epoch from pg_catalog.now()) / p_window_seconds) * p_window_seconds
  );
  v_hits integer;
begin
  insert into private.rate_limit_counters as c (bucket, window_start, hits)
  values (p_bucket, v_window_start, 1)
  on conflict (bucket, window_start) do update set hits = c.hits + 1
  returning c.hits into v_hits;

  return v_hits <= p_limit;
end;
$$;

revoke all on function private.consume_rate_limit(text, integer, integer)
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Anonymous message submission
-- ---------------------------------------------------------------------------

drop function if exists public.submit_anonymous_message(text, text);

-- Returns one of: 'sent', 'invalid', 'not_found', 'paused', 'rate_limited'.
-- p_client_key is an opaque HMAC of the visitor's IP computed by the server;
-- it is used only as a short-lived rate-limit bucket and is never stored with
-- the message.
create function public.submit_anonymous_message(p_username text, p_body text, p_client_key text)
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
begin
  if p_client_key is null or pg_catalog.char_length(p_client_key) not between 32 and 128 then
    raise exception 'submit_anonymous_message: invalid client key' using errcode = '22023';
  end if;

  if pg_catalog.char_length(v_body) not between 1 and 2000 then
    return 'invalid';
  end if;

  -- Per-client limits run before the recipient lookup, so probing usernames
  -- also consumes the caller's allowance.
  if not private.consume_rate_limit('client:60:' || p_client_key, 5, 60)
    or not private.consume_rate_limit('client:3600:' || p_client_key, 30, 3600) then
    return 'rate_limited';
  end if;

  select p.id, p.accepting_messages
    into v_recipient_id, v_accepting
  from public.profiles as p
  where p.username = pg_catalog.lower(pg_catalog.btrim(p_username));

  if v_recipient_id is null then
    return 'not_found';
  end if;

  -- Checked at write time, so a paused inbox rejects submissions even if the
  -- form was loaded before the recipient paused it.
  if not v_accepting then
    return 'paused';
  end if;

  if not private.consume_rate_limit('recipient:3600:' || v_recipient_id::text, 200, 3600) then
    return 'rate_limited';
  end if;

  insert into public.messages (recipient_id, body) values (v_recipient_id, v_body);

  -- Opportunistic cleanup of expired rate-limit windows.
  if pg_catalog.random() < 0.02 then
    delete from private.rate_limit_counters
    where window_start < pg_catalog.now() - interval '2 hours';
  end if;

  return 'sent';
end;
$$;

comment on function public.submit_anonymous_message(text, text, text) is
  'The only write path for messages. Executable by service_role only; called by the Next.js server after validation.';

revoke all on function public.submit_anonymous_message(text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.submit_anonymous_message(text, text, text) to service_role;

-- Public lookup stays as defined in the initial migration; make its grants
-- explicit.
revoke all on function public.get_public_profile(text) from public, anon, authenticated, service_role;
grant execute on function public.get_public_profile(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Authentication rate limits
-- ---------------------------------------------------------------------------

-- Supabase Auth applies its own per-IP limits, but requests made from the
-- Next.js server all arrive from the server's addresses. The server therefore
-- calls this function, keyed by the visitor's client key, before each
-- sign-in, sign-up or password-reset request. Returns true when allowed.
create function public.check_auth_rate_limit(p_action text, p_client_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_client_key is null or pg_catalog.char_length(p_client_key) not between 32 and 128 then
    raise exception 'check_auth_rate_limit: invalid client key' using errcode = '22023';
  end if;

  case p_action
    when 'sign_in' then
      return private.consume_rate_limit('auth:sign_in:900:' || p_client_key, 10, 900);
    when 'sign_up' then
      return private.consume_rate_limit('auth:sign_up:3600:' || p_client_key, 5, 3600);
    when 'password_reset' then
      return private.consume_rate_limit('auth:password_reset:3600:' || p_client_key, 5, 3600);
    else
      raise exception 'check_auth_rate_limit: unknown action' using errcode = '22023';
  end case;
end;
$$;

revoke all on function public.check_auth_rate_limit(text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.check_auth_rate_limit(text, text) to service_role;
