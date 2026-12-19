# Hintly development guide

## Requirements

- Node.js 22.12 or newer (CI uses Node.js 22). The `engines` field in `package.json` records this.
- npm (the committed `package-lock.json` is authoritative; install with `npm ci`).

## First run

Hintly needs a Supabase stack. Locally, the Supabase CLI runs one in Docker (Postgres, Auth, the Data API and Mailpit for emails). The CLI is run through `npx` rather than installed as a dependency, so `npm ci` keeps working on platforms without a Supabase CLI binary.

```bash
npm ci
```

```bash
npx supabase@3.7.0 start
```

`supabase start` applies every migration in `supabase/migrations/` and prints the local URLs and keys. These are fixed, well-known development keys for the local stack only. Create `.env.local` (ignored by Git) from `.env.example`, using the printed `API_URL`, `PUBLISHABLE_KEY` and `SECRET_KEY`, `NEXT_PUBLIC_APP_URL=http://localhost:3000`, and a random `HINTLY_RATE_LIMIT_SECRET` (`openssl rand -hex 32`). Then:

```bash
npm run dev
```

Confirmation and password-reset emails are delivered to Mailpit at http://127.0.0.1:54324, not to real inboxes.

Useful commands:

```bash
npx supabase@3.7.0 db reset
```

re-creates the local database from the migrations (and clears rate-limit counters), and

```bash
npm run db:types
```

regenerates `src/lib/supabase/database.types.ts` after a schema change. CI fails if the committed types do not match the migrations.

## Scripts

| Script                     | Purpose                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `npm run dev`              | Development server.                                                                  |
| `npm run lint`             | ESLint with `eslint-config-next` (Core Web Vitals and TypeScript).                   |
| `npm run typecheck`        | Generates Next.js route types (`next typegen`), then `tsc --noEmit`.                 |
| `npm test`                 | Vitest unit tests in `tests/unit/`. No database needed.                              |
| `npm run test:integration` | RLS and database tests in `tests/integration/` against a running Supabase stack.     |
| `npm run test:e2e`         | Playwright journey tests in `tests/e2e/`. Needs the stack, `.env.local` and a build. |
| `npm run format`           | Rewrites files with Prettier.                                                        |
| `npm run format:check`     | Fails if any file is not Prettier formatted.                                         |
| `npm run build`            | Production build.                                                                    |
| `npm run db:types`         | Regenerates database types from the local stack.                                     |

`test:integration` reads `SUPABASE_TEST_URL`, `SUPABASE_TEST_PUBLISHABLE_KEY`, `SUPABASE_TEST_SECRET_KEY` and `SUPABASE_TEST_DB_URL` (the local stack's `API_URL`, `PUBLISHABLE_KEY`, `SECRET_KEY` and `DB_URL`). The direct database connection is used to inspect permissions, hold transactions open for race tests and age rate-limit counters; it refuses any host other than localhost. Never point these at a hosted project: the tests create and delete users.

For `test:e2e`, run `npm run build` first with `.env.local` in place. Each run uses its own client address so local rate limits do not carry over; if you hit "Too many attempts" while testing by hand, run `npx supabase@3.7.0 db reset`.

## Brand assets

The logo lives once, in `src/components/brand/logo-geometry.json`. Use the `Logo` component in pages (`<Logo />` for the lockup, `<Logo variant="symbol" />` for the mark); never copy the SVG into a component. After changing the geometry, regenerate the favicon, app icons and standalone SVGs:

```bash
node scripts/brand/generate-assets.mjs
```

The script uses `sharp`, which Next.js installs. It writes to `src/app/` (favicon, icon, Apple touch icon), `public/icons/` and `public/brand/`. See ADR-027.

## Environment variables

`.env.example` lists every planned variable with blank values. Validation lives in:

- `src/lib/env/client.ts`: browser-safe `NEXT_PUBLIC_` values, read through `getClientEnv()`.
- `src/lib/env/server.ts`: secrets and server configuration, read through `getServerEnv()`. It imports `server-only`, so importing it from a Client Component fails the build.

Validation is lazy: it runs the first time a getter is called, not at import or build time. A build therefore needs no secrets (but a real deployment must have the `NEXT_PUBLIC_` values present at build time, because Next.js inlines them), while any code path that actually uses a value fails with an error naming each missing or malformed variable (never its value). Empty values count as unset.

Two checks run in `next.config.ts` whenever the build or dev server starts:

- A `NEXT_PUBLIC_` variable whose name contains `SERVICE_ROLE`, `SECRET`, `PRIVATE`, `PASSWORD` or `TOKEN` stops the build, because Next.js would inline it into browser JavaScript.
- `HINTLY_ENABLE_HSTS` must be `true`, `false` or unset.

Security headers are computed when `next build` runs and are stored in the build output. Set `HINTLY_ENABLE_HSTS` and `NEXT_PUBLIC_SUPABASE_URL` in the build environment (for Vercel, the project's environment variables), not only at runtime.

## Build environment and the Termux limitation

Local development on Android through Termux on a 32-bit ARM device cannot run `next build`:

- Tailwind CSS v4 compiles CSS with Lightning CSS, a native module. Lightning CSS publishes prebuilt binaries for `android-arm64` but not for 32-bit Android ARM (checked against the `lightningcss` 1.33.0 package's published optional dependencies).
- The SWC WebAssembly fallback does not help: it replaces the Next.js compiler, not Lightning CSS.
- Lint, typecheck and unit tests do not load Lightning CSS and work on the device. This was reproduced in the cloud environment by removing the Lightning CSS binaries: `lint`, `typecheck` and `test` passed and `build` failed.

Do not add shims, postinstall patches or replacement native modules to work around this. They are fragile and would make the device build differ from the real one. Instead:

1. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run format:check` locally. Docker, and so the local Supabase stack, is not available in Termux either: integration and end-to-end tests run in CI.
2. Push to a branch. GitHub Actions (Ubuntu, Node.js 22) runs every check including `npm run build`. **CI is the build gate**: do not merge a branch whose CI run is not green.
3. Use Vercel preview deployments, once configured (Phase 5 roadmap item), to exercise the app in a browser.

## Continuous integration

`.github/workflows/ci.yml` runs on pull requests, pushes to `main` and manual dispatch, as two jobs:

1. **Lint, typecheck, test, format, build:** `npm ci`, lint, typecheck, unit tests, format check and a production build with no environment variables (proving the build needs no secrets).
2. **RLS integration and end-to-end tests:** starts a throwaway local Supabase stack with the CLI, checks the committed database types match the migrations, runs the RLS integration tests, builds with the local stack's settings and runs the Playwright tests.

Both jobs have read-only repository permissions and no secrets: the second job uses only the local stack's fixed development keys. Actions are pinned to commit SHAs and the checkout token is not persisted.

Branch protection on `main` (require both CI checks, disallow force pushes) is configured in GitHub settings, not in this repository. Confirm it is enabled.

## Security headers

See `docs/SECURITY.md` section 8 for what the current headers do and do not enforce.
