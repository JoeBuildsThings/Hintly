# Hintly security and privacy requirements

**Status:** Baseline requirements. Threat-model and test each feature before public release.

## 1. Threat model

Hintly accepts unsolicited public input and stores private recipient messages. Relevant threats include spam floods, automated submissions, account takeover, insecure direct object references, cross-site scripting, SQL injection, OAuth/session mistakes, information leakage, abuse of public handles, and unauthorised access to message or report data.

## 2. Non-negotiable controls

- Enforce recipient ownership in PostgreSQL Row Level Security, not only in application code.
- Public/anonymous database access must not be able to list or read messages, profiles' private fields, or reports.
- Do not grant broad anonymous table INSERT or SELECT privileges as a shortcut for public message submission.
- Keep Supabase secret/service-role credentials server-only. Never prefix secrets with `NEXT_PUBLIC_`.
- Verify authenticated identity server-side using the current Supabase-recommended method. Do not authorise from unverified cookie contents or client-supplied user IDs.
- Validate and bound all public input server-side. Enforce a message length limit, request body limit, content-type checks, and safe error handling.
- Rate-limit public submissions by multiple signals where appropriate. Avoid treating IP address as a perfect identity. Consider shared networks and privacy impact.
- Prevent stored and reflected XSS. Render message content as text by default; do not interpret arbitrary HTML or Markdown as trusted markup.
- Use parameterised database operations and constrained database functions.
- Protect state-changing operations against CSRF where applicable to the chosen session and request design.
- Use secure transport, secure cookie settings, and appropriate cache controls for private pages and responses.
- Never cache personalised inbox responses in shared caches.
- Do not log message bodies, passwords, tokens, full request headers, or unnecessary personal data.
- Restrict reports and moderation data to explicitly authorised roles.

## 3. Anonymous sender privacy

The recipient must not see sender identity. Do not collect sender names, email addresses, or account identifiers as a default requirement. If technical metadata is retained for abuse prevention, minimise it, restrict access, define retention, and disclose it accurately. Never describe the service as absolutely anonymous or untraceable.

## 4. Database policy design

Before enabling production traffic, document and test policies for every table and operation:

- `profiles`: public handle lookup exposes only intentionally public fields. Private settings remain owner-only.
- `messages`: recipient can select and delete only their own messages. Anonymous users cannot select messages. Public submission uses a narrowly scoped, reviewed write path.
- `reports`: only the reporter's permitted submission path and authorised moderation access are allowed. Ordinary recipients cannot browse other users' reports.

Test both allowed and denied cases using separate anonymous and authenticated database contexts. A passing UI test is not proof of RLS correctness.

## 5. Abuse controls

Before public launch:

- Shared server-side rate limiting for public message submission.
- Maximum message and request sizes.
- Per-recipient and broader abuse thresholds.
- A way for recipients to pause incoming messages.
- Reporting workflow and a defined response/retention policy.
- Generic responses that do not leak private account state.
- Monitoring for spikes and repeated failures without collecting unnecessary content.

CAPTCHA or other friction should be introduced based on observed abuse, accessibility impact, and privacy trade-offs, not automatically imposed on every sender.

## 6. Account and session security

- Support secure email/password and Google OAuth flows.
- Use PKCE where required by the Supabase SSR flow.
- Verify claims/session on the server according to current Supabase guidance.
- Protect account settings and inbox routes server-side.
- Avoid open redirects in OAuth return paths.
- Never expose password reset tokens or OAuth credentials in logs.

## 7. Release gate

Do not launch publicly until the team has reviewed RLS policies, tested cross-account access denial, tested public submission abuse controls, checked secret exposure, reviewed privacy copy, and exercised the critical flows with automated tests.

## 8. Implemented baseline (Phase 0)

These controls exist in code today. Anything not listed here is not yet implemented.

**HTTP response headers** (`src/lib/security/headers.ts`, applied to all routes by `next.config.ts`, covered by `tests/unit/security-headers.test.ts`):

- `X-Content-Type-Options: nosniff`.
- `Referrer-Policy: strict-origin-when-cross-origin`. `no-referrer` was rejected because it makes browsers send `Origin: null` on POST requests, which breaks the Origin check Next.js Server Actions rely on for CSRF protection.
- `X-Frame-Options: DENY` (clickjacking protection, enforced).
- `Permissions-Policy` disabling camera, microphone, geolocation, payment, USB and Topics.
- `Content-Security-Policy-Report-Only`. **This does not block anything.** Browsers only log violations to the developer console; no reporting endpoint exists. In a production build the policy reports the inline scripts Next.js uses to bootstrap pages (8 reports on the Phase 0 home page in Chromium). Enforcing a CSP requires a nonce strategy (nonces generated in `proxy.ts`, which forces dynamic rendering) and must be a separate, reviewed decision.
- `Strict-Transport-Security: max-age=31536000` only when `HINTLY_ENABLE_HSTS=true` at build time. No `includeSubDomains` or `preload`. Vercel also adds its own HSTS header on its domains; check deployed responses rather than assuming.
- The `X-Powered-By` header is disabled.

**Secret handling:**

- `src/lib/env/server.ts` imports `server-only`; importing it into a Client Component fails the build (verified).
- The build fails if a `NEXT_PUBLIC_` variable name looks like a secret (`SERVICE_ROLE`, `SECRET`, `PRIVATE`, `PASSWORD`, `TOKEN`). This is a naming guard, not a guarantee: a secret with an innocuous public name would not be caught.
- Environment validation errors name variables, never values.
- CI runs with no secrets and read-only repository permissions.
