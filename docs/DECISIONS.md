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

**Status:** Accepted for Phase 0. The Cache Components and partial prefetching part is superseded by ADR-015; the rest stands.

**Decision:** The application was scaffolded with `create-next-app` 16.5.3 (App Router, `src/` directory, TypeScript strict, Tailwind CSS v4 through `@tailwindcss/turbopack`, ESLint, `@/*` alias). Its defaults `cacheComponents: true` and `partialPrefetching: true` were kept for Phase 0 and turned off for the MVP (ADR-015); `next.config.ts` no longer sets either. The package uses `"type": "module"`.

**Reason:** These are the framework's current recommended defaults. Cache Components changes how dynamic data, including request-time environment reads and authenticated data, must be marked; Phase 1 must confirm it fits Supabase SSR sessions and private inbox pages (which must never be cached in shared caches) before building on it.

## ADR-012: Shared rate limiting in PostgreSQL instead of Upstash for the MVP

**Status:** Accepted for MVP. Refines ADR-006; supersedes the Upstash variables added in Phase 0. The fixed windows and opportunistic clean-up are superseded by ADR-017 and ADR-018.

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

## ADR-017: Layered, recipient-aware submission limits

**Status:** Accepted. Refines ADR-012. Migration `20261219010000`. The numbers below are superseded by ADR-037; the design stands.

**Context:** The MVP limited each IP address (30 per hour) and each recipient (200 per hour, shared). One person on one address could not exhaust a recipient alone, but a person rotating addresses, or a small coordinated group, could fill the shared allowance and block every genuine sender for the rest of the hour. Full IPv6 addresses made rotation free: one device controls a whole /64.

**Decision:**

1. Group addresses into an IPv4 address or IPv6 /64 ("client") and an IPv4 /24 or IPv6 /48 ("network"), each HMAC'd on the server.
2. Keep per-client limits and add a per-network limit, all checked before the recipient lookup.
3. Add pair limits per client and per network for each recipient, so one sender or one network is held to a small fraction of any recipient's capacity.
4. When a recipient has accepted 50 or more messages in the last hour, tighten the hourly pair limits to 1 per client and 3 per network. This is the measurable signal of abuse: a sudden volume aimed at one person.
5. Keep the aggregate recipient limit of 200 accepted messages an hour as a safety cap, counting accepted messages only, exactly under concurrency.
6. Use sliding-window estimates instead of fixed windows.

Limits and their values are listed in `docs/DATABASE.md`.

**Reason:** To fill a recipient's hourly allowance, an attacker previously needed about 7 addresses. Now they need roughly 55 different /24 networks (or /48s) in an hour: 5 networks to reach the pressure threshold at 10 each, then 50 more at 3 each. Rotating within one provider block no longer helps. The shared cap remains, because without it a botnet could fill an inbox with thousands of messages an hour. No sender account, cookie or fingerprint is introduced, so anonymous sending is unchanged, and no sender data is stored with messages.

**Trade-offs:** People behind one carrier-grade NAT address, or one /24, share limits; a recipient whose link is shared in one large group on one mobile network may see some genuine senders refused while under pressure. A distributed attacker with many networks (residential proxies, botnets) can still reach the aggregate cap, after which genuine senders are refused until the window moves.

**Considered and not adopted now:**

- **A third-party challenge (Cloudflare Turnstile, hCaptcha) shown only under pressure.** It is the strongest practical defence against a distributed attacker. It adds an external service, a script on the public page, a new data processor to disclose in the privacy notice, a CSP change and a server-side verification call. Recommended as the next step if abuse is observed; the pressure signal above is where it would trigger.
- **Self-hosted proof of work under pressure.** No third party, but it costs a botnet little and burdens low-end phones.
- **Accepting messages past the cap into a held queue for the recipient to review.** Turns refusal of genuine senders into extra inbox volume the recipient controls. Needs schema and UI work; revisit with abuse reporting.
- **Removing the recipient cap.** Rejected: it would let a distributed attacker flood an inbox without bound.

## ADR-018: Scheduled clean-up of rate-limit counters with pg_cron

**Status:** Accepted. Supersedes the opportunistic clean-up in ADR-012. Requires an operator step per environment.

**Decision:** Each counter row records `expires_at`. `private.prune_rate_limit_counters()` deletes expired rows in batches and is scheduled every 15 minutes with pg_cron by running `supabase/ops/schedule-rate-limit-cleanup.sql`. Migrations do not enable extensions or schedule jobs.

**Reason:** pg_cron is a Postgres extension Supabase provides on every plan, so it needs no new service, credential or network path. A random delete inside the submission function ran in a request's transaction, added latency to unlucky visitors and stopped entirely when traffic stopped. Keeping the schedule out of migrations means applying migrations never changes hosted configuration silently. Expired rows are ignored when counting, so a missed run never weakens limits; only storage grows. Alternatives considered: a Vercel Cron route calling a service-role function (adds an HTTP endpoint and a shared secret), a Supabase Edge Function on a schedule (more moving parts for one DELETE) and table partitioning by day (more schema complexity than this volume needs).

