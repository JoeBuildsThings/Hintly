# Hintly database

**Project:** `Hintly`  
**Supabase reference:** `vnjxgoutdlpiaqdnayfg`  
**Region:** `eu-west-1`

## Migrations

| Version          | File                                | Hosted status                             |
| ---------------- | ----------------------------------- | ----------------------------------------- |
| `20261218223934` | `initial_schema.sql`                | Applied and verified on 2026-12-18.       |
| `20261218233000` | `harden_access_and_rate_limits.sql` | Applied (recorded in the hosted history). |
| `20261219010000` | `resilient_rate_limits.sql`         | Applied (recorded in the hosted history). |
| `20261219120000` | `inbox_keyset_index.sql`            | Applied (recorded in the hosted history). |
| `20261221090000` | `retired_usernames.sql`             | Applied and verified on 2026-12-22.       |
| `20261222090000` | `looser_sending_limits.sql`         | Applied and verified on 2026-12-22.       |

Applied migrations are never edited or deleted. Changes go into a new migration. Apply pending migrations, in order, with `npx supabase@3.7.0 db push` after linking the project (see `docs/DEPLOYMENT.md`). The inbox keyset index (`20261219120000`) replaces `messages_recipient_created_idx` with `(recipient_id, created_at desc, id desc)` for the inbox's composite cursor; it changes no permissions. The application code on this branch expects the earlier migrations: it calls the four-argument `submit_anonymous_message` and `check_auth_rate_limit` and the new `record_failed_sign_in`, which exist only after `20261219010000`.

## Data model

### `profiles`

One recipient profile per Supabase Auth user, created by the user during onboarding (`/onboarding`).

- `id`: UUID primary key referencing `auth.users(id)`, cascading on account deletion.
- `username`: unique lowercase handle, 3 to 24 characters, letters, numbers and underscores, not in the reserved list. **Immutable** once created: changing it would break shared links and let someone else claim the old name.
- `display_name`: optional public display name, 1 to 80 characters with at least one non-whitespace character.
- `accepting_messages`: pause switch, default true, enforced inside the submission function at write time.
- `created_at`, `updated_at`: timestamps.

Deleting an account removes its profile, and the username is then **retired for good** (see `private.retired_usernames`). Inserting a profile with a retired username fails with SQLSTATE `23505`, like a taken name.

The initial migration created profiles from an `auth.users` trigger. The hardening migration removes that trigger, because a taken or invalid username then failed the whole signup with a generic error. Users with no profile are sent to onboarding.

### `messages`

- `id`: UUID primary key.
- `recipient_id`: foreign key to `profiles(id)`, cascading on account deletion.
- `body`: trimmed text, 1 to 2,000 characters, containing at least one non-whitespace character.
- `created_at`: timestamp.
- `read_at`: nullable timestamp set when the recipient opens the message.

No sender name, email, account ID, IP address or other sender field is stored.

### `private.rate_limit_counters`

One row per bucket and fixed window: `bucket`, `window_start`, `hits` and `expires_at` (two windows after the start, the last moment the row can affect a decision). Limits are checked against a sliding-window estimate: the current window's hits plus the previous window's hits weighted by how much of it still overlaps the last full window, so a burst straddling a boundary gets no extra allowance. The `private` schema is not exposed through the Data API and no API role has any privilege on it. Buckets contain HMACs computed by the server with `HINTLY_RATE_LIMIT_SECRET`, never a raw IP or email address. Expired rows are removed by a scheduled job (see "Rate-limit counter cleanup").

### `private.retired_usernames`

One row per deleted profile's username: `username_hash` (SHA-256 of the lowercase username, primary key) and `retired_at`. The name itself and the account it belonged to are not stored. Two trigger-only functions maintain it: `private.retire_username()` runs after a profile row is deleted (including the cascade from `auth.users`) and records the hash; `private.reject_retired_username()` runs before a profile insert and raises `23505` (`username retired`) if the hash exists. This stops someone claiming a departed person's name and receiving messages meant for them. Usernames are short, so a hash can be matched by trying names; the table is still unreadable by every API role. Rows are kept indefinitely (`20261221090000`). Known gap: the insert check reads the table before the deleting transaction commits, so a name claimed in the same few milliseconds as its owner's deletion can slip through. Exploiting it needs exact timing of someone else's deletion; it is accepted rather than adding advisory locks.

## Access model

Row Level Security is enabled on every table. Supabase's default table grants are revoked; only the following are granted.

| Role            | `profiles`                                                                                                         | `messages`                                    | Functions                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `anon`          | none                                                                                                               | none                                          | `get_public_profile`                                                                                                                                               |
| `authenticated` | select own row; insert own row (`id`, `username`, `display_name`); update own `display_name`, `accepting_messages` | select, delete own; update own `read_at` only | `get_public_profile`                                                                                                                                               |
| `service_role`  | none                                                                                                               | none                                          | `get_public_profile`, `submit_anonymous_message`, `check_auth_rate_limit`, `record_failed_sign_in`, `record_successful_sign_in`, and the two legacy wrappers below |

