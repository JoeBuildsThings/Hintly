# Hintly architecture decisions

This log records material decisions. Add new entries rather than silently changing existing decisions. If a decision is superseded, mark it as superseded and link to the replacement.

## ADR-001: Build a general-purpose anonymous messaging product

**Status:** Accepted

**Decision:** Hintly is available to anyone and is not institution-, faculty-, or campus-specific.

**Reason:** The product brief is a general-purpose messaging service. The original faculty context explains why the project was requested, not who the product serves.

## ADR-002: Recipients authenticate; senders do not

**Status:** Accepted

**Decision:** People who receive and manage messages create accounts. Anyone with a recipient's public link can send without registering.

**Reason:** This is the central product interaction and should remain simple for senders while keeping inbox access private.

## ADR-003: Use a Next.js modular monolith

**Status:** Accepted for MVP

**Decision:** Use Next.js App Router, TypeScript, and server-side route/service boundaries in one deployable application. Do not create a separate backend service or microservices for the MVP.

**Reason:** This keeps operational complexity low while providing clear boundaries for public submission, authentication, inbox, and moderation features.

## ADR-004: Use Supabase Auth and PostgreSQL

**Status:** Accepted for MVP

**Decision:** Use Supabase Auth for recipient authentication and PostgreSQL for application data. Enforce data ownership with RLS.

**Reason:** Managed authentication and relational data fit the product's ownership and privacy requirements.

## ADR-005: Use cookie-based Supabase SSR integration

**Status:** Accepted, implementation must follow installed framework version

**Decision:** Use `@supabase/ssr` for Next.js cookie-based sessions and follow current official Supabase guidance. Next.js 16 uses `proxy.ts`; earlier supported versions use `middleware.ts`.

**Reason:** Session refresh and server-side identity verification must work correctly across server-rendered routes.

## ADR-006: Add shared rate limiting for public submission

**Status:** Accepted for pre-launch implementation

**Decision:** Use Upstash Redis or an equivalent shared rate limiter for public submission endpoints. Do not rely on in-memory per-instance counters in a serverless deployment.

**Reason:** Public endpoints need abuse controls that work across concurrent server instances.

## ADR-007: Do not promise absolute anonymity

**Status:** Accepted

**Decision:** Recipient interfaces do not expose sender identity. Product copy must not claim that the service is untraceable or that no technical metadata is processed.

**Reason:** Operational security and abuse prevention may require limited technical metadata. Privacy promises must match actual system behaviour.

## ADR-008: CI is the production build gate

**Status:** Accepted

**Decision:** GitHub Actions on Ubuntu with Node.js 22 runs `npm ci`, lint, typecheck, unit tests, format check and `next build` for every pull request and push to `main`. A branch is not merged unless CI is green. Local development on 32-bit ARM Termux runs every check except the build. Vercel previews provide browser testing once configured.

**Reason:** Lightning CSS, required by Tailwind CSS v4, has no 32-bit Android ARM binary. Shims or substitute native modules would be fragile and would make local builds differ from production builds. See `docs/DEVELOPMENT.md`.

## ADR-009: Lazy, split environment validation

**Status:** Accepted

**Decision:** Environment variables are validated with Zod in `src/lib/env/client.ts` (only `NEXT_PUBLIC_` keys, enforced at compile time) and `src/lib/env/server.ts` (`server-only`, no `NEXT_PUBLIC_` keys, enforced by tests). Validation runs on first use through `getClientEnv()` and `getServerEnv()`, not at build time. Empty values count as unset. There are no default values. Server variables are optional until the feature that needs them lands; that feature must then make them required. The variable is named `NEXT_PUBLIC_SUPABASE_ANON_KEY`; a Supabase publishable key may be stored in it, and Phase 1 may rename it after checking current Supabase guidance.

**Reason:** Builds and CI must work before infrastructure exists, without placeholder credentials that would weaken validation. Code that needs configuration still fails clearly instead of running with missing values.

## ADR-010: Security header baseline with report-only CSP and opt-in HSTS

**Status:** Accepted

