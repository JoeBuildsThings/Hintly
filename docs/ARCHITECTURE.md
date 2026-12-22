# Hintly architecture

**Status:** Initial proposal. Validate implementation details against current official documentation as the application is scaffolded.

## 1. Product boundary

Hintly is a general-purpose anonymous messaging service. A recipient owns an account and a public handle/link. A sender can submit a message through that link without registering. A recipient can authenticate to read and manage messages. The recipient must not receive sender identity.

The product must not claim that messages are absolutely untraceable or that no technical metadata is processed. Explain privacy practices accurately in the eventual privacy notice.

## 2. System shape

Use a modular monolith deployed as one Next.js application. Do not create a separate Express service or microservices for the MVP.

```text
Browser
  |
  v
Next.js App Router
  |-- Public pages and anonymous submission endpoint
  |-- Authenticated recipient pages
  |-- Server-side feature services
  |-- Supabase SSR session integration
  |
  +---- Supabase Auth
  |
  +---- PostgreSQL (RLS enforced)
  |
  +---- (rate limits live in PostgreSQL, ADR-012)
  |
  +---- Vercel deployment and runtime
```

## 3. Technology choices

- **Next.js App Router + TypeScript:** routing, server rendering, route handlers, and application composition.
- **Tailwind CSS:** styling. Reuse the approved Hintly design system and generated Stitch references; do not copy institutional wording from the original workshop project.
- **Supabase Auth:** email/password and Google OAuth for recipients.
- **Supabase PostgreSQL:** profiles, messages, recipient preferences, and abuse reports.
- **`@supabase/ssr`:** cookie-based session integration for Next.js. Follow the current Supabase guide, including the `proxy.ts` convention for Next.js 16 and `middleware.ts` for earlier supported versions. Verify the installed framework version before implementing this integration.
- **Zod:** validation at server boundaries.
- **Rate limiting:** implemented in PostgreSQL for the MVP (ADR-012). Upstash Redis remains an option if counter writes become a measurable load.
- **Vitest:** focused unit and service tests.
- **Playwright:** end-to-end tests for critical user journeys.
- **Vercel:** hosting and preview deployments. Functions run in `dub1` (`vercel.json`), next to the database in `eu-west-1`; keep the two together.

Do not pin package versions in this proposal. Select mutually compatible stable versions when scaffolding and commit the lockfile.

## 4. Application organisation

Prefer feature-oriented modules within a clear Next.js route structure. A starting layout may be:

```text
src/
  app/
    (marketing)/
    (auth)/
    (dashboard)/
    u/[username]/
    api/
  components/
    ui/
    layout/
  features/
    authentication/
    messages/
    profiles/
    moderation/
    settings/
  lib/
    supabase/
    validation/
    security/
  types/
supabase/
  migrations/
tests/
  unit/
  e2e/
docs/
```

This is a guide, not a requirement to create empty folders. Add files when a real feature needs them. Keep route files thin and move business rules into feature services.

## 5. Core request flows

### Anonymous message submission

1. Sender opens a recipient's public link. No account is required.
2. The public page resolves only the public recipient information needed to display the form.
3. The sender submits a message to a dedicated server endpoint.
4. The server validates the recipient handle, message content, size, content type, and request shape.
5. The server applies abuse controls and rate limits before writing.
6. The write path stores the message for the intended recipient without exposing sender identity to recipient-facing queries.
7. The endpoint returns a minimal success or safe error response. It must not disclose whether private account data exists beyond what the public-link design intentionally reveals.

Implemented as `submit_anonymous_message`, a security-definer function executable only by the server's secret key (ADR-013). The original guidance follows. Prefer a narrowly scoped database function or a server-only privileged operation with strict validation and no general-purpose privilege exposure. Never ship a service-role key to the browser. Do not grant the anonymous database role broad table access.

### Recipient authentication and inbox

1. Recipient signs up or signs in using email/password or Google OAuth.
2. Supabase Auth manages identity and session lifecycle.
3. Next.js server code verifies the session using the current Supabase-recommended verification method. Do not trust decoded cookie contents alone.
4. Database queries run with the authenticated user's context and RLS protections.
5. Recipients can only read, delete, and manage messages belonging to their own account.
6. The inbox pages with a keyset cursor on `(created_at, id)`, newest first (`features/messages/inbox-page.ts`). Ordering by the timestamp alone would skip messages that share a timestamp at a page boundary; the id breaks ties so every message appears exactly once. The cursor travels as one validated `before` parameter (`features/messages/inbox-cursor.ts`); a malformed value shows the first page.

### Pause incoming messages

The recipient's public profile has a server-enforced setting controlling whether new messages are accepted. The public submission endpoint must check this setting at write time, not rely on a disabled form in the browser.

### Abuse reporting

A recipient can report a message. Store only the information needed to investigate and enforce policy. Restrict report access to authorised moderation workflows. A moderation console is not part of the initial MVP unless separately approved.

## 6. Data model direction

Initial logical entities:

- `profiles`: one recipient profile per authenticated user, public handle, display preferences, and whether incoming messages are enabled.
- `messages`: recipient ownership, message body, creation timestamp, and moderation/deletion state as needed.
- `reports`: message reference, report category, optional explanation, status, and timestamps.

Use Supabase Auth's user ID as the stable owner reference. Enforce unique handles and database constraints. Decide retention, deletion semantics, handle changes, and report retention before finalising migrations. Avoid collecting sender identity by default. Any technical anti-abuse metadata must be minimised, access-restricted, documented, and governed by a retention policy.

## 7. Security and privacy boundaries

See `docs/SECURITY.md`. Security is part of each feature's acceptance criteria, not a final polish phase.

## 8. Environments and deployment

- Local development uses `.env.local`, which must never be committed.
- `.env.example` documents variable names with blank or safe placeholder values only.
- Preview and production deployments use separately configured environment variables and Supabase environments where practical.
- Apply database changes through reviewed, ordered Supabase migrations committed to `supabase/migrations/`.
- Never make untracked manual production schema changes.
- Configure OAuth redirect URLs for local, preview, and production origins deliberately.

## 9. Observability and reliability

Use structured, privacy-conscious server logs. Record operational events and request correlation identifiers where useful, but do not log message contents, credentials, access tokens, or unnecessary sender metadata. Return safe errors to clients and retain detailed diagnostics only on the server.

## 10. Scaling principle

Start with the modular monolith and managed services. Measure actual bottlenecks before adding queues, workers, separate APIs, or additional infrastructure.
