# Account deletion, retired usernames and 18+

Approved in conversation on 21 December 2026.

## Intent

Hintly needs a way for people to delete their account, as Nigeria's data protection law expects, and a minimum age of 18. Under that law a child is anyone under 18, and holding a child's data needs a parent's consent and age checks. In 2024 the FTC banned NGL from serving under-18s.

## Goals

- Anyone signed in can delete their account from Settings by entering their password. The account, its profile and every message go at once and for good. The browser is signed out and shown a short confirmation page.
- A deleted username can never be registered again, so nobody can take over an old link or story image and receive messages meant for someone else.
- Sign-up requires confirming "I'm 18 or older", checked on the server. The privacy page states the age.

## Non-goals

- No age gate for senders, who have no account.
- No delay, undo or email confirmation for deletion.
- No word filter or reporting (declined).

## Anti-goals

- The password box must not become a second way to guess passwords.
- Deletion must not need wider database privileges for the service role.

## Approaches considered

1. **Supabase Auth admin API (chosen).** The server checks the password with a throwaway client, then deletes the user through the Auth admin endpoint. Database cascades remove the profile and messages. The database grants nothing new.
2. A `SECURITY DEFINER` function `delete_own_account()` callable by `authenticated`. This was rejected: it puts a function that deletes from `auth.users` directly into the database, and a stolen session could call it without the password.
3. Soft delete with a retention period. This was rejected: it keeps data the person asked to remove.

## Design

- **Password check.** It uses the same rate limit as sign-in (`check_auth_rate_limit` with `sign_in`), and records a wrong password with `record_failed_sign_in`. The check uses a client that stores no session, so it never replaces the browser's cookies. The address checked is the signed-in user's own, taken from the verified session and never from the form.
- **Deletion.** `auth.admin.deleteUser(user.id)` through the existing admin client. If it fails, the person sees an error and nothing is signed out.
- **Afterwards.** Local sign-out, then a redirect to `/account-deleted`, a static page.
- **Retired usernames.** These need a migration. `private.retired_usernames` stores only `sha256(username)`. An `AFTER DELETE` trigger on `profiles` adds the hash, and a `BEFORE INSERT` trigger on `profiles` rejects a retired name with SQLSTATE 23505, which the onboarding form already shows as "That username is taken." No role gets any access to the table. The privacy page says deleted usernames are kept, scrambled, only to stop reuse.
- **18+.** A required checkbox on sign-up, `adult`, validated in `signUpSchema`. The privacy page says Hintly is for people 18 and over.

## Left to the builder

Copy for the delete section and the confirmation page, test layout, and where the danger styling goes.
