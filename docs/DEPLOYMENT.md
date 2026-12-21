# Deploying Hintly

The MVP runs as one Next.js application on Vercel with one Supabase project. Do these steps in order. Nothing here has been performed by the agents that wrote this guide: the hosted project and Vercel are configured by the project owner.

## 1. Supabase project

Project reference: `vnjxgoutdlpiaqdnayfg` (see `docs/DATABASE.md`).

1. **Apply pending migrations.** `20261218233000` (access hardening), `20261219010000` (resilient rate limits), `20261219120000` (inbox keyset index) and `20261221090000` (retired usernames) are not yet applied to the hosted project. The application depends on the first two; the third is a performance index. Apply the fourth **before** deploying account deletion: without it, deletions still work but the usernames are never retired, so they become free for anyone to claim (ADR-033). `db push` applies them in order.

   ```bash
   npx supabase@3.7.0 login
   ```

   ```bash
   npx supabase@3.7.0 link --project-ref vnjxgoutdlpiaqdnayfg
   ```

   ```bash
   npx supabase@3.7.0 db push
   ```

   Then repeat the post-application checks listed in `docs/DATABASE.md`.

   **Order (ADR-024).** The migrations are backward compatible: `20261219010000` adds the new function signatures and keeps the old ones as `service_role`-only `LEGACY` wrappers, so the deployment currently serving traffic keeps working after `db push`.

   1. Apply the pending migrations (`db push`). The previous application keeps working through the wrappers.
   2. Set the new Auth settings in step 5 below, then deploy the application from this branch. It needs the new signatures, so never deploy it before step 1.
   3. Once the new deployment is live and no older deployment can receive traffic (including instant rollback targets you intend to use), copy `supabase/deferred/drop_legacy_rpc_signatures.sql` into `supabase/migrations/` with a later timestamp, commit it through review, and `db push` again. Until then the wrappers stay.

   Rolling back the application after step 1 is safe. Rolling back after step 3 needs the wrappers re-created first (the definitions are in `20261219010000`).

2. **Schedule rate-limit counter clean-up. Mandatory before launch, in every hosted environment.** Enable pg_cron (Integrations > Cron), then run `supabase/ops/schedule-rate-limit-cleanup.sql` as `postgres` in the SQL editor, and confirm the job as described in `docs/DATABASE.md` ("Rate-limit counter cleanup"): it must appear in `cron.job` and record a successful run in `cron.job_run_details` within 15 minutes. **Do not launch until this is confirmed.** The privacy page tells users that expired rate-limit counts "are deleted by a periodic cleanup job"; without the job that statement is false, and counters (keyed hashes of IP addresses, networks and email addresses) accumulate indefinitely. Limits themselves stay correct either way. Re-check after any project restore or pg_cron reset, since disabling pg_cron deletes its jobs.

3. **Auth URL configuration** (Dashboard, Authentication, URL Configuration):
   - Site URL: your production origin, for example `https://hintly.example`.
   - Redirect URLs: `https://hintly.example/**` and, for previews, your stable preview origin. Avoid wildcard patterns broader than the domains you control.

4. **Email templates** (Dashboard, Authentication, Email Templates). Hintly uses the token-hash flow. Copy the bodies of `supabase/templates/confirmation.html` into "Confirm signup" and `supabase/templates/recovery.html` into "Reset password". Without this, confirmation links will not reach `/auth/confirm` correctly.

5. **Auth settings:** keep "Confirm email" on. Set the minimum password length to 10 to match the app. Turn on **Secure password change** and, where offered, **Require current password** (Authentication > Providers > Email). These make Supabase itself refuse a password change from an ordinary session, so a stolen access token cannot replace the password by calling Auth directly (ADR-019); `supabase/config.jsonc` enables both locally and `tests/integration/password-change.test.ts` depends on them. If the dashboard does not offer "Require current password", record that, because then only "Secure password change" (recent sign-in) protects the provider path. Configure a production SMTP provider before launch: Supabase's built-in sender allows only 2 emails per hour for the whole project, so a few sign-ups or reset requests (or an attacker) block every other confirmation and reset email.

