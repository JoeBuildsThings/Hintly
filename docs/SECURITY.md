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

## 9. Implemented MVP controls

What exists in code and is covered by tests (unit `tests/unit`, database `tests/integration`, browser `tests/e2e`):

- **Authorisation in the database.** RLS on every table, Supabase default grants revoked, column-level grants. Anonymous users have no table access; recipients reach only their own rows; `service_role` has no table access. Cross-account denial is tested for every table and operation, and through the UI.
- **Single write path.** Messages are inserted only by `submit_anonymous_message`, executable only by `service_role` (ADR-013). Pause state, length and rate limits are checked inside it at write time.
- **Server-side identity.** `getClaims()` verifies the JWT on every protected page and Server Action. `proxy.ts` refreshes sessions and redirects, but is not the authorisation boundary.
- **Input validation.** Zod on every Server Action and the confirm route; the database repeats the critical checks. Message bodies are trimmed, must contain a non-whitespace character and are limited to 2,000 code points. Server Action bodies are capped by Next.js at 1 MB.
- **Rate limiting.** Layered, recipient-aware submission limits and address, network and account limits on sign-in, sign-up and password reset (ADR-017, limits in `docs/DATABASE.md`, threat model in section 10). The auth limiter fails closed.
- **Password changes.** A new password can be set without the current one only within 15 minutes of following an email link (ADR-019).
- **Function hygiene.** Every database function pins an empty `search_path`; catalog tests fail if any function or table becomes reachable by a role it should not be.
- **XSS.** Message text is rendered as a React text node with `white-space: pre-line`; it is never parsed as HTML or Markdown. Tested with script and image payloads.
- **Open redirects.** `safeNextPath` accepts only same-origin paths for post-login redirects and email links.
- **Enumeration.** Sign-up and password reset give the same response whether or not an account exists. Usernames are public by design.
- **Logging.** Server logs record only error codes, never message bodies, emails, passwords or tokens. Unit tests check the submission path does not log the body.
- **Bots.** A hidden honeypot field silently drops naive automated submissions.
- **Search engines.** Public profile pages and all private pages send `noindex`.
- **Account deletion (ADR-033).** Settings deletes the account after re-checking the password on a throwaway Auth client, under the sign-in rate limits, and counts a wrong password as a failed sign-in. The Auth user is deleted with the admin API; cascades remove the profile and every message. The username is retired as a SHA-256 hash so no one else can claim it. Tested end to end and in the database.
- **Minimum age.** Sign-up requires confirming the person is 18 or older, checked on the server.

Known gaps are listed in `docs/ROADMAP.md` and section 10: no abuse reporting, CSP still report-only, IP-based limits are imperfect, and migrations `20261218233000`, `20261219010000`, `20261219120000` and `20261221090000` are not yet applied to the hosted project. The counter clean-up job needs an operator step (ADR-018).

## 10. Submission abuse: threat model and residual risk

Phase 1 security hardening, December 2026. Limits are in `docs/DATABASE.md`; the reasoning is in ADR-017.

| Attacker                                                  | What they try                                                        | What stops them                                                                                                                               | What still gets through                                                                                                                                                                                                       |
| --------------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One person on a phone, repeatedly targeting one recipient | Many messages to one inbox                                           | 3 per 10 minutes, 5 per hour, 10 per day per address to that recipient; 30 per day per network                                                | Switching between Wi-Fi and mobile data, or toggling airplane mode for a new carrier address, multiplies this by the number of networks they can reach. The recipient can pause; abuse reporting does not exist yet.          |
| The same person rotating IPv6 addresses                   | Fresh addresses from their own /64                                   | Addresses are grouped by /64                                                                                                                  | Nothing new.                                                                                                                                                                                                                  |
| A script rotating addresses inside one provider block     | Many addresses in one /24 or /48                                     | 10 per hour per network to one recipient, 3 under pressure; 120 per hour per network overall                                                  | A provider that hands out addresses across many /24s.                                                                                                                                                                         |
| A coordinated group or botnet on many networks            | Fill the recipient's hourly allowance so genuine senders are refused | Pressure mode cuts each address to 1 and each network to 3 per hour; roughly 55 distinct networks are needed to reach the 200 cap in an hour  | A large botnet or residential proxy pool can still reach the cap. Genuine senders are then refused until the window moves. A challenge shown under pressure (ADR-017) is the recommended next step if this is observed.       |
| Username probing                                          | Discover which usernames exist via the send path                     | Probes count against the sender's limits                                                                                                      | `get_public_profile` is callable with the publishable key and is not rate limited by Hintly, so usernames and display names can be enumerated. Usernames are public by design; Supabase's API gateway limits apply.           |
| Password guessing against one account from many addresses | Rotate addresses to avoid per-address limits                         | Unknown browsers refused after 10 rejected passwords in 15 minutes; only real rejections count, so refused attempts cannot renew it (ADR-021) | Someone who knows an email address can keep password sign-in throttled on browsers that have never signed in to it. The owner's known devices and recovery are unaffected, and a completed recovery makes that browser known. |
| Email bombing a victim via password reset or sign-up      | Rotate addresses to send many emails                                 | 5 reset and 3 sign-up emails per hour per email address, counting only allowed requests                                                       | With Supabase's built-in email sender, the whole project may send only 2 emails per hour, so a few requests block every confirmation and reset email. Production SMTP is required before launch.                              |
| Exhausting Supabase Auth's own per-IP limits              | All Auth requests come from the server's address                     | `Sb-Forwarded-For` support (ADR-020), off until enabled in the hosted project                                                                 | Until enabled, about 30 sign-up, sign-in and recovery requests per 5 minutes across all visitors can lock everyone out of those actions.                                                                                      |

