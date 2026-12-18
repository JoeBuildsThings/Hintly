# Hintly database

**Project:** `Hintly`  
**Supabase reference:** `vnjxgoutdlpiaqdnayfg`  
**Region:** `eu-west-1`  
**Migration:** `supabase/migrations/20261218223934_initial_schema.sql`  
**Status:** Applied and verified on 2026-12-18.

## Data model

### `profiles`

One recipient profile per Supabase Auth user.

- `id`: UUID primary key referencing `auth.users(id)`, cascading on account deletion.
- `username`: unique lowercase handle, 3 to 24 characters, restricted to letters, numbers and underscores.
- `display_name`: optional public display name, maximum 80 characters.
- `accepting_messages`: server-enforced pause switch, default true.
- `created_at`, `updated_at`: timestamps.

A database trigger creates the profile when an Auth user is created. A supplied username is validated. If no username is supplied, such as during an OAuth signup, a deterministic user handle is generated from the Auth UUID. The recipient can change it later subject to uniqueness and validation.

### `messages`

Messages belong to one recipient.

- `id`: UUID primary key.
- `recipient_id`: foreign key to `profiles(id)`, cascading on account deletion.
- `body`: trimmed text, 1 to 2,000 characters.
- `created_at`: timestamp.
- `read_at`: nullable timestamp set by the recipient's inbox.

No sender name, email, account ID, or sender identity field is stored.

## Access model

Row Level Security is enabled on both tables.

- Anonymous users have no direct table privileges.
- Authenticated recipients can select only their own profile and messages.
- Recipients can update only their own profile's `username`, `display_name`, and `accepting_messages` columns.
- Recipients can update only the `read_at` column on their own messages and can delete only their own messages.
- Public profile lookup is exposed through `get_public_profile(username)`, which returns only username, display name and the message-acceptance state. It does not grant public table access.
- Anonymous message insertion is exposed through `submit_anonymous_message(username, body)`, but execution is granted only to `service_role`. It is not executable by `anon` or `authenticated`.

The application must call the submission function from a server-only route using a Supabase secret key. That route must validate the request and apply shared rate limiting before invoking the function. Never expose the secret key to browser code.

## Migration and verification

The initial migration is committed on the active feature branch and was applied through Supabase's tracked migration API. The recorded migration version matches the filename prefix.

Post-application checks confirmed:

- Both tables exist and are empty.
- RLS is enabled on both tables.
- Five expected ownership policies exist.
- Anonymous table SELECT privileges are absent.
- Anonymous execution of the message submission function is denied.
- The server role can execute the message submission function.
- Security-definer functions use an empty search path.
- The auth-user and profile-update triggers exist.
- Recipient and unread-message indexes exist.

## Remaining work and limits

The database layer is not the finished product. The Next.js app still needs Supabase SSR clients, auth screens and callbacks, public profile pages, a rate-limited message route, the inbox, and account deletion. Google OAuth is not configured yet.

RLS metadata and grants have been inspected, but automated cross-account tests using separate authenticated identities are still required. Do not launch publicly until those tests and the public submission abuse controls pass.
