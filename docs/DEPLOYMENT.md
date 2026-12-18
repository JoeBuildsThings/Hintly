# Deploying Hintly

The MVP runs as one Next.js application on Vercel with one Supabase project. Do these steps in order. Nothing here has been performed by the agents that wrote this guide: the hosted project and Vercel are configured by the project owner.

## 1. Supabase project

Project reference: `vnjxgoutdlpiaqdnayfg` (see `docs/DATABASE.md`).

1. **Apply pending migrations.** The hardening migration `20261218233000` is not yet applied to the hosted project, and the application depends on it.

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

2. **Auth URL configuration** (Dashboard, Authentication, URL Configuration):
   - Site URL: your production origin, for example `https://hintly.example`.
   - Redirect URLs: `https://hintly.example/**` and, for previews, your stable preview origin. Avoid wildcard patterns broader than the domains you control.

3. **Email templates** (Dashboard, Authentication, Email Templates). Hintly uses the token-hash flow. Copy the bodies of `supabase/templates/confirmation.html` into "Confirm signup" and `supabase/templates/recovery.html` into "Reset password". Without this, confirmation links will not reach `/auth/confirm` correctly.

4. **Auth settings:** keep "Confirm email" on. Set the minimum password length to 10 to match the app. Configure a production SMTP provider: Supabase's built-in email sender is rate limited and intended only for testing.

5. **Keys** (Dashboard, Project Settings, API Keys): you need the project URL, the publishable key and a secret key. The secret key goes only into server-side environment variables.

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
   | `HINTLY_ENABLE_HSTS`                   | `true` for the production custom domain only | Read at build time.                                   |

   `NEXT_PUBLIC_*` values are inlined into the build, so redeploy after changing them.

3. Deploy. Check the response headers of the deployed site (`curl -sI https://hintly.example`) and confirm `X-Frame-Options`, `Referrer-Policy` and, if enabled, `Strict-Transport-Security`.

### Preview deployments

Each preview URL differs, but `NEXT_PUBLIC_APP_URL` and Supabase's redirect allow list need a known origin. Either give previews a stable domain (for example a branch domain) and use it in both places, or accept that email links from previews point at the configured origin. Prefer a separate Supabase project for previews so test sign-ups never touch production data.

### Client IP and rate limits

Rate limits key on `x-real-ip` / `x-forwarded-for`, which Vercel sets. Do not deploy behind another proxy or host without making sure it overwrites these headers, or clients can choose their own rate-limit bucket.

## 3. Smoke test after deploying

1. Create an account and confirm the email.
2. Choose a username and open the share link in a private window.
3. Send a message, read it, pause the inbox, confirm the public page refuses messages, resume, delete the message.
4. Check the Vercel function logs contain no message text.

## 4. Before public launch

See the release gate in `docs/SECURITY.md` section 7 and the open items in `docs/ROADMAP.md`. In particular: abuse reporting, account deletion, a scheduled clean-up of rate-limit counters and a reviewed privacy notice are not done.
