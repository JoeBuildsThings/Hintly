# Hintly database

**Project:** `Hintly`  
**Supabase reference:** `vnjxgoutdlpiaqdnayfg`  
**Region:** `eu-west-1`

## Migrations

| Version          | File                                | Hosted status                                |
| ---------------- | ----------------------------------- | -------------------------------------------- |
| `20261218223934` | `initial_schema.sql`                | Applied and verified on 2026-12-18.          |
| `20261218233000` | `harden_access_and_rate_limits.sql` | **Not applied yet.** Apply before launching. |

Applied migrations are never edited or deleted. Changes go into a new migration. Apply pending migrations with `npx supabase@3.7.0 db push` after linking the project (see `docs/DEPLOYMENT.md`). The application code on this branch expects both migrations.

## Data model

### `profiles`

One recipient profile per Supabase Auth user, created by the user during onboarding (`/onboarding`).

- `id`: UUID primary key referencing `auth.users(id)`, cascading on account deletion.
- `username`: unique lowercase handle, 3 to 24 characters, letters, numbers and underscores, not in the reserved list. **Immutable** once created: changing it would break shared links and let someone else claim the old name.
- `display_name`: optional public display name, 1 to 80 characters with at least one non-whitespace character.
- `accepting_messages`: pause switch, default true, enforced inside the submission function at write time.
- `created_at`, `updated_at`: timestamps.

The initial migration created profiles from an `auth.users` trigger. The hardening migration removes that trigger, because a taken or invalid username then failed the whole signup with a generic error. Users with no profile are sent to onboarding.

### `messages`

- `id`: UUID primary key.
- `recipient_id`: foreign key to `profiles(id)`, cascading on account deletion.
- `body`: trimmed text, 1 to 2,000 characters, containing at least one non-whitespace character.
- `created_at`: timestamp.
- `read_at`: nullable timestamp set when the recipient opens the message.

No sender name, email, account ID, IP address or other sender field is stored.

### `private.rate_limit_counters`

Fixed-window counters keyed by an opaque bucket string. Rows older than two hours are deleted opportunistically. The `private` schema is not exposed through the Data API and no API role has any privilege on it. Buckets contain an HMAC of the visitor's IP (computed by the server with `HINTLY_RATE_LIMIT_SECRET`), never the raw address.

## Access model

Row Level Security is enabled on every table. Supabase's default table grants are revoked; only the following are granted.

| Role            | `profiles`                                                                                                         | `messages`                                    | Functions                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------- |
| `anon`          | none                                                                                                               | none                                          | `get_public_profile`                                                      |
| `authenticated` | select own row; insert own row (`id`, `username`, `display_name`); update own `display_name`, `accepting_messages` | select, delete own; update own `read_at` only | `get_public_profile`                                                      |
| `service_role`  | none                                                                                                               | none                                          | `get_public_profile`, `submit_anonymous_message`, `check_auth_rate_limit` |

- `get_public_profile(username)` returns only username, display name and whether messages are accepted.
- `submit_anonymous_message(username, body, client_key)` is the only write path for messages. It trims and bounds the body, applies rate limits, checks the recipient exists and is accepting messages, inserts, and returns `sent`, `invalid`, `not_found`, `paused` or `rate_limited`. Only the Next.js server calls it, after Zod validation.
- `check_auth_rate_limit(action, client_key)` is called by the server before sign-in, sign-up and password-reset requests.

### Rate limits

| Bucket                           | Limit                                                      |
| -------------------------------- | ---------------------------------------------------------- |
| Submissions per client           | 5 per minute and 30 per hour (unknown usernames count too) |
| Submissions per recipient        | 200 per hour                                               |
| Sign-in attempts per client      | 10 per 15 minutes                                          |
| Sign-ups per client              | 5 per hour                                                 |
| Password-reset emails per client | 5 per hour                                                 |

Clients are identified by IP address, which is imperfect: people on a shared network share a limit, and a determined attacker with many addresses can exceed it. The per-recipient cap bounds the damage to any one inbox, but also means a flood can temporarily block legitimate senders to that recipient.

## Verification

`tests/integration/rls.test.ts` (26 tests) runs against a real Supabase stack, locally and in CI, using separate anonymous, authenticated and service-role clients. It covers cross-account denial for every table and operation, column-level restrictions, the absence of direct insert paths, the service role's lack of table access, input bounds, the paused-inbox check, rate limits and account-deletion cascades.

The earlier post-application checks on the hosted project (tables, RLS enabled, policies, grants, empty search paths, indexes) were for the initial migration only. Repeat them after applying the hardening migration.
