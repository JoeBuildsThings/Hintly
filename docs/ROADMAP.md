# Hintly implementation roadmap

**Current phase:** MVP live at https://hintlyanonymous.vercel.app. Abuse reporting and the launch readiness checks in Phase 5 are still open.

**Build gate:** GitHub Actions CI (`.github/workflows/ci.yml`, Ubuntu, Node.js 22) runs lint, typecheck, unit tests, format check and the production build, plus RLS integration and Playwright end-to-end tests against a local Supabase stack. Local 32-bit ARM Termux environments cannot run `next build` (ADR-008, `docs/DEVELOPMENT.md`), so a green CI run is required before merging.

## Phase 0: Foundation

- [x] Create GitHub repository.
- [x] Establish product brief and engineering instructions.
- [x] Document architecture, security baseline, and decisions.
- [x] Scaffold Next.js App Router with strict TypeScript and linting (Next.js 16.5.3, Tailwind CSS v4, ESM package).
- [x] Add formatting (Prettier), environment validation (Zod, lazy, client/server split), and CI checks.
- [x] Add baseline security headers (report-only CSP, opt-in HSTS) and development documentation.
- [x] Confirm the first CI run on GitHub is green on the Phase 0 scaffold.
- [ ] Enable branch protection on `main` requiring the CI check (GitHub settings).
- [ ] Confirm the approved Stitch screens and design tokens are the implementation reference.

## Phase 1: Database and authentication

- [x] Create the dedicated Hintly Supabase project.
- [x] Design, review, commit and apply the initial versioned database migration (`20261218223934`).
- [x] Add private messages, ownership policies, and column-scoped recipient updates.
- [x] Add a public-profile lookup function that exposes only approved public fields.
- [x] Harden grants, move profile creation to onboarding, make usernames immutable, add database rate limiting (`20261218233000`, ADR-012 to ADR-014).
- [ ] Apply `20261218233000`, `20261219010000` and `20261219120000` to the hosted project and re-run the post-application checks.
- [x] Phase 1 security hardening: layered recipient-aware limits, IPv6 /64 grouping, account-keyed auth limits, pause race fix, password change only after a fresh email link, default-privilege hardening, catalog permission tests (`20261219010000`, ADR-017 to ADR-020).
- [x] Phase 1 security follow-up (audit C1 to C6, local only, not deployed): click-to-confirm email links that never replace a session, recovery grants that name the account, known-device sign-in throttling that cannot lock the owner out, 24-bit pair tags, expand/contract RPC wrappers, HttpOnly session cookies, provider-enforced password change (ADR-019, ADR-021 to ADR-025).
- [ ] Hosted rollout of the follow-up: `db push`, Auth settings (secure password change, require current password, IP forwarding, SMTP), deploy, then the deferred legacy-wrapper drop (`docs/DEPLOYMENT.md`).
- [ ] Enable Auth IP forwarding in the hosted project and set `HINTLY_AUTH_FORWARD_CLIENT_IP` (ADR-020).
- [x] Rename the public Supabase environment variable to the publishable-key convention.
- [x] Implement Supabase SSR clients and session refresh for Next.js 16 (`proxy.ts`).
- [x] Implement email/password sign-up with email confirmation, sign-in, sign-out and password reset.
- [x] Decide on Cache Components: disabled for the MVP (ADR-015).
- [x] Add automated RLS, rate-limit and permission tests, run in CI.
- [ ] Configure preview and production environment variables in Vercel.
- [ ] Configure Google OAuth and redirect allow lists.

## Phase 2: Public message submission

- [x] Build the public recipient link (`/u/[username]`) and message form.
- [x] Validate with Zod on the server and bound message size (2,000 characters).
- [x] Call the service-role-only database submission function from a Server Action.
- [x] Add shared rate limiting per client and per recipient.
- [x] Enforce paused-inbox behaviour in the database write path.
- [x] Test that anonymous users cannot read messages or private profile data.
- [x] Add a scheduled clean-up of expired rate-limit counters (`private.prune_rate_limit_counters`, ADR-018).
- [ ] **Mandatory before launch:** enable pg_cron and run `supabase/ops/schedule-rate-limit-cleanup.sql` in each hosted environment, then confirm a successful run (`docs/DEPLOYMENT.md`, step 2). The privacy page depends on it.
- [ ] Review abuse thresholds against real traffic; if distributed floods are observed, add a challenge shown only under recipient pressure (ADR-017).

## Phase 3: Recipient inbox

- [x] Build the authenticated inbox with share link, unread markers and pagination.
- [x] Implement message detail, read state, two-step deletion, and pause/resume controls.
- [x] Enforce recipient ownership in server logic and RLS.
- [x] Add empty, error, success and paused states.
- [x] Add All and Unread inbox tabs (`?show=unread`), kept across pages.
- [x] Keep the footer and `/privacy` link on signed-in pages.
- [x] Implement and verify account deletion, with deleted usernames retired for good (ADR-033).
- [x] Add loading states for slow connections: one row skeleton for the inbox and Settings (ADR-038).

## Phase 4: Abuse reporting and privacy

- [ ] Implement report submission and authorised handling.
- [ ] Define data retention and deletion semantics.
- [ ] Write accurate privacy and acceptable-use copy. (A plain-language `/privacy` page exists; it still needs legal review and an acceptable-use policy.)
- [ ] Review abuse response and escalation procedures.

## Phase 5: Quality and launch readiness

- [x] Add unit, integration, and end-to-end tests.
- [ ] Test authentication, OAuth redirects, RLS, public submission, and abuse controls.
- [ ] Review accessibility, keyboard navigation, and reduced motion.
- [ ] Review performance, cache boundaries, and privacy-conscious logging.
- [ ] Introduce a nonce-based enforced CSP and a CSP reporting endpoint, or record why not.
- [x] Brand identity: logo component, favicon, Apple and Android icons, maskable icon and web app manifest from one geometry (ADR-027). Awaiting review.
- [x] Custom not-found pages with real HTTP 404 status: global, unknown profile link, and missing inbox message. Awaiting review.
- [ ] Configure Vercel preview and production deployments.
- [ ] Complete a security review before public launch.

## Growth and polish

- [x] Small fixes: inbox tabs, footers on signed-in pages, 44px controls.
- [x] Send page as a note card with message openers.
- [x] Per-user link preview images (ADR-030).
- [x] Story image export and a branded message card.
- [x] Card system, part A: the Hintly card and graphite stage on the send, message, inbox and home pages, and the story image drawn as the same card (ADR-031).
- [x] Paper grain on every card and the story image, sealed unread notes that unfold on first open, the home page cut to its hero, and shorter copy throughout (ADR-032).
- [x] Sign-up requires confirming the person is 18 or older; the privacy page says so (ADR-033).
- [x] Answer on story: the owner types an answer that is drawn under the card on the story image, on the device only (ADR-034).
- [x] The message page as a torn note made for screenshots, with the answer on a paper slip, three papers and a full-screen view (ADR-035).
- [x] The torn note on the send page, inbox, home page and story image; no sealed messages, fewer things on each page, and faster opening (ADR-036).
- [x] Sending limits sized for a group chat behind one address (ADR-037).
- [x] One design on every page, including sign-in, account, onboarding, settings, 404 and privacy (part B of the card system), and a story composer with three cards and app previews (ADR-038). Awaiting review.
- [ ] Clues from the sender, archiving, reporting and message screening: each needs a migration and a privacy decision first.
- [ ] Prompt links: one link per prompt (`/u/name/q/slug`).

Update this roadmap as work is completed. Do not mark a task complete until it has been implemented and verified.