**Auth audit log** (Authentication > Audit Logs): turn on "Disable writing auth audit logs to project database". Otherwise `auth.audit_log_entries` keeps each user's email, including after they delete their account. The logs stay viewable in the dashboard for its log retention period.

6. **Keys** (Dashboard, Project Settings, API Keys): you need the project URL, the publishable key and a secret key (`sb_secret_...`). The secret key goes only into server-side environment variables. Prefer the new secret key over the legacy `service_role` JWT: IP forwarding (next step) accepts only the new kind.

7. **Auth IP forwarding** (Authentication > Rate Limits > "Enable IP address forwarding"). Turn it on, then set `HINTLY_AUTH_FORWARD_CLIENT_IP=true` in Vercel. Without both, Supabase Auth counts every visitor's sign-up, sign-in and reset requests against the server's address (ADR-020). Turn the Vercel variable on only after the dashboard setting, and only with an `sb_secret_` key.

## 2. Vercel project

1. Import the GitHub repository. Framework preset: Next.js. Node.js 22.
2. Environment variables, set for Production and, with preview values, for Preview:

   | Variable                               | Value                                        | Notes                                                 |
   | -------------------------------------- | -------------------------------------------- | ----------------------------------------------------- |
   | `NEXT_PUBLIC_APP_URL`                  | `https://hintly.example`                     | Origin only, no trailing slash. Needed at build time. |
   | `NEXT_PUBLIC_SUPABASE_URL`             | `https://vnjxgoutdlpiaqdnayfg.supabase.co`   | Needed at build time.                                 |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key                              | Needed at build time.                                 |
   | `SUPABASE_SERVICE_ROLE_KEY`            | secret key                                   | Mark as sensitive. Server only.                       |
   | `HINTLY_RATE_LIMIT_SECRET`             | output of `openssl rand -base64 48`          | Mark as sensitive. Server only.                       |
   | `HINTLY_AUTH_FORWARD_CLIENT_IP`        | `true` once step 1.7 is done, else `false`   | Server only. Requires an `sb_secret_` key.            |
   | `HINTLY_ENABLE_HSTS`                   | `true` for the production custom domain only | Read at build time.                                   |

   `NEXT_PUBLIC_*` values are inlined into the build, so redeploy after changing them.

3. Deploy. Check the response headers of the deployed site (`curl -sI https://hintly.example`) and confirm `X-Frame-Options`, `Referrer-Policy` and, if enabled, `Strict-Transport-Security`.

### Preview deployments

Each preview URL differs, but `NEXT_PUBLIC_APP_URL` and Supabase's redirect allow list need a known origin. Either give previews a stable domain (for example a branch domain) and use it in both places, or accept that email links from previews point at the configured origin. Prefer a separate Supabase project for previews so test sign-ups never touch production data.

### Client IP and rate limits

Rate limits key on `x-real-ip` / `x-forwarded-for`, which Vercel sets. Do not deploy behind another proxy or host without making sure it overwrites these headers, or clients can choose their own rate-limit bucket. Requests with neither header share one bucket, so a misconfigured host would throttle everyone together.

Changing `HINTLY_RATE_LIMIT_SECRET` resets every limit (all keys change) and invalidates every known-device cookie, sign-up binding and recovery grant, because their keys are derived from it (ADR-021, ADR-022). Rotate it deliberately, not routinely.

## 3. Smoke test after deploying

1. Create an account and confirm the email: the link opens a page with a "Confirm email" button; pressing it in the same browser goes to onboarding. In another browser it should end at sign-in instead.
2. Choose a username and open the share link in a private window.
3. Send a message, read it, pause the inbox, confirm the public page refuses messages, resume, delete the message.
4. Request a password reset from a private window: the link's page should name the account (`j***@...`) and saving the password should end at sign-in with every device signed out.
5. In the browser's developer tools, check every `sb-` and `__Host-hintly-` cookie is HttpOnly and Secure.
6. Check the Vercel function logs contain no message text.

## 4. Before public launch

See the release gate in `docs/SECURITY.md` section 7 and the open items in `docs/ROADMAP.md`. In particular: abuse reporting, production SMTP and a reviewed privacy notice are not done, and the counter clean-up job and Auth IP forwarding need the operator steps above.
