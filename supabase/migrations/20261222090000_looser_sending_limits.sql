-- Looser sending limits (ADR-037).
--
-- The first limits were sized for one person per address. A link is mostly
-- shared in group chats, where many people reach the server from one address
-- (one Wi-Fi, one mobile carrier), so the fourth of them was refused. These
-- limits are sized for a group behind one address. They stop floods, not
-- people.
--
-- Replaces the body only: name, arguments, result values and the
-- service_role-only grant are unchanged, so the running application needs no
-- change. The legacy three-argument wrapper calls this function and gets the
-- same limits.
--
-- Limits (sliding windows):
--   address                  30 per minute, 300 per hour, 1000 per day
--   network                  1000 per hour
--   address to one recipient 30 per 10 minutes, 100 per hour, 300 per day
--   network to one recipient 200 per hour, 600 per day
--   recipient                1000 accepted messages per hour
-- When the recipient has accepted 300 or more messages in the last hour
-- ("under pressure"), the per-pair hourly limits drop to 20 per address and
-- 60 per network.
--
-- A refused attempt no longer uses up the allowance that refused it, so
-- trying again does not push the wait further away for everyone at that
-- address.
create or replace function public.submit_anonymous_message(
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
  if not private.consume_rate_limit('send:client:' || p_client_key || ':60', 30, 60, false) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit('send:client:' || p_client_key || ':3600', 300, 3600, false) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit('send:client:' || p_client_key || ':86400', 1000, 86400, false) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit('send:network:' || p_network_key || ':3600', 1000, 3600, false) then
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
  v_pressure := private.rate_limit_usage('recv:' || v_recipient || ':3600', 3600) >= 300;

  if not v_pressure
    and not private.consume_rate_limit('pair:c:' || v_pair || ':' || v_recipient || ':600', 30, 600, false) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit(
    'pair:c:' || v_pair || ':' || v_recipient || ':3600',
    case when v_pressure then 20 else 100 end,
    3600,
    false
  ) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit('pair:c:' || v_pair || ':' || v_recipient || ':86400', 300, 86400, false) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit(
    'pair:n:' || v_network_pair || ':' || v_recipient || ':3600',
    case when v_pressure then 60 else 200 end,
    3600,
    false
  ) then
    return 'rate_limited';
  end if;
  if not private.consume_rate_limit('pair:n:' || v_network_pair || ':' || v_recipient || ':86400', 600, 86400, false) then
    return 'rate_limited';
  end if;

  -- Aggregate safety limit. Counts accepted messages only.
  if not private.consume_rate_limit('recv:' || v_recipient || ':3600', 1000, 3600, false) then
    return 'rate_limited';
  end if;

  insert into public.messages (recipient_id, body) values (v_recipient_id, v_body);

  return 'sent';
end;
$$;