- `get_public_profile(username)` returns only username, display name and whether messages are accepted.
- `submit_anonymous_message(username, body, client_key, network_key, pair_key, network_pair_key)` is the only write path for messages. It trims and bounds the body, applies the limits below, checks the recipient exists and is accepting messages (locking the profile row so a committed pause always wins), inserts, and returns `sent`, `invalid`, `not_found`, `paused` or `rate_limited`. Only the Next.js server calls it, after Zod validation.
- `check_auth_rate_limit(action, client_key, network_key, account_key, device_key default null)` is called by the server before sign-in, sign-up and password-reset requests; `record_failed_sign_in(account_key, device_key default null)` only after Supabase Auth has rejected a password; `record_successful_sign_in(account_key)` after a successful sign-in or password reset, to clear the account's failures (ADR-021).
- **Legacy wrappers (ADR-024):** `submit_anonymous_message(username, body, client_key)` and `check_auth_rate_limit(action, client_key)` keep the previous application working while it is still deployed. They call the new functions with the client key standing in for the missing keys, are executable by `service_role` only and are commented `LEGACY`. `supabase/deferred/drop_legacy_rpc_signatures.sql` removes them; see `docs/DEPLOYMENT.md` for when.
- `private.consume_rate_limit`, `private.rate_limit_usage`, `private.prune_rate_limit_counters`, `private.retire_username` and `private.reject_retired_username` are internal and callable by no API role.

Every function pins `search_path = ''` and fully qualifies every name. Supabase grants `EXECUTE` on new functions to every role by default (PostgreSQL grants it to `PUBLIC`), so **every new function must revoke it explicitly**; `tests/integration/permissions.test.ts` fails if any function becomes callable by a role not listed above. Since `20261219010000`, tables and sequences created in `public` by the migration role no longer receive Supabase's default grants to `anon`, `authenticated` and `service_role`, so a new table is private until a migration grants access deliberately.

### Sender keys

The server derives two keys from the visitor's IP (`src/lib/security/client-key.ts`):

| Key     | IPv4             | IPv6           | Why                                                                                                                        |
| ------- | ---------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------- |
| client  | the full address | the /64 prefix | One device or household holds a whole /64 and can change address inside it freely; privacy extensions do so automatically. |
| network | the /24          | the /48 prefix | The next unit an attacker must change to escape a limit; makes cheap rotation within one provider block visible.           |

Accounts are keyed by an HMAC of the lowercased, trimmed email address. Known-device keys (ADR-021) are an HMAC of a random device id from the browser's signed device cookie. Pair keys are `HMAC(secret, client or network unit ‖ recipient username)`, of which only 24 bits are stored (ADR-023). None of these identify a person: carrier-grade NAT puts many people behind one IPv4 address, and one person can move between networks. They are rate-limit buckets, nothing more, and expire within two days.

### Rate limits

All windows are sliding (see above). "Address" means the client key, "network" the network key.

| Applies to                      | Limit                                                                                                                                                                                                                             | Counts                                                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Sender address, any recipient   | 30 per minute, 300 per hour, 1,000 per day                                                                                                                                                                                        | allowed attempts, including unknown usernames                                                                            |
| Sender network, any recipient   | 1,000 per hour                                                                                                                                                                                                                    | allowed attempts                                                                                                         |
| Sender address to one recipient | 30 per 10 minutes, 100 per hour, 300 per day                                                                                                                                                                                      | allowed attempts that reach this check                                                                                   |
| Network to one recipient        | 200 per hour, 600 per day                                                                                                                                                                                                         | allowed attempts that reach this check                                                                                   |
| Recipient under pressure        | when the recipient has accepted 300 or more messages in the last hour: 20 per hour per address and 60 per hour per network                                                                                                        | allowed attempts that reach this check                                                                                   |
| Recipient (aggregate safety)    | 1,000 accepted messages per hour                                                                                                                                                                                                  | accepted messages only, exact under concurrency                                                                          |
| Sign-in                         | 10 per 15 minutes per address, 100 per 15 minutes per network; unknown browsers refused while the account has 10 or more failed passwords in 15 minutes; a known device is refused only after 5 failures of its own in 15 minutes | address and network: every attempt; failures: only passwords Supabase rejected; cleared by a successful sign-in or reset |
| Sign-up                         | 5 per hour per address, 20 per hour per network, 3 per hour per email address                                                                                                                                                     | address and network: every attempt; email: allowed requests only                                                         |
| Password reset                  | 5 per hour per address, 20 per hour per network, 5 per hour per email address; independent of sign-in failures                                                                                                                    | address and network: every attempt; email: allowed requests only                                                         |

