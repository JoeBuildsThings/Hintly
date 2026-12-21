# Account Deletion, Retired Usernames and 18+ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People can delete their account from Settings with their password. Deleted usernames can never be claimed again. Sign-up requires confirming 18 or older.

**Architecture:** Deletion is a server action. It checks the password through a client that stores no session and is rate limited like sign-in, then deletes the user through the Supabase Auth admin API, and existing cascades remove the profile and messages. A migration adds `private.retired_usernames`, holding only username hashes, filled by an `AFTER DELETE` trigger on `profiles` and checked by a `BEFORE INSERT` trigger. The age is a required checkbox validated by `signUpSchema`.

**Tech Stack:** Next.js 16 server actions, Supabase Auth and Postgres, Zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-21-account-deletion-and-age-design.md`

## Global Constraints

- No new grants to `anon`, `authenticated` or `service_role` on any table. Trigger functions are `security definer`, `set search_path = ''`, and their execute privilege is revoked from everyone.
- Only `sha256(username)` is stored, never the username.
- The password check uses the signed-in user's email from `requireUser`, never a form field.
- A wrong password goes through `record_failed_sign_in`; every attempt first passes `check_auth_rate_limit` with `p_action = 'sign_in'`.
- No migration is pushed to the hosted project without the owner's approval.
- Copy is short and uses contractions. No dashes in copy.

## Review Focus

- A retired name in different letter case: the format check already forces lowercase, so the hash of the lowercase name is enough. The test registers the exact name again.
- A deleted account's session cookie used afterwards: `requireUser` must send the browser to sign-in, not crash. The e2e test visits `/inbox` after deletion.
- An empty password field: this is a field error with no rate-limit hit. Pinned in the e2e test.
- Deleting a signed-in user who never finished onboarding (no profile): it must still work, and the trigger must not run without a profile. Covered by the integration test that deletes a user without a profile.
- The Auth admin call failing: the person must see an error and stay signed in. The action returns an error message, and the code path is reviewed.

---

### Task 1: Retire deleted usernames (migration)

**Files:**

- Create: `supabase/migrations/20261221090000_retired_usernames.sql`
- Modify: `tests/integration/permissions.test.ts` (expected private tables), `tests/integration/rls.test.ts` (new describe block)
- Modify: `docs/DATABASE.md` (new table and triggers)

**Interfaces:**

- Produces: inserting a profile whose username was retired fails with SQLSTATE `23505`. The message does not mention `profiles_pkey`, so `createProfile` already shows "That username is taken."

- [ ] **Step 1: Write the failing tests** in `rls.test.ts`: `describe("retired usernames")`.
  - "a deleted account's username cannot be registered again": `createSignedInUser`, `createProfileFor(user, name)`, `deleteUser(user.id)`, then a new user inserting `name` gets `error.code === "23505"`.
  - "deleting a user without a profile still works": `deleteUser` resolves with no error, and the user is gone (`serviceClient().auth.admin.getUserById` returns an error or no user).
  - In `permissions.test.ts`, the table list includes `"private.retired_usernames"`.
- [ ] **Step 2: Run** `npx vitest run --config vitest.integration.config.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Write the migration.**
  - `private.retired_usernames(username_hash bytea primary key, retired_at timestamptz not null default now())`, with RLS enabled and all revoked from public, anon, authenticated and service_role.
  - `private.retire_username()` (trigger, after delete on `public.profiles`, for each row) inserts `sha256(convert_to(old.username, 'UTF8'))` `on conflict do nothing`.
  - `private.reject_retired_username()` (trigger, before insert on `public.profiles`) raises `using errcode = '23505', message = 'username retired'` when the hash exists.
  - Both are `security definer`, `set search_path = ''`, and execute is revoked from public, anon, authenticated and service_role.
- [ ] **Step 4: Apply and run.** `npx supabase@3.7.0 db reset` (local only), then the integration suite. Expected: all PASS.
- [ ] **Step 5: Document** the table and triggers in `docs/DATABASE.md`.

### Task 2: 18+ at sign-up

**Files:**

