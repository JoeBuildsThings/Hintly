-- Hintly initial schema: recipient profiles, anonymous messages and a shared
-- rate limiter for public submissions.
--
-- Security model (see docs/SECURITY.md):
--   * Row Level Security is enabled on every table.
--   * Table privileges are granted explicitly. Supabase's default grants to
--     anon, authenticated and service_role are revoked first.
--   * Anonymous visitors have no table access at all. They can only look up
--     the public fields of a profile through get_public_profile().
--   * Messages are written only through submit_message(), which is executable
--     by service_role alone, so every submission passes the server-side
--     validation and rate limiting in the Next.js application.
--   * No sender identity or sender metadata is stored with a message.

-- ---------------------------------------------------------------------------
-- Private schema (not exposed through the Data API)
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  display_name text,
  accepting_messages boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_key unique (username),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,30}$'),
  constraint profiles_username_not_reserved check (
    username not in (
      'admin', 'administrator', 'api', 'auth', 'help', 'hintly', 'inbox', 'login',
      'moderator', 'official', 'root', 'security', 'settings', 'signup', 'staff',
      'support', 'system'
    )
  ),
  constraint profiles_display_name_length check (
    display_name is null or (char_length(display_name) between 1 and 50 and display_name ~ '\S')
  )
);

comment on table public.profiles is
  'One recipient profile per auth user. Only the owner can read the full row; public fields are exposed through get_public_profile().';

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

alter table public.profiles enable row level security;

revoke all on table public.profiles from public, anon, authenticated, service_role;
grant select on table public.profiles to authenticated;
grant insert (id, username, display_name) on table public.profiles to authenticated;
-- Usernames cannot be changed after creation: changing one would break shared
-- links and let someone else claim the old name.
grant update (display_name, accepting_messages) on table public.profiles to authenticated;

create policy "Owners can read their profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));

create policy "Owners can update their profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Messages
-- ---------------------------------------------------------------------------

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint messages_body_length check (char_length(body) between 1 and 1000),
  -- btrim() strips only spaces; require at least one non-whitespace character.
  constraint messages_body_not_blank check (body ~ '\S')
);

comment on table public.messages is
  'Anonymous messages. Stores no sender identity or sender metadata. Written only by submit_message().';

create index messages_recipient_created_idx on public.messages (recipient_id, created_at desc);

alter table public.messages enable row level security;

revoke all on table public.messages from public, anon, authenticated, service_role;
grant select, delete on table public.messages to authenticated;
grant update (read_at) on table public.messages to authenticated;

create policy "Recipients can read their messages"
  on public.messages for select to authenticated
  using (recipient_id = (select auth.uid()));

create policy "Recipients can mark their messages as read"
  on public.messages for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

create policy "Recipients can delete their messages"
  on public.messages for delete to authenticated
  using (recipient_id = (select auth.uid()));

-- No insert policy exists: authenticated and anonymous users cannot insert
-- messages directly.

-- ---------------------------------------------------------------------------
-- Shared fixed-window rate limiter (ADR-006, ADR-013)
-- ---------------------------------------------------------------------------

create table private.rate_limit_counters (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null,
  primary key (bucket, window_start)
);

alter table private.rate_limit_counters enable row level security;
revoke all on table private.rate_limit_counters from public, anon, authenticated, service_role;

-- Records one hit in the current window for p_bucket and returns whether the
-- bucket is still within p_limit.
create function private.consume_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_window_start timestamptz := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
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

revoke all on function private.consume_rate_limit(text, integer, integer) from public, anon, authenticated, service_role;
revoke all on function private.set_updated_at() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Public profile lookup
-- ---------------------------------------------------------------------------

create function public.get_public_profile(p_username text)
returns table (username text, display_name text, accepting_messages boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, p.display_name, p.accepting_messages
  from public.profiles p
  where p.username = lower(btrim(p_username));
$$;

comment on function public.get_public_profile(text) is
  'Returns only the intentionally public fields of a profile, for the public message page.';

revoke all on function public.get_public_profile(text) from public, anon, authenticated, service_role;
grant execute on function public.get_public_profile(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Anonymous message submission
-- ---------------------------------------------------------------------------

-- Returns one of: 'sent', 'invalid', 'not_found', 'paused', 'rate_limited'.
-- p_client_key is an opaque HMAC of request signals computed by the server; it
-- is used only as a short-lived rate-limit bucket and is never stored with the
-- message.
create function public.submit_message(p_username text, p_body text, p_client_key text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Trim all leading and trailing whitespace (btrim() strips only spaces).
  v_body text := regexp_replace(coalesce(p_body, ''), '^\s+|\s+$', '', 'g');
  v_recipient_id uuid;
  v_accepting boolean;
begin
  if p_client_key is null or char_length(p_client_key) not between 32 and 128 then
    raise exception 'submit_message: invalid client key';
  end if;

  if char_length(v_body) < 1 or char_length(v_body) > 1000 then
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
  from public.profiles p
  where p.username = lower(btrim(p_username));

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
  if random() < 0.02 then
    delete from private.rate_limit_counters where window_start < now() - interval '2 hours';
  end if;

  return 'sent';
end;
$$;

comment on function public.submit_message(text, text, text) is
  'The only write path for messages. Executable by service_role only; called by the Next.js server after validation.';

revoke all on function public.submit_message(text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.submit_message(text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Authentication rate limits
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
  if p_client_key is null or char_length(p_client_key) not between 32 and 128 then
    raise exception 'check_auth_rate_limit: invalid client key';
  end if;

  case p_action
    when 'sign_in' then
      return private.consume_rate_limit('auth:sign_in:900:' || p_client_key, 10, 900);
    when 'sign_up' then
      return private.consume_rate_limit('auth:sign_up:3600:' || p_client_key, 5, 3600);
    when 'password_reset' then
      return private.consume_rate_limit('auth:password_reset:3600:' || p_client_key, 5, 3600);
    else
      raise exception 'check_auth_rate_limit: unknown action';
  end case;
end;
$$;

revoke all on function public.check_auth_rate_limit(text, text) from public, anon, authenticated, service_role;
grant execute on function public.check_auth_rate_limit(text, text) to service_role;
