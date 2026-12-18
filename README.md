# Hintly

Hintly is a general-purpose anonymous messaging platform. People who receive messages create an account and manage their inbox. Anyone with a recipient's public link can send a message without creating an account.

Hintly is not tied to a university, faculty, employer, or other institution.

## Product principles

- Receiving messages requires an authenticated recipient account.
- Sending a message through a public link does not require sender registration.
- Recipient-facing interfaces never reveal sender identity.
- Do not promise absolute anonymity. The service may process limited technical data for security, abuse prevention, and operation.
- Privacy, safety, accessibility, and clear consent are product requirements.

## Planned stack

- Next.js App Router and TypeScript
- Tailwind CSS
- Supabase Auth and PostgreSQL
- `@supabase/ssr` for cookie-based Next.js sessions
- Zod for server-side input validation
- Vercel for hosting
- Upstash Redis for production rate limiting, subject to implementation review
- Vitest and Playwright for automated testing

The repository contains the Phase 0 foundation: a Next.js scaffold, environment validation, security headers and CI. No product features, authentication or database schema exist yet.

## Project documentation

- [Engineering instructions](AGENTS.md)
- [Development guide](docs/DEVELOPMENT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Security requirements](docs/SECURITY.md)
- [Architecture decisions](docs/DECISIONS.md)
- [Roadmap](docs/ROADMAP.md)

## Development status

See `docs/ROADMAP.md` for the current implementation sequence and `docs/DEVELOPMENT.md` for setup, scripts and the CI build gate. Keep secrets out of Git. Use `.env.example` for variable names and documentation only, never real credentials.
