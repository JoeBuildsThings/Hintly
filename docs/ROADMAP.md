# Hintly implementation roadmap

**Current phase:** MVP core journey implemented on the review branch (PR #1). Not yet deployed: the hardening migration must be applied to the hosted project and Vercel configured (`docs/DEPLOYMENT.md`).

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
- [ ] Apply `20261218233000` to the hosted project and re-run the post-application checks.
- [x] Rename the public Supabase environment variable to the publishable-key convention.
- [x] Implement Supabase SSR clients and session refresh for Next.js 16 (`proxy.ts`).
- [x] Implement email/password sign-up with email confirmation, sign-in, sign-out and password reset.
- [x] Decide on Cache Components: disabled for the MVP (ADR-015).
- [x] Add automated RLS tests for cross-account denial (26 tests, run in CI).
- [ ] Configure preview and production environment variables in Vercel.
- [ ] Configure Google OAuth and redirect allow lists.

## Phase 2: Public message submission

- [x] Build the public recipient link (`/u/[username]`) and message form.
- [x] Validate with Zod on the server and bound message size (2,000 characters).
- [x] Call the service-role-only database submission function from a Server Action.
- [x] Add shared rate limiting per client and per recipient.
- [x] Enforce paused-inbox behaviour in the database write path.
- [x] Test that anonymous users cannot read messages or private profile data.
- [ ] Add a scheduled clean-up of expired rate-limit counters (pg_cron or similar).
- [ ] Review abuse thresholds against real traffic; consider CAPTCHA only if abuse is observed.

## Phase 3: Recipient inbox

- [x] Build the authenticated inbox with share link, unread markers and pagination.
- [x] Implement message detail, read state, two-step deletion, and pause/resume controls.
- [x] Enforce recipient ownership in server logic and RLS.
- [x] Add empty, error, success and paused states.
- [ ] Implement and verify account deletion.
- [ ] Add loading states for slow connections.

## Phase 4: Abuse reporting and privacy

- [ ] Implement report submission and authorised handling.
- [ ] Define data retention and deletion semantics.
- [ ] Write accurate privacy and acceptable-use copy. (A plain-language `/privacy` page exists; it still needs legal review and an acceptable-use policy.)
- [ ] Review abuse response and escalation procedures.

## Phase 5: Quality and launch readiness

- [x] Add unit, integration, and end-to-end tests (58 unit, 26 integration, 2 end-to-end).
- [ ] Test authentication, OAuth redirects, RLS, public submission, and abuse controls.
- [ ] Review accessibility, keyboard navigation, and reduced motion.
- [ ] Review performance, cache boundaries, and privacy-conscious logging.
- [ ] Introduce a nonce-based enforced CSP and a CSP reporting endpoint, or record why not.
- [ ] Configure Vercel preview and production deployments.
- [ ] Complete a security review before public launch.

Update this roadmap as work is completed. Do not mark a task complete until it has been implemented and verified.
