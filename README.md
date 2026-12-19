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
- PostgreSQL-backed rate limiting (ADR-012); Upstash Redis remains an option if load requires it
- Vitest and Playwright for automated testing

## Current implementation status

The MVP core journey is implemented on the review branch and tested end to end against a local Supabase stack:

- Recipients sign up with email and password (with email confirmation), choose a permanent username and get a share link `/u/<username>`.
- Anyone with the link can send an anonymous message without an account.
- Recipients read messages in a private inbox, mark them read by opening them, delete them, and pause or resume incoming messages.
- Access control is enforced by PostgreSQL Row Level Security and least-privilege grants, with database rate limiting on submissions and authentication.

Not done yet: deployment, abuse reporting, account deletion, Google sign-in. See `docs/ROADMAP.md`, `docs/DATABASE.md` and `docs/DEPLOYMENT.md`.

## Project documentation

- [Engineering instructions](AGENTS.md)
- [Development guide](docs/DEVELOPMENT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database schema and access model](docs/DATABASE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Security requirements](docs/SECURITY.md)
- [Architecture decisions](docs/DECISIONS.md)
- [Roadmap](docs/ROADMAP.md)

## Development

See `docs/ROADMAP.md` for the implementation sequence and `docs/DEVELOPMENT.md` for setup, scripts and the CI build gate. Keep secrets out of Git. Use `.env.example` for variable names and documentation only, never real credentials.
