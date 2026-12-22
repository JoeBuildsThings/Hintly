# Hintly

[![CI](https://github.com/JoeBuildsThings/Hintly/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/JoeBuildsThings/Hintly/actions/workflows/ci.yml)

Hintly lets people send you anonymous messages through one link you share. You need an account to receive messages. Nobody needs one to send them.

**Live site:** [hintlyanonymous.vercel.app](https://hintlyanonymous.vercel.app)

## How it works

1. Sign up, confirm your email and choose a username.
2. Share your link, `/u/<username>`.
3. Read messages in a private inbox. You can delete them, pause new ones, or turn one into a story image with your answer on it.

## What it protects

- **Private inboxes.** PostgreSQL Row Level Security lets recipients read only their own messages. The app does not rely on hidden buttons for this.
- **Senders.** No sender identity is stored with a message, and the recipient sees only the text and roughly when it arrived.
- **Accounts.** Sign in, sign up and password reset are rate limited, and guessing a password cannot lock the owner out.
- **Spam.** Sending limits are enforced in the database. They count keyed hashes, never raw IP addresses.
- **Leaving.** Deleting an account removes its messages at once and retires the username for good.

Hintly is anonymous to the recipient, not untraceable. Hosting providers may keep standard request logs. The [privacy page](https://hintlyanonymous.vercel.app/privacy) explains this in plain language.

## Stack

| Part           | Used for                                                        |
| -------------- | --------------------------------------------------------------- |
| Next.js, React | App Router pages and Server Actions, in strict TypeScript       |
| Supabase       | Accounts, PostgreSQL, Row Level Security and database functions |
| Zod            | Checking input on the server                                    |
| Tailwind CSS   | Styling                                                         |
| Vitest         | Unit tests, plus database and access tests                      |
| Playwright     | Full journeys in a real browser                                 |
| GitHub Actions | Every check above, on each pull request                         |
| Vercel         | Hosting                                                         |

## Known gaps

- Recipients cannot report abuse from inside the app yet.
- The Content Security Policy only reports problems. It does not block them yet.
- Google sign in is not built.

The [roadmap](docs/ROADMAP.md) tracks these.

## Run it locally

You need Node.js 22.12 or newer, and Docker for the local Supabase stack.

```bash
npm ci
npx supabase@3.7.0 start
```

Copy `.env.example` to `.env.local` and fill it in with the values that Supabase prints. Then start the app:

```bash
npm run dev
```

Run the unit tests with `npm test`. The [development guide](docs/DEVELOPMENT.md) covers the database and browser tests.

## Product rules

- Receiving messages requires an account. Sending one never does.
- Pages never reveal who sent a message.
- Never promise absolute anonymity.
- Hintly is for people aged 18 and over, and is not tied to any school, employer or other institution.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Architecture decisions](docs/DECISIONS.md)
- [Security requirements](docs/SECURITY.md)
- [Database schema and access model](docs/DATABASE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Engineering instructions](AGENTS.md)