Other findings from the review:

- **Race conditions.** Counter increments are single-row upserts; the recipient cap and pair limits are exact under concurrency (tested with 230 and 10 simultaneous requests). A pause racing a submission is resolved by a row lock: once the pause commits, nothing more is accepted (tested).
- **Failure handling.** Database errors on the submission path return a generic "could not be sent" without logging the body; the visitor's text is kept in the form. The auth limiter fails closed. Recording a failed sign-in never turns a wrong password into a server error.
- **Proxy headers.** Keys depend on `x-real-ip` / `x-forwarded-for` being set by the platform (Vercel). Requests without them share one "unknown" bucket, which would be a self-inflicted outage on a misconfigured host.
- **Not a human identity.** None of these keys identify a person. Shared networks share limits, and one person can hold several networks.

## 11. Phase 1 follow-up: authentication links, sessions and stored relationships

Findings C1 to C5 from the independent audit of Phase 1, and how they are closed. Decisions are ADR-019 and ADR-021 to ADR-025.

| Finding                                                  | Fix                                                                                                                                                                                 | Proven by                                                                                          |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| C1 Email-link login CSRF and silent session replacement  | `/auth/confirm` GET is side-effect free; a POST button spends the token; sign-up links sign in only the browser that started sign-up; recovery never signs in and names the account | e2e: scanner fetches, replay, other browser, existing session kept, recovery flow                  |
| C2 Anyone could lock an account out of sign-in and reset | No account attempts counter; failures counted only after real rejection; known-device cookies; success clears; reset independent                                                    | integration: no renewal, device exemption and limit, clearing, recovery during attack; e2e lockout |
| C3 Pair counters linked a sender to recipients for 48 h  | Keyed per-recipient HMAC, 24 bits stored                                                                                                                                            | integration: stored tags, no linking row, retention                                                |
| C4 Migration broke the running deployment                | Expand/contract with `LEGACY` wrappers and a deferred drop                                                                                                                          | integration: wrappers work, grants, deferred drop in a rolled-back transaction                     |
| C5 Password change claim, readable session cookies       | Provider settings enforced and tested; HttpOnly cookies; ADR-019 corrected                                                                                                          | integration: password change refused from a password session; e2e: cookie flags                    |
| C6 Auth client exposed `auth.admin`                      | `auth-gateway.ts` exports operations only                                                                                                                                           | code review; nothing imports a client from it                                                      |

Security cookies (`hintly-device`, `hintly-signup`, `hintly-recovery`, `__Host-` prefixed in production) are HttpOnly, purpose-bound and expiring. Integrity uses HMAC-SHA256 and confidentiality AES-256-GCM, with independent keys per purpose derived by HKDF from `HINTLY_RATE_LIMIT_SECRET`. A token for one purpose is never accepted for another (unit tests cover forgery, tampering, expiry, cross-purpose and cross-account use).

**Still open:**

- An attacker who knows an email address can keep password sign-in throttled on browsers that have never signed in to it (ADR-021).
- Someone with database access and the server secret could correlate sender and recipient counters by transaction id or timing for up to 48 hours (`docs/DATABASE.md`).
- A stolen access token remains usable against Hintly's own pages until it expires (1 hour by default); HttpOnly cookies make theft harder, not impossible.
- C7 (shared-address amplification and penalty effects of per-network limits) is accepted as described in section 10 and ADR-017.
- After an account is deleted, Supabase Auth's audit log keeps the email in `auth.audit_log_entries` unless "Disable writing auth audit logs to project database" is on (`docs/DEPLOYMENT.md`), and backups keep data for their retention period (ADR-033).
- Another browser signed in to a deleted account keeps its session until the access token expires (up to an hour). It can reach no data: the profile and messages are gone.
- The provider settings for password change, IP forwarding and SMTP are hosted configuration and must be checked in the dashboard (`docs/DEPLOYMENT.md`).
