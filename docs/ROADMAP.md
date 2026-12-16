# Hintly implementation roadmap

**Current phase:** 0, repository and engineering foundation.

## Phase 0: Foundation

- [x] Create GitHub repository.
- [x] Establish product brief and engineering instructions.
- [x] Document architecture, security baseline, and decisions.
- [ ] Scaffold Next.js App Router with strict TypeScript and linting.
- [ ] Add formatting, environment validation, and CI checks.
- [ ] Confirm the approved Stitch screens and design tokens are the implementation reference.

## Phase 1: Database and authentication

- [ ] Create Supabase project and configure local/preview/production environments.
- [ ] Design and review schema and migrations.
- [ ] Implement profiles and unique public handles.
- [ ] Configure email/password and Google OAuth.
- [ ] Implement SSR clients and session refresh for the installed Next.js version.
- [ ] Add RLS policies and tests for cross-account denial.

## Phase 2: Public message submission

- [ ] Build public recipient link and message form.
- [ ] Implement server-side validation and bounded request handling.
- [ ] Implement a narrowly scoped database write path.
- [ ] Add shared rate limiting and abuse thresholds.
- [ ] Enforce paused-inbox behaviour on the server.
- [ ] Test that anonymous users cannot read messages or private profile data.

## Phase 3: Recipient inbox

- [ ] Build authenticated dashboard and inbox.
- [ ] Implement message detail, deletion, and pause/resume controls.
- [ ] Enforce recipient ownership in server logic and RLS.
- [ ] Add loading, empty, error, and success states.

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
- [ ] Configure Vercel preview and production deployments.
- [ ] Complete a security review before public launch.

Update this roadmap as work is completed. Do not mark a task complete until it has been implemented and verified.