Paused and unknown recipients do not touch the recipient's counters. A refused message does not use up the limit that refused it, so trying again never lengthens the wait. The numbers are sized for a group chat behind one address (ADR-037). Why these layers, and what they do not stop, is in ADR-017 and `docs/SECURITY.md` section 10.

### What relationship data is stored, and for how long

Counter names are the only place sender information exists in the database. Messages carry no sender data at all.

| Counter                                        | Contains                                      | Kept for (until `expires_at`) | Why                                           |
| ---------------------------------------------- | --------------------------------------------- | ----------------------------- | --------------------------------------------- |
| `send:client:<key>:<window>`                   | sender address HMAC, no recipient             | up to 48 hours                | per-sender limits across all recipients       |
| `send:network:<key>:3600`                      | sender network HMAC, no recipient             | up to 2 hours                 | per-network limit                             |
| `pair:c:<tag>:<recipient id>:<window>`         | 24-bit tag of a keyed per-recipient HMAC      | up to 48 hours (daily limit)  | one sender's share of one recipient (ADR-023) |
| `pair:n:<tag>:<recipient id>:<window>`         | same, for the network                         | up to 48 hours                | one network's share of one recipient          |
| `recv:<recipient id>:3600`                     | recipient only                                | up to 2 hours                 | aggregate cap and the pressure signal         |
| `auth:*:client/network/account/device:<key>:…` | HMACs of address, network, email or device id | up to 2 hours                 | authentication limits (ADR-021)               |

No row names both a sender key and a recipient; `tests/integration/rate-limits.test.ts` checks this. **Residual correlation:** someone with direct database access (or a backup) could still try to match rows by timing: a `send:client` row and a `pair:c` row updated in the same transaction share a transaction id (`xmin`) and modification time until the next update or prune. Combined with the server secret and a candidate address, that could link a sender to a recipient for up to 48 hours. Keeping the database and `HINTLY_RATE_LIMIT_SECRET` apart, and prune-on-schedule, are the mitigations; removing the residue entirely would mean giving up per-sender limits or moving them out of the database.

### Rate-limit counter cleanup

`private.prune_rate_limit_counters(batch_size default 5000, max_batches default 100)` deletes rows whose `expires_at` has passed, in batches so a backlog never holds long locks, and returns how many it deleted. Request handling no longer deletes anything.

It is meant to run every 15 minutes from **pg_cron**, which Supabase provides as a Postgres extension (no extra service). The migration deliberately does not enable pg_cron or schedule a job. It has been scheduled on the hosted project since 2026-12-22. For each environment:

1. Enable pg_cron: Supabase Dashboard, Integrations > Cron (or Database > Extensions > `pg_cron`).
2. Run `supabase/ops/schedule-rate-limit-cleanup.sql` as `postgres` in the SQL editor. It schedules the prune job and a daily trim of `cron.job_run_details` to seven days. Re-running it is safe.
3. Check it: `select jobname, schedule, active from cron.job;` and, after 15 minutes, `select status, return_message, end_time from cron.job_run_details order by end_time desc limit 5;`.

Monitoring: `select count(*) filter (where expires_at < now()) as expired, count(*) as total from private.rate_limit_counters;`. A growing `expired` count means the job is not running. If pg_cron is unavailable or is ever disabled (which deletes all jobs), the limits stay correct, because expired rows are ignored when counting; only storage grows. Running `select private.prune_rate_limit_counters();` by hand is safe at any time.

## Verification

Integration tests run against a real Supabase stack, locally and in CI:

- `tests/integration/rls.test.ts`: cross-account denial for every table and operation, column-level restrictions, the absence of direct insert paths, the service role's lack of table access, input bounds, the paused-inbox check and account-deletion cascades, through separate anonymous, authenticated and service-role clients.
- `tests/integration/rate-limits.test.ts`: every limit in the table above, IPv6 /64 and network rotation, recipient pressure, a concurrent flood held to exactly 1,000, a concurrent race on one pair, the pause race (proving through `pg_blocking_pids` that the submission waited on the pausing transaction's lock), auth throttling that refused attempts cannot renew, known-device exemption and its own limit, clearing on success, recovery during an attack, pair-tag privacy and retention, the legacy wrappers, the sliding-window estimate, expiry and pruning.
- `tests/integration/password-change.test.ts`: Supabase Auth refuses a password change from a password session and allows it from a recovery session; recovery links are single use.
- `tests/integration/permissions.test.ts`: catalog checks of which roles can execute which function signatures (overloads included), the legacy wrappers' comments, the deferred contract script (run inside a rolled-back transaction), empty search paths, RLS on every table, the exact table grants, private-schema isolation and the new default privileges.

The race, expiry and catalog tests use a direct connection to the local database (`SUPABASE_TEST_DB_URL`), which refuses non-local hosts.

The earlier post-application checks on the hosted project (tables, RLS enabled, policies, grants, empty search paths, indexes) were for the initial migration only. Repeat them after applying later migrations, and run the catalog queries from `tests/integration/permissions.test.ts` against the hosted database.