- Modify: `src/features/auth/schemas.ts`, `src/features/auth/actions.ts` (`signUp` reads `adult`), `src/features/auth/components/auth-forms.tsx` (checkbox)
- Modify: `src/app/privacy/page.tsx` (a section "Who Hintly is for": "Hintly is for people 18 and over.")
- Modify: `tests/e2e/helpers.ts` (`signUp` ticks the box)
- Test: `tests/unit/schemas.test.ts`

**Interfaces:**

- Produces: `signUpSchema` = `{ email, password, adult }`, where `adult` is `z.literal("on", { error: "Hintly is for people 18 and over." })`.

- [ ] **Step 1: Failing unit tests.** `signUpSchema.safeParse({ email: "a@b.co", password: "secret1", adult: "on" }).success === true`. Without `adult` it fails with the message "Hintly is for people 18 and over." on path `adult`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/schemas.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the schema. `signUp` passes `adult: readText(formData, "adult")`. The form gets a checkbox: `name="adult"`, label "I'm 18 or older", `required`, the error shown under it, and a 44px target.
- [ ] **Step 4: Run** the unit tests, then e2e after updating the `signUp` helper with `page.getByLabel("I'm 18 or older").check()`. Expected: PASS.

### Task 3: Delete account

**Files:**

- Modify: `src/lib/supabase/auth-gateway.ts`: `checkPassword(email: string, password: string): Promise<AuthResult>`. It uses `ephemeralAuth({ forward: true })`, calls `signInWithPassword`, and on success revokes that throwaway session with `signOut({ scope: "local" })`.
- Modify: `src/features/auth/schemas.ts`: `deleteAccountSchema = z.object({ password: z.string().min(1, { error: "Enter your password." }).max(256) })`
- Modify: `src/features/auth/actions.ts`: `deleteAccount(_previous: FormState, formData: FormData): Promise<FormState>`
- Create: `src/features/auth/components/delete-account-form.tsx` (client, `useActionState`)
- Create: `src/app/account-deleted/page.tsx`: static, `robots: { index: false }`. The title is "Your account is deleted", with a line "Your messages and username are gone." and a link "Back to Hintly".
- Modify: `src/app/settings/page.tsx`: replace "Account deletion is not available yet" with the form.
- Modify: `src/app/privacy/page.tsx`: "You can delete your account in Settings. It removes your account and every message at once. Your username is kept only as a scrambled code, so no one else can take it."
- Test: `tests/e2e/account-deletion.spec.ts`

**Interfaces:**

- Consumes: Task 1 (retired names), `allowed("sign_in", accountKey, deviceKey)`, `recordFailedSignIn`, `knownDeviceKey`, `createSupabaseAdminClient`.

- [ ] **Step 1: Failing e2e test** "an owner deletes their account with their password":
  1. Sign up and onboard.
  2. In Settings, an empty password shows "Enter your password.".
  3. A wrong password shows "That password isn't right.".
  4. The right password redirects to `/account-deleted`.
  5. `/inbox` then redirects to `/login`.
  6. `/u/<name>` returns the not-found heading.
  7. A new account cannot take `<name>` ("That username is taken.").
- [ ] **Step 2: Run** `npx playwright test tests/e2e/account-deletion.spec.ts --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement `deleteAccount`.**
  - Order: `requireUser("/settings")`, then parse, then `allowed`. If not allowed, return `RATE_LIMITED_MESSAGE`.
  - `checkPassword(user.email, password)`. On `invalid_credentials`, record the failure and return the field error "That password isn't right.".
  - Then `admin.auth.admin.deleteUser(user.id)`. On error, log `{ code }` and return "Your account wasn't deleted. Try again.".
  - On success, local `signOut` and `redirect("/account-deleted")`.
- [ ] **Step 4: Run** the e2e test plus the full unit, integration and e2e suites, lint, typecheck and build. Expected: all PASS.
- [ ] **Step 5: Docs.**
  - ADR-033 in `docs/DECISIONS.md`.
  - In `docs/SECURITY.md`, remove "no account deletion" from the known gaps and describe the flow.
  - `docs/ROADMAP.md`.