**Decision:** Send `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, a restrictive `Permissions-Policy` and a report-only CSP on all routes. HSTS is sent only when `HINTLY_ENABLE_HSTS=true` at build time. An enforced CSP waits for a nonce strategy.

**Reason:** These headers add protection without breaking Next.js. An enforced CSP without nonces would either block Next.js inline scripts or need `'unsafe-inline'`, which removes most of its value. HSTS is hard to undo once browsers cache it, so it must be enabled deliberately per deployment. See `docs/SECURITY.md` section 8.

## ADR-011: Next.js 16 scaffold defaults

**Status:** Accepted for Phase 0, review in Phase 1

**Decision:** The application was scaffolded with `create-next-app` 16.5.3 (App Router, `src/` directory, TypeScript strict, Tailwind CSS v4 through `@tailwindcss/turbopack`, ESLint, `@/*` alias). Its defaults `cacheComponents: true` and `partialPrefetching: true` are kept. The package uses `"type": "module"`.

**Reason:** These are the framework's current recommended defaults. Cache Components changes how dynamic data, including request-time environment reads and authenticated data, must be marked; Phase 1 must confirm it fits Supabase SSR sessions and private inbox pages (which must never be cached in shared caches) before building on it.

## ADR-012: Shared rate limiting in PostgreSQL instead of Upstash for the MVP

**Status:** Accepted for MVP. Refines ADR-006; supersedes the Upstash variables added in Phase 0.

**Decision:** Rate limits for anonymous submissions and for sign-in, sign-up and password reset are fixed-window counters in `private.rate_limit_counters`, consumed inside security-definer functions callable only by `service_role`. Clients are keyed by an HMAC of their IP address (`HINTLY_RATE_LIMIT_SECRET`), so raw addresses are never stored. The Upstash variables were removed because nothing used them.

**Reason:** ADR-006 requires a limiter shared across serverless instances; the database already is one, and enforcing limits in the same transaction as the write means they cannot be bypassed by calling the database directly. It avoids a new service and dependency for the MVP. Revisit if counter writes become a measurable load on the database.

## ADR-013: Messages are written only through a service-role database function

**Status:** Accepted

**Decision:** `submit_anonymous_message(username, body, client_key)` is the only write path for messages and is executable only by `service_role`. The Next.js server validates input, derives the client key and calls it with the secret key. The database grants `service_role` no table privileges, so the secret key cannot read or write tables directly through the Data API.

**Reason:** If `anon` could execute the function, anyone could call it directly with the public key and skip server-side validation and IP-based limits. Keeping the secret key's power limited to reviewed functions narrows the damage if it leaks.

## ADR-014: Profiles are created at onboarding and usernames are immutable

**Status:** Accepted. Supersedes the `auth.users` trigger and username updates in migration `20261218223934`.

**Decision:** A signed-in user creates their own profile row (enforced by RLS) on `/onboarding`. Usernames cannot be changed afterwards (no column grant). The follow-up migration `20261218233000` drops the signup trigger.

**Reason:** With a trigger, a taken or invalid username fails the whole signup with a generic database error. A changeable username breaks links already shared and lets someone else claim the old name to receive messages meant for the original owner. A rename feature can be designed later with a hold period for released names.

## ADR-015: Cache Components disabled for the MVP

**Status:** Accepted. Supersedes the Cache Components part of ADR-011.

**Decision:** `cacheComponents` and `partialPrefetching` are turned off. Pages that read the session are rendered dynamically per request.

**Reason:** Almost every MVP page depends on the signed-in user, and private inbox pages must never be cached. Cache Components would require a Suspense boundary around every session read for little benefit at this stage. Revisit for the public pages once traffic warrants it.

## ADR-016: Token-hash email links and server-only Supabase access

**Status:** Accepted

**Decision:** Email confirmation and password reset use Supabase's token-hash flow handled by `/auth/confirm` (custom email templates in `supabase/templates/`). All Supabase calls happen on the server (Server Components, Server Actions, the confirm route and `proxy.ts`); there is no browser Supabase client. Identity is verified with `getClaims()`.

**Reason:** Token-hash links work even when the link is opened in a different browser from the one that signed up, unlike the PKCE code flow. Keeping Supabase off the browser removes a class of client-side mistakes and keeps the publishable key's use to server code, with RLS as the backstop.
