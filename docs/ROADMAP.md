# Hintly implementation roadmap

**Current phase:** 1, database and authentication. The dedicated Supabase project and initial database migration are in place. Application integration remains in progress.

**Build gate:** GitHub Actions CI (`.github/workflows/ci.yml`, Ubuntu, Node.js 22) runs lint, typecheck, unit tests, format check and the production build. Local 32-bit ARM Termux environments cannot run `next build` (ADR-008, `docs/DEVELOPMENT.md`), so a green CI run is required before merging.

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
- [x] Design, review, commit and apply the initial versioned database migration.
- [x] Create recipient profiles with unique public handles and auth-user provisioning.
- [x] Add private messages, ownership policies, and column-scoped recipient updates.
- [x] Add a public-profile lookup function that exposes only approved public fields.
- [x] Add a server-only anonymous-message database function; it is not executable by anon or authenticated roles.
- [ ] Configure local, preview and production environment variables securely.
- [ ] Rename the public Supabase environment variable to the current publishable-key convention.
- [ ] Implement Supabase SSR clients and session refresh for Next.js 16 (`proxy.ts`).
- [ ] Implement email/password signup and sign-in.
- [ ] Configure Google OAuth and redirect allowlists.
- [ ] Confirm Cache Components (ADR-011) fits authenticated, uncached inbox pages.
- [ ] Add automated RLS tests for cross-account denial.

## Phase 2: Public message submission

- [ ] Build the public recipient link and message form.
- [ ] Implement a server route with Zod validation and bounded request handling.
- [ ] Call the server-only database submission function from the server route.
- [ ] Add shared rate limiting and abuse thresholds before public traffic.
- [ ] Enforce paused-inbox behaviour through the database write path.
- [ ] Test that anonymous users cannot read messages or private profile data.

## Phase 3: Recipient inbox

- [ ] Build the authenticated dashboard and inbox.
- [ ] Implement message detail, read state, deletion, and pause/resume controls.
- [ ] Enforce recipient ownership in server logic and RLS.
- [ ] Add loading, empty, error, and success states.
- [ ] Implement and verify account deletion.

## Phase 4: Abuse reporting and privacy

- [ ] Implement report submission and authorised handling.
- [ ] Define data retention and deletion semantics.
- [ ] Write accurate privacy and acceptable-use copy.
- [ ] Review abuse response and escalation procedures.

## Phase 5: Quality and launch readiness

- [ ] Add unit, integration, and end-to-end tests.
- [ ] Test authentication, OAuth redirects, RLS, public submission, and abuse controls.
- [ ] Review accessibility, keyboard navigation, and reduced motion.
- [ ] Review performance, cache boundaries, and privacy-conscious logging.
- [ ] Introduce a nonce-based enforced CSP and a CSP reporting endpoint, or record why not.
- [ ] Configure Vercel preview and production deployments.
- [ ] Complete a security review before public launch.

Update this roadmap as work is completed. Do not mark a task complete until it has been implemented and verified.
