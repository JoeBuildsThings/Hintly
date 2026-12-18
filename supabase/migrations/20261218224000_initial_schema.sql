-- Hintly initial schema.
-- Recipients authenticate. Senders submit through a narrowly scoped server-side RPC.
-- Sender identity is not collected or stored by this schema.

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  username text NOT NULL,
  display_name text,
  accepting_messages boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_username_format CHECK (
    username = lower(username)
    AND username ~ '^[a-z0-9_]{3,24}$'
  ),
  CONSTRAINT profiles_username_reserved CHECK (
    username <> ALL (ARRAY[
      'about', 'admin', 'api', 'auth', 'callback', 'dashboard',
      'help', 'inbox', 'j', 'login', 'logout', 'messages',
      'new', 'privacy', 'root', 'settings', 'signup', 'support',
      'terms', 'undefined', 'null'
    ]::text[])
  ),
  CONSTRAINT profiles_display_name_length CHECK (
    display_name IS NULL OR char_length(display_name) <= 80
  )
);

CREATE UNIQUE INDEX profiles_username_unique_idx
  ON public.profiles (username);

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  CONSTRAINT messages_body_length CHECK (
    char_length(btrim(body)) BETWEEN 1 AND 2000
  )
);

CREATE INDEX messages_recipient_created_idx
  ON public.messages (recipient_id, created_at DESC);

CREATE INDEX messages_recipient_unread_idx
  ON public.messages (recipient_id, created_at DESC)
  WHERE read_at IS NULL;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY messages_select_own
  ON public.messages
  FOR SELECT
  TO authenticated
  USING (recipient_id = (SELECT auth.uid()));

CREATE POLICY messages_update_own
  ON public.messages
  FOR UPDATE
  TO authenticated
  USING (recipient_id = (SELECT auth.uid()))
  WITH CHECK (recipient_id = (SELECT auth.uid()));

CREATE POLICY messages_delete_own
  ON public.messages
  FOR DELETE
  TO authenticated
  USING (recipient_id = (SELECT auth.uid()));

REVOKE ALL ON TABLE public.profiles FROM anon, PUBLIC;
REVOKE ALL ON TABLE public.messages FROM anon, PUBLIC;

GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (username, display_name, accepting_messages)
  ON TABLE public.profiles TO authenticated;

GRANT SELECT, DELETE ON TABLE public.messages TO authenticated;
GRANT UPDATE (read_at) ON TABLE public.messages TO authenticated;

CREATE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  requested_username text;
  resolved_username text;
  resolved_display_name text;
BEGIN
  requested_username := pg_catalog.nullif(
    pg_catalog.lower(pg_catalog.btrim(NEW.raw_user_meta_data ->> 'username')),
    ''
  );

  IF requested_username IS NULL THEN
    resolved_username := 'user_' || pg_catalog.left(
      pg_catalog.replace(NEW.id::text, '-', ''),
      16
    );
  ELSE
    IF requested_username !~ '^[a-z0-9_]{3,24}$'
      OR requested_username = ANY (ARRAY[
        'about', 'admin', 'api', 'auth', 'callback', 'dashboard',
        'help', 'inbox', 'j', 'login', 'logout', 'messages',
        'new', 'privacy', 'root', 'settings', 'signup', 'support',
        'terms', 'undefined', 'null'
      ]::text[])
    THEN
      RAISE EXCEPTION 'Invalid username'
        USING ERRCODE = '22023';
    END IF;

    resolved_username := requested_username;
  END IF;

  resolved_display_name := pg_catalog.nullif(
    pg_catalog.left(
      pg_catalog.btrim(NEW.raw_user_meta_data ->> 'display_name'),
      80
    ),
    ''
  );

  INSERT INTO public.profiles (id, username, display_name)
  VALUES (NEW.id, resolved_username, resolved_display_name);

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE FUNCTION public.get_public_profile(p_username text)
RETURNS TABLE (
  username text,
  display_name text,
  accepting_messages boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.username, p.display_name, p.accepting_messages
  FROM public.profiles AS p
  WHERE p.username = pg_catalog.lower(pg_catalog.btrim(p_username))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_profile(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(text)
  TO anon, authenticated;

CREATE FUNCTION public.submit_anonymous_message(
  p_username text,
  p_body text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  inserted_rows integer;
BEGIN
  IF p_username IS NULL OR p_body IS NULL THEN
    RAISE EXCEPTION 'Invalid message submission'
      USING ERRCODE = '22023';
  END IF;

  IF pg_catalog.char_length(pg_catalog.btrim(p_body)) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'Invalid message submission'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.messages (recipient_id, body)
  SELECT p.id, pg_catalog.btrim(p_body)
  FROM public.profiles AS p
  WHERE p.username = pg_catalog.lower(pg_catalog.btrim(p_username))
    AND p.accepting_messages = true;

  GET DIAGNOSTICS inserted_rows = ROW_COUNT;

  IF inserted_rows = 0 THEN
    RAISE EXCEPTION 'Recipient unavailable'
      USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_anonymous_message(text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_anonymous_message(text, text)
  TO service_role;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;

COMMENT ON TABLE public.profiles IS
  'Recipient accounts. Public profile fields are exposed only through get_public_profile().';
COMMENT ON TABLE public.messages IS
  'Private messages owned by the recipient. Sender identity is not stored.';
COMMENT ON FUNCTION public.submit_anonymous_message(text, text) IS
  'Server-only message submission. Execute with a secret server credential after application rate limiting and validation.';