## ADR-019: Setting a password without the current one requires a fresh recovery link

**Status:** Accepted. Corrected by the Phase 1 security follow-up (audit finding C5).

**Decision:** The app has exactly one way to set a password without the current one: the reset form, using the recovery grant from ADR-022, within 15 minutes of the recovery link (the JWT `amr` claim's `otp` entry, checked inside `setPasswordWithRecoverySession`). A signed-in session, however it was created, cannot set a password through the app. After a reset the account is signed out everywhere.

The provider enforces the same rule: Supabase Auth's **Secure password change** and **Require current password** settings must be on (`supabase/config.jsonc` enables both locally; `docs/DEPLOYMENT.md` lists them for the hosted project). With them, Supabase refuses `PUT /auth/v1/user` with a new password from a password session that does not supply the current one. `tests/integration/password-change.test.ts` proves this and fails if the settings are off.

**Correction:** The first version of this ADR said the app-level check worked "regardless of the hosted setting". That was wrong. A stolen access token can call Supabase Auth directly and skip every check in the app, so the app check alone protected only the app's own form. The real control is the provider setting; the app check is defence in depth. Session cookies are now HttpOnly (ADR-025), which removes the easiest way to steal a token (script injection), but not every way.

There is no settings-page password change yet; when one is added it must ask for the current password and send it to Supabase.

## ADR-020: Optional forwarding of the visitor's IP to Supabase Auth

**Status:** Accepted, off by default. Requires hosted configuration.

**Decision:** Sign-up, sign-in, password reset and email-link verification go through `src/lib/supabase/auth-gateway.ts`. With `HINTLY_AUTH_FORWARD_CLIENT_IP=true` and an `sb_secret_` key in `SUPABASE_SERVICE_ROLE_KEY`, it sends the visitor's IP in `Sb-Forwarded-For`. The gateway exports only the operations the app performs (sign up, sign in, request reset, verify link, adopt, revoke, set password from a recovery session) and never returns a client, so the secret key cannot reach database queries or `auth.admin` through it (audit finding C6; the first version exposed the whole `auth` namespace, including `auth.admin`).

**Reason:** All Auth calls come from the Next.js server, so Supabase Auth applies its per-IP limits (by default 30 sign-up, sign-in and recovery requests per 5 minutes, and the same for verification) to the server's address, shared by every visitor. A handful of people could lock everyone out of signing in. Supabase honours the header only when "IP address forwarding" is enabled for the project and the request uses a secret key; legacy `service_role` JWT keys are not accepted. Hintly's own database limits apply either way.

## ADR-021: Sign-in throttling that cannot lock the owner out

**Status:** Accepted. Replaces the account limits of the first Phase 1 version (audit finding C2). Migration `20261219010000`.

**Context:** The first version counted every sign-in attempt against the account (30 per 15 minutes) and every failed password (10 per 15 minutes), and capped reset emails at 3 an hour per account, counting refused requests too. Anyone who knew an email address could keep that person out of sign-in and recovery indefinitely, from rotating addresses.

**Decision:**

1. Sign-in is checked against the visitor's address (10 per 15 minutes) and network (100 per 15 minutes). There is no per-account attempts counter.
2. Failed passwords are counted per account only after Supabase has actually rejected a password. Attempts refused by the throttle never reach Supabase and are not counted, so they cannot renew it.
3. An account with 10 or more failures in the sliding 15-minute window refuses password sign-in from unknown browsers.
4. **Known devices.** After a successful sign-in (and after completing a reset or a bound sign-up confirmation) the browser receives a signed, HttpOnly cookie: `{purpose: device, account key, random 128-bit device id, issued, expires in 30 days}`, HMAC-SHA256 with a key derived by HKDF for that purpose. It is reissued with a new device id at every sign-in (rotation). A browser presenting a valid token for the account it is signing in to is judged by its own failure count (5 per 15 minutes) instead of the account's.
5. A successful sign-in or password reset deletes the account's failure counters.
6. Password reset has its own limits (5 per hour per address, 20 per network, 5 per account counting only requests allowed through) and ignores sign-in failures, so recovery is always available.

**Stolen-cookie analysis:** the token is not a credential. It never skips the password, the address limit or the network limit, and it only swaps the account's failure counter for a smaller one of its own. A thief who copies it gains at most 5 guesses per 15 minutes per stolen device instead of being blocked by the account throttle; forging one needs the server secret; one for another account is rejected (the account key is inside the signed payload); it expires after 30 days and is replaced at each sign-in. It is HttpOnly, `Secure` and `__Host-` prefixed in production, so injected script or a sibling subdomain cannot read or plant it.

**Residual risk:** an attacker who keeps failing passwords against an address can keep password sign-in throttled for that account on browsers that have never signed in to it. The owner's known browsers keep working, recovery keeps working, and a completed recovery makes that browser known. Throttling unknown browsers is the point of the control, so this is accepted.

**Alternatives considered:** a per-account CAPTCHA after failures (external service, rejected for now, see ADR-017); exponential back-off per account (still lets a stranger lock the owner out); no account throttle at all (leaves only per-address limits against a distributed guesser).

## ADR-022: Email links need a click, and never replace or create a session silently

**Status:** Accepted (audit finding C1).

**Context:** `/auth/confirm` verified the token on GET and signed the browser into whichever account the link belonged to, replacing any existing session. An attacker could send someone the attacker's own confirmation link and have them use the attacker's account unknowingly (login CSRF), and mail scanners that prefetch links could spend tokens.

**Decision:**

1. `/auth/confirm` is a page. GET only renders a button; it has no side effects and is `noindex` and `no-referrer`. Pressing the button posts to a Server Action (`confirmEmailLink`), which Next.js protects with an Origin check.
2. The token is verified with an in-memory client. Nothing reaches cookies until the action decides.
3. **Sign-up confirmation** adopts the session only when the browser holds a valid HttpOnly sign-up binding (`{purpose: signup-binding, account key, 24 hours}`, signed) for the confirmed address and no session is present. Otherwise the session is revoked and the visitor is asked to sign in (`/login?confirmed=1`). A different signed-in account is never replaced (`/auth/confirmed?account=other`, which shows the signed-in account's masked address and nothing from the URL).
4. **Recovery** never signs the browser in. The verified session is sealed (AES-256-GCM, purpose-bound key) into a 15-minute, HttpOnly, SameSite=Strict recovery grant. `/reset-password` names the account (`j***@example.com`). Saving the password signs the account out everywhere, clears the grant and redirects to sign in.
5. `type=signup` is accepted as the legacy name for `email`. `email_change` links are not accepted: the app has no email change.

**Trade-offs:** confirming on another device now ends at the sign-in page instead of signing that device in. One extra click on every email link.

## ADR-023: Sender-recipient pair limits store only a 24-bit tag

**Status:** Accepted (audit finding C3). Migration `20261219010000`.

**Decision:** The server derives pair keys as `HMAC-SHA256(secret, "pair" ‖ client unit ‖ recipient username)` and the same for the network unit. The database stores only the first 6 hex characters (24 bits) in pair counter names, next to the recipient id. No stored row contains both a sender key and a recipient.

**Reason:** The first version stored the full sender key in pair counters for 48 hours, so anyone reading the database could list every recipient one address had written to. Now a tag is meaningless without the secret, differs for the same sender at each recipient, and collides by design: with 16.7 million values per recipient it identifies nothing outside that recipient's own counters. Linking two recipients' tags to one sender requires the secret and the sender's address.

**Trade-offs:** two senders to the same recipient share a pair counter if their tags collide (about a 0.1% chance among 200 senders in one hour), which can refuse a genuine message early. Daily pair limits keep counters for up to 48 hours; shortening that would remove the daily limit. What remains stored, and for how long, is listed in `docs/DATABASE.md`.

## ADR-024: Expand, then contract, for database function signatures

**Status:** Accepted (audit finding C4).

**Decision:** A migration that changes an RPC signature keeps the old signature as a thin wrapper, executable by `service_role` only and commented `LEGACY`, until no deployment of the previous application serves traffic. The drop lives in `supabase/deferred/` and becomes a migration only then. `tests/integration/permissions.test.ts` checks the wrappers' grants and comments and runs the deferred drop inside a rolled-back transaction.

**Reason:** Vercel keeps the previous deployment serving while a new one builds and during rollbacks. Dropping the old signatures in the same migration would make every message and sign-in fail on the old deployment until the new one is live.

## ADR-025: HttpOnly session cookies

**Status:** Accepted (audit finding C5).

**Decision:** Supabase session cookies are set with `HttpOnly`, `SameSite=Lax`, `Path=/` and, in production, `Secure`. Hintly has no browser Supabase client: every Supabase call runs on the server, so no script needs to read the session.

**Reason:** `@supabase/ssr` defaults to cookies readable by script, so any script injection would hand over the access and refresh tokens. HttpOnly removes that path. Tested: the end-to-end suite asserts every `sb-` and Hintly cookie is HttpOnly, and sign-in, refresh in the proxy, sign-out and all flows pass with it.

**Trade-off:** adding a browser Supabase client later (for example Realtime) would require revisiting this.

## ADR-026: Dark-first interface, CSS motion and React view transitions

**Status:** Proposed (UI refinement, awaiting review).

**Decision:** Hintly ships one dark appearance: warm graphite surfaces (`paper` #121110, `raised` #1a1917, `sunk` #0d0c0b) with one amber accent (`mark` #f1b241, the brand amber; see ADR-027), defined as tokens in `src/app/globals.css`. Amber is reserved for the single key action on a page, unread state and focus. Motion uses CSS keyframes and transitions on `transform` and `opacity` only, plus React 19.3's `<ViewTransition>` for page changes (in `PageShell`, through `components/page-transition.tsx`, about 280 ms) and the inbox row to message morph (300 ms). React owns navigation: page content never fades on its own, it only settles into place (`.settle`, transform only), so fades never stack and the hero headline is visible from the first paint. `.enter` (fade and rise) is reserved for things that appear because of an action. No animation library is added and no configuration is needed: `experimental.viewTransition` was removed in Next.js 16.3.

**Reason:** Amber continues the existing yellow brand mark. It reads at 10.1:1 on `paper`, and its button label at 9.7:1. Control edges (`edge`) meet the 3:1 non-text contrast minimum. CSS and the built-in View Transitions API cover every requested interaction without client JavaScript or a dependency. Browsers without the API swap pages instantly, as before. `prefers-reduced-motion: reduce` is a second tier, not an off switch: spatial movement (rising, settling, scaling, sliding, morphing) is removed by redefining the keyframes, page and message transitions become short opacity fades, press feedback becomes a brief dim, and loading stays visible (static placeholders, a pulsing spinner). No content waits on an animation to become visible or usable.

**Mobile budget:** transform and opacity only; no blur, filters or layout animation; no endless decorative motion (the empty-inbox pulse runs three times); placeholders pulse as one layer per group; input focus changes instantly rather than repainting a shadow each frame; the unread badge bumps through the Web Animations API only when the count rises, with no React re-render.

**Constraints kept:** `loading.tsx` streams with HTTP 200, so it is scoped to the inbox list (route group `inbox/(list)`) and settings. It is never above `/inbox/[id]` or `/u/[username]`, whose 404s must stay real 404s. Transitions are client-side only and never change caching or authentication.

**Trade-offs:** there is no light theme. Adding one later means a second token set and a `prefers-color-scheme` branch. View transitions do not run on browser Back/Forward (a React design choice) and are not yet available in every browser.

## ADR-027: One logo geometry, drawn inline and generated into icons

**Status:** Proposed (brand implementation, awaiting review).

**Decision:** The supplied brand image is the source of the identity: two offset capsules crossed by an amber bar, beside the HINTLY wordmark (cream `#EFEBE4`, amber `#F1B241`, ink `#121210`, tile `#0A0A0A`). Its shapes were traced once into `src/components/brand/logo-geometry.json`, which is the only copy of the logo. The `Logo` component (`components/brand/logo.tsx`, server-compatible, no client JavaScript) draws the lockup or the symbol inline from that file. Capsules and lettering use `currentColor`, so one component serves dark and light surfaces, and the bar uses `--color-mark` (or `currentColor` in the `mono` tone). The gap around the bar is a real SVG mask cut-out, not a painted background. `--color-mark` becomes the brand amber `#f1b241` (10.1:1 on `paper`; on-mark text 9.7:1).

Every file asset is generated from the same JSON by `scripts/brand/generate-assets.mjs`, run by hand and never during the build: `src/app/favicon.ico` (16, 32 and 48 px), `src/app/icon.svg`, `src/app/apple-icon.png` (180 px), `public/icons/icon-{192,512}.png`, `public/icons/maskable-{192,512}.png` (the symbol inside the 80% safe zone), and the standalone SVGs in `public/brand/` (lockup in brand, light, mono and mono-dark versions, and the symbol for dark and light). Next.js links the `src/app` icons itself. `src/app/manifest.ts` serves `/manifest.webmanifest` (standalone, `start_url` `/inbox`, colours matching `paper`).

**Reason:** a single geometry keeps the header, footer, not-found pages, favicon and install icons identical and prevents logo files from being copied into components. Inline SVG costs no request, is crisp at any size and inherits colour. The script uses `sharp`, which Next.js already installs for image optimisation, so no dependency is added; if a future Next.js drops it, the script fails loudly and the committed assets stay valid.

**Trade-offs:** the wordmark is traced outlines, not a font, so changing the lettering means re-tracing. The generated PNGs and ICO are committed build inputs and must be regenerated, not hand-edited, after any change to the geometry. `/manifest.webmanifest` is excluded from the session-refreshing proxy, like other static files; it carries no user data.

## ADR-028: Phone-first home page, no scroll-triggered reveals

**Status:** Proposed (awaiting review).

**Decision:** The home page leads with the product on a 360px screen: headline, a one-line explanation, an example inbox (two rows, labelled as examples) and a single full-width "Create your link" button, all inside the first screen. The home header shows the logo and "Sign in" only (`PublicHeader showCta={false}`), so no action appears twice. Other public pages keep the header button. Header links no longer wrap, and "Sign in" has a 44px touch target. "How it works" is a compact numbered list. The scroll-linked `.reveal` animation is removed; the one load cascade (`.settle`) stays.

**Reason:** on the live site at phone width the header wrapped, the first screen showed four buttons for two actions, and the example message, which explains the product fastest, sat below the fold. Scroll-triggered fades are excluded by the project owner's build rules and can leave content invisible to tools that capture pages without scrolling.

**Trade-offs:** visitors on the home page reach sign-up only through the hero button. Desktop keeps the single 768px column.

## ADR-029: Light theme by default, dark on request; shorter passwords; cleaner free text; SEO basics

**Status:** Proposed (awaiting review). Supersedes the "dark is the only theme" part of ADR-026.

**Theme:** light (warm paper `#f7f6f2`, ink `#1b1915`) is the default for everyone. A switch in every header stores `hintly-theme=dark` in `localStorage`; `/theme-init.js`, a tiny same-origin blocking script in `<head>`, sets `<html data-theme="dark">` before first paint, so there is no flash and no inline script (CSP `script-src 'self'` still holds). Tokens are semantic CSS variables overridden under `[data-theme="dark"]`; `mark-ink` is the amber used as text or rings (`#8f5a00` on light, 5.4:1; brand amber on dark). Switching reveals the new theme as a circle from the switch (View Transitions), instant under reduced motion. The proxy matcher now skips `.js` and `.xml` files so the script and sitemap never wait on a session refresh. Trade-off: the theme does not follow the operating system setting, by the owner's choice.

**Passwords:** the minimum is 6 characters in the app, matching the hosted Supabase setting, at the owner's request. NIST SP 800-63B-4 recommends 15 for password-only accounts; the existing per-account, per-device and per-network sign-in limits are the compensating control. Revisit when breached-password checks or a second factor become available.

**Free text:** messages and display names are NFC-normalised; control characters and bidirectional override or isolate characters (U+202A to U+202E, U+2066 to U+2069) are removed; text that draws nothing (only whitespace or zero-width characters) is rejected as empty. Emoji sequences are untouched. Validation runs in the shared Zod schemas at every server boundary.

**SEO:** `robots.ts` (account routes disallowed), `sitemap.ts` (home, sign-up, privacy, sign-in), a build-time Open Graph image, `metadataBase`, per-page descriptions and canonical URLs. Personal links `/u/...` stay `noindex` and are not listed, but are not disallowed in robots so crawlers can read the `noindex`.

**Motion added:** the sent note folds away before the confirmation rises in; ticks draw themselves (copy and send); the empty-inbox pulse is now a static dot. No scroll-triggered motion.

## ADR-030: Link preview images with bundled fonts and no third-party fetches

**Status:** Proposed (awaiting review).

**Context:** shared `/u/[username]` links previewed with a generic text card in a fallback font. next/og cannot use the site's web font, and by default it fetches missing glyphs from Google Fonts and emoji from a CDN at render time.

**Decision:** each profile link gets its own 1200x630 preview (monogram, display name, "Send @name an anonymous message", H mark). Bricolage Grotesque Bold and Medium (latin subset, SIL OFL 1.1) live in `src/assets/fonts` and are read from disk. A display name is shown only when the bundled font covers every character, so no text is ever sent to a third party and renders never wait on one. Unknown, invalid or unreachable profiles get the generic card. The image is cached for a day by `Cache-Control`, and preview routes are excluded from the proxy so they never carry a session cookie.

**Consequences:** names in non-Latin scripts or with emoji appear on the card by username only. Changing a display name reaches previews within a day.

## ADR-031: The Hintly card and the graphite stage

**Superseded in part by ADR-036** (the note replaces the card, and the stage panel is gone).

**Status:** Proposed (awaiting review).

**Context:** pages read as a plain blog: a message was text on a sheet, and the send page was a form. Anonymous messaging apps (NGL, Tellonym), rendered and measured in December 2026, build both ends on one card: a neutral strip with the owner and a prompt, and a coloured body for the words. Their colours (pink to orange gradients) and their invented "people just tapped the button" counters are not used.

**Decision:**

- One card, written on and read. A white strip with the owner's monogram, @username and the prompt; a pale amber body to write in on `/u/[username]`; a full amber body for a received message on `/inbox/[id]`, ending in a stamp with the mark and the owner's link. Inbox cards use the amber body while unread. `src/components/hintly-card.tsx` holds the card, strip, body, monogram and stage.
- The stage is a graphite panel (`#1b1916`), inset from the screen edge with 32px corners, behind the send page, the message page and the home page hero. Inside it the dark tokens apply in either theme; a card on it keeps the light surface in the light theme. The writing body stays pale amber in both themes, because amber mixed into a dark surface turns olive.
- One radius scale: 12px controls, 24px cards, 32px panels, pills rounded fully. A card has a solid lip under it, not a soft shadow.
- Header, content and footer share a frame width (768px narrow, 1024px wide), so their edges line up.
- Until prompt links exist, every strip reads "Tell me what you really think."
- The story image is the same card drawn on graphite.
- The stage is a full-width panel inset 8px (16px from 640px) from the screen edge, as NGL's home page frames itself; its content aligns with the header on phones and is centred on wider screens.
- The home page carries one moving element, a strip of prompts across the top of the hero, with a pause switch at its end (WCAG 2.2.2); it holds still under reduced motion. Its example cards carry a visible "Example" chip and the handle @your.name, which can never be registered.

**Consequences:** sign-in, account, settings, 404 and privacy pages still use the earlier layout and the narrow header until part B, so the header widens and narrows when moving between them on desktop. The send button is cream on graphite in both themes.

## ADR-032: Paper grain, sealed notes and shorter copy

**Superseded in part by ADR-036** (unread notes are no longer sealed).

**Status:** Proposed (awaiting review).

**Context:** after ADR-031 the pages still read as generated: flat surfaces, and copy that explained what the screen already showed. 2026 write-ups of AI-built sites list the same signs (uniform flat cards, a stock "how it works" section, slogan lines, repeated claims) and warn that grain and hand-drawn looks are becoming the next default, so texture has to be quiet and in one place. Writing guidance for interfaces (NN/g, government content guides) says to cut help text the screen already makes obvious.

**Decision:**

- Every Hintly card surface carries a paper grain: a 180px tile of SVG fractal noise (two octaves) as a background image, dark specks on light surfaces, light specks on dark ones, strongest on amber and faint on white. Tokens `--grain`, `--grain-amber`, `--grain-on-light`, `--grain-on-dark` follow the theme islands of ADR-031; `.grain` and `.grain-amber` apply them; forced colours drop them. The story image draws a seeded noise tile over the same areas, scaled so its specks match the screen grain in size (`story/grain.ts`). Nothing else on the page gets texture.
- Unread messages arrive sealed. In the inbox an unread card shows a folded amber body with the mark on the crease, and its strip gives the message's length ("A few words" to "A long one"), never its words: the text is not rendered, so it is not in the HTML or the page data until the owner opens it. Screen readers hear "Sealed message:". On the first view the message page unfolds the body from its top edge once (`Unseal`, `.unseal`); under reduced motion it is simply shown open. The fold is drawn with two linear gradients (a crease and a shaded lower half); they draw an object, not decoration, so the no-gradients rule does not apply. The list query still reads unread bodies to measure them on the server; returning only their length from the database is a possible hardening. Opened cards show their text as before.
- The home page is the hero alone: headline, one line ("Anonymous messages from anyone with your link."), the button and the example cards. "How it works" and the anonymity section are gone; the footer link to the privacy page remains, and the footer line is now the mark and "Hintly".
- Copy is cut to what each screen needs, with contractions throughout. Kept on purpose: the check-email page's conditional wording, so it never reveals whether an address has an account, and "Didn't ask for this? Close this page." on email links. The missing-profile page no longer says a username can be changed or an account deleted, since neither is possible.

**Consequences:** the home page has less text for search engines; the title, description and privacy page carry the keywords. Sealed cards cannot be previewed: an owner must open a message to read it, which marks it read. One line stays under the headline, though cutting it was first proposed: without it, "anonymous" appeared nowhere above the fold.

## ADR-033: Account deletion, retired usernames and 18+

**Status:** Proposed (awaiting review).

**Context:** people had no way to delete their account. Nigeria's Data Protection Act 2023 gives a right to erasure and treats anyone under 18 as a child, whose data needs a parent's consent and age checks. In 2024 the FTC settled with NGL, an app much like Hintly, and banned it from serving under-18s. Deleting a profile would also free its username, so someone else could claim it and receive messages meant for the person who left.

**Decision:**

- **Deletion in Settings.** "Delete account" opens a second step in place (it rises in, like deleting a message): a warning, the password and "Delete for good". Someone who never chose a username reaches the same form: Settings shows them only the Account section, and onboarding links to it ("Changed your mind? Delete your account."). The server re-checks the password on a throwaway Auth client (`checkPassword`, which never touches the browser's session), rate limited and counted exactly like a failed sign-in, so an unattended open session cannot be used to guess the password. It then deletes the Auth user with the admin API (`auth.admin.deleteUser`). The existing cascades remove the profile and every message at once; nothing is soft-deleted. Two things outside Hintly's tables outlast the delete: Supabase Auth's audit log (`auth.audit_log_entries`, which records sign-ins and the deletion with the email) unless it is turned off (`docs/DEPLOYMENT.md`), and database backups for their retention period. The browser is signed out, the device cookie is dropped and the owner lands on `/account-deleted`.
- **Retired usernames.** A trigger on `public.profiles` records `sha256(username)` in `private.retired_usernames` when a profile is deleted; a second trigger rejects a new profile with a retired name with SQLSTATE `23505`, which onboarding already shows as "That username is taken." Only the hash is kept, with no link to the account; no API role can read the table (`20261221090000`). Usernames are short, so the hash can be matched by guessing names; it keeps the table from being a readable list, not a secret.
- **Motion.** The 18+ tick draws itself when ticked, in the same stroke as "Copied". On `/account-deleted` a small stack of sealed notes folds away one by one and the space closes (`.goodbye-stack`, reusing `fold-away`); under reduced motion the stack is not shown, so nothing moves or jumps.
- **18+.** Sign-up requires a ticked "I'm 18 or older" box, validated in `signUpSchema` on the server. The privacy page says Hintly is for people 18 and over. Senders have no account and see no gate.

**Alternatives considered:** a `security definer` function `delete_own_account()` callable by `authenticated` (it puts a function that deletes from `auth.users` directly into the database, and a stolen session could call it without the password); soft delete with a grace period (keeps data the owner asked to remove, and needs a cleanup job); keeping usernames free after deletion (lets someone take over a departed person's link).

**Consequences:** deletion is immediate and cannot be undone; there is no grace period. A retired name can never be used again, including by the same person signing up again. The checkbox is self-declared and stops no one determined to lie; it sets the terms and the audience. The admin client now also calls the Auth admin API, for this one operation. The migration must be applied before this code is deployed, or names deleted in between are never retired. A browser elsewhere stays signed in to a deleted account until its access token expires (up to an hour); it can read nothing, since the profile and messages are gone. A name being retired and claimed in the same few milliseconds can slip past the check; that is accepted (`docs/DATABASE.md`).

## ADR-034: Answer on story, drawn on the device

**Status:** Proposed (awaiting review).

**Context:** owners share messages to their stories, and the usual post in this kind of app is the question with the owner's answer under it. The answer is the owner's own words about an anonymous message, so keeping it would add data Hintly does not need.

**Decision:** the message page has an optional "Your answer" field (since ADR-035, a paper slip on the note itself) (up to 200 characters). The story image draws the message card as before and the answer large under it, in paper on graphite; with an answer the message keeps 560px of height instead of 1000 so both always fit (`story/answer.ts`, unit tested). The field has no name and no form, so it is never submitted, and nothing on the page sends it anywhere; the e2e test checks that no request carries it. The image is redrawn 250ms after typing stops so the image is ready before the tap (iOS needs a fresh tap to open the share sheet).

**Consequences:** the answer is lost on leaving the page, by design. A very long answer is drawn smaller and cut with "…" at the bottom of its block.

## ADR-035: The message page is a torn note made for screenshots

**Status:** Proposed (awaiting review).

**Context:** owners mostly share by screenshotting the message page into a group chat, where it is seen small. There the card looked like any rounded app card, nothing on it said the message was anonymous, and the screenshot caught the buttons around it.

**Decision:**

- The message is a torn paper note (`Note`): "From" with the sender inked out, "To @username", the message, the mark and the link. It replaces the monogram and the default prompt on this page.
- The ink bar has a fixed size and is decoration only. Hintly has no sender name to cover, so the bar must never lift, thin, scale with a name or offer a reveal. Screen readers hear "From: Anonymous".
- Each note's tear and ink are generated from the message id (`note/torn.ts`, `note/ink.ts`), so they are stable and differ between notes. The id is hashed for looks only.
- The message is set as large as it fits (`note/type.ts`). The size is estimated from average letter widths on the server, so the text never resizes after it appears; sizes are relative to the note's width.
- The owner writes an answer straight onto a slip over the note's corner. The rules in ADR-034 hold: no name, no form, never sent.
- Three papers (amber, black, white) are a choice for the moment and are not stored.
- "Full screen" opens the note alone in a native `<dialog>`; a tap anywhere or Escape closes it. Its Close button fades after two seconds so it stays out of the screenshot, and stays visible when focused by keyboard.

**Consequences:** a browser's own address bar still shows in a full-screen screenshot; an iPhone gives web pages no way to hide it.

## ADR-036: One note everywhere, nothing to wait for

**Status:** Proposed (awaiting review).

**Context:** the owner reported that opening a sealed message wasted time, that the app felt slow to respond, that the pages felt cluttered, and that the moving line of example prompts on the home page had no reason to be there. The functions ran in Washington, D.C. (`iad1`, Vercel's default) while the database is in Ireland (`eu-west-1`), so every query crossed the Atlantic, and the inbox asked its questions one after another.

**Decision:**

- **No seal.** An unread message shows its words in the inbox at once, on amber paper with "New" beside the time; a read one is on white paper. Nothing unfolds. This replaces the ADR-032 promise that an unread message's words stay out of the inbox page. Only the owner can load that page, as before, and a message is still marked read only when its own page is opened.
- **Speed.** `vercel.json` runs the functions in Dublin (`dub1`), beside the database. The inbox and message pages ask for the profile, messages and unread count together. The first six messages in the inbox are loaded ahead (`prefetch`), so opening one needs no trip to the server. Page changes are a 110ms fade (280ms before). The story image is first drawn 1.2 seconds after the page appears, so it does not compete with the first tap.
- **One note.** The torn note of ADR-035 is also the send page (the sender writes on it), the inbox, the home page example and the story image. The rounded card and the dark stage panel are removed.
- **Less on each page.** Removed: the prompt strip and second example on the home page, the message openers and the padlock on the send page, the character count until 200 are left, the "Your link" heading in the inbox, and the line under "Share to story".
- The third paper is white rather than cream, so it shows against the page.

**Consequences:** each inbox view costs up to six extra page renders and their queries, all under the same RLS. A message loaded ahead is held in the owner's browser memory; signing out clears it (tested). Someone looking over the owner's shoulder can now read new messages in the inbox list. Moving functions to Dublin takes effect on the next deployment.

## ADR-037: Sending limits sized for a group, not one person

**Status:** Proposed (awaiting review). Changes the numbers in ADR-017.

**Context:** people share their link in group chats. Everyone on one Wi-Fi, and often on one mobile carrier, reaches the server from one address, and ADR-017 allowed an address 3 messages to one person in 10 minutes. The fourth friend was refused. The live counters showed the limit had refused messages at least twice. Refused attempts also counted, so trying again made the wait longer for everyone at that address.

**Decision:**

1. Raise every sending limit to fit a group behind one address: 30 messages to one person per 10 minutes, 100 per hour and 300 per day. The full table is in `docs/DATABASE.md`.
2. Raise the pressure point from 50 to 300 messages an hour. At 50, the 100 per address could never be reached.
3. A refused message no longer uses up the limit that refused it.
4. Sign-in, sign-up and password reset limits do not change.

**Trade-offs:** one address can now send someone up to 100 messages an hour, where it could send 5. Filling an inbox's hourly allowance takes about 14 networks instead of 55. A flood at the 1,000 cap with the longest messages stores roughly 2 to 8 MB an hour, which matters on a 500 MB free database if it runs for days. The owner can pause the inbox at any time.

**Considered:** removing the limits (one script could then fill an inbox and the database); a cookie or fingerprint to tell people at one address apart (a script drops the cookie, and a fingerprint identifies senders, which breaks the promise of anonymity). If floods do happen, a challenge shown only under pressure, as described in ADR-017, is the next step.

## ADR-038: One quiet design on every page

**Status:** Proposed (awaiting review). Replaces the palette of ADR-026, the default theme and body typeface of ADR-029, and the papers and full-screen view of ADR-035. The rules on the ink bar (ADR-035) and on the reply never leaving the device (ADR-034) still hold.

**Context:** the owner supplied a design brief (an obsidian page, lit paper, one amber accent) and ten rules for removing generic interface habits, and asked for both on every page. Measured before the change, at 390 by 844: coloured left borders on three pages and on the link preview images; form errors that pushed the form down (layout shift 0.037 on sign-up and sign-in, 0.109 after sending); a header that changed width between pages; and 30 to 50 words of interface text on pages with one thing to do.

**Decision:** each rule has one place in the code, so a new page follows it without being told to.

1. **No coloured left borders.** `Notice` is a plain box, `Callout` is gone, and the link previews lost their amber edge.
2. **Delete extra text, then delete more.** A page has a title, at most one line, and its controls. Not-found pages have one way on.
3. **Never nest modals.** The app has one dialog, the story composer. Deleting a message or an account asks once more in place.
4. **Plain copy.** Buttons say what happens: "Keep it", "Yes, delete it", "Save image".
5. **Badges are for exceptions.** The unread count is the only one. Unread messages are lit paper and read ones are plain; the visible "New" is gone, and screen readers still hear it.
6. **Nothing moves.** Every field keeps a line for its error (`form-fields.tsx`), a control that changes its label is sized for the longest one (`Swap`), confirmations float (`Toast`), and read and unread rows share one box. `tests/e2e/no-layout-shift.spec.ts` checks it.
7. **The full row is the control:** messages, the link in Settings, and the switch for new messages.
8. **The main action sits at the foot of the screen** on a phone (`.dock`), as it does in the apps people already use.
9. **One skeleton** (`RowsSkeleton`), in the same box as a real row.

Also decided:

- **Dark is the default theme.** Light is kept, and the switch moves from every header to the footer. A saved choice of light is respected; anyone who never chose now opens in dark.
- **Type:** Bricolage Grotesque for headings and messages, Plus Jakarta Sans for the interface (replaces Atkinson Hyperlegible), JetBrains Mono for handles, links and times.
- **Story composer:** three cards (Midnight, Morning, Amber), a reply, and a preview with Instagram's or WhatsApp's own controls over it. `story/layout.ts` is pure and tested for every card: words stay on their paper and out of the bands social apps draw over. The preview and the saved image run the same code.
- **Onboarding asks for a username only.** The display name is in Settings.
- **Sign out moves to Settings**, and the mobile menu is gone: both destinations are always in the header.

**Consequences:** a full-screen view of the note alone is no longer offered; the note still carries the owner's link, so a screenshot of the message page still shares it. A message is cut to two lines in the inbox, so every row has the same height.

**Not included:** clues from the sender, prompts stored with a message, archiving, reporting and message screening. The brief shows them, but each needs a database migration and a privacy decision, so nothing on a page pretends to offer them.
