-- Retired usernames.
--
-- When an account is deleted its profile row goes (auth.users cascade), and
-- its username would be free for anyone to take. Someone could then claim the
-- name and receive messages meant for the person who left. To stop that, a
-- deleted profile's username is retired for good.
--
-- Only a SHA-256 hash of the username is kept, never the name itself and never
-- a link to the account. The hash is enough to refuse the name again. It is
-- not a strong secret: usernames are short, so a hash can be guessed by trying
-- names. It keeps the list from being a readable directory of people who left.
--
-- Usernames are already lowercase by constraint, so hashing the exact value is
-- enough to catch every spelling of the same name.

create table private.retired_usernames (
  username_hash bytea primary key,
  retired_at timestamptz not null default now()
);

alter table private.retired_usernames enable row level security;
revoke all on table private.retired_usernames from public, anon, authenticated, service_role;

-- Records the username of a deleted profile. Trigger-only.
create function private.retire_username()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.retired_usernames (username_hash)
  values (pg_catalog.sha256(pg_catalog.convert_to(old.username, 'UTF8')))
  on conflict do nothing;
  return old;
end;
$$;

-- Refuses a new profile whose username was retired. Raises the same SQLSTATE
-- as the unique constraint, so the app shows "That username is taken."
create function private.reject_retired_username()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from private.retired_usernames
    where username_hash = pg_catalog.sha256(pg_catalog.convert_to(new.username, 'UTF8'))
  ) then
    raise exception using errcode = '23505', message = 'username retired';
  end if;
  return new;
end;
$$;

revoke all on function private.retire_username() from public, anon, authenticated, service_role;
revoke all on function private.reject_retired_username()
  from public, anon, authenticated, service_role;

create trigger profiles_retire_username
  after delete on public.profiles
  for each row execute function private.retire_username();

create trigger profiles_reject_retired_username
  before insert on public.profiles
  for each row execute function private.reject_retired_username();
