# Hintly development guide

## Requirements

- Node.js 22.12 or newer (CI uses Node.js 22). The `engines` field in `package.json` records this.
- npm (the committed `package-lock.json` is authoritative; install with `npm ci`).

## First run

```bash
npm ci
cp .env.example .env.local   # then fill in real values locally; never commit .env.local
npm run dev
```

Phase 0 pages do not read any environment variables, so the app starts without `.env.local`.

## Scripts

| Script                 | Purpose                                                              |
| ---------------------- | -------------------------------------------------------------------- |
| `npm run dev`          | Development server.                                                  |
| `npm run lint`         | ESLint with `eslint-config-next` (Core Web Vitals and TypeScript).   |
| `npm run typecheck`    | Generates Next.js route types (`next typegen`), then `tsc --noEmit`. |
| `npm test`             | Vitest unit tests in `tests/unit/`.                                  |
| `npm run format`       | Rewrites files with Prettier.                                        |
| `npm run format:check` | Fails if any file is not Prettier formatted.                         |
| `npm run build`        | Production build.                                                    |

## Environment variables

`.env.example` lists every planned variable with blank values. Validation lives in:

- `src/lib/env/client.ts`: browser-safe `NEXT_PUBLIC_` values, read through `getClientEnv()`.
- `src/lib/env/server.ts`: secrets and server configuration, read through `getServerEnv()`. It imports `server-only`, so importing it from a Client Component fails the build.

Validation is lazy: it runs the first time a getter is called, not at import or build time. A build therefore needs no secrets, while any code path that actually uses a value fails with an error naming each missing or malformed variable (never its value). Empty values count as unset.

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

1. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run format:check` locally.
2. Push to a branch. GitHub Actions (Ubuntu, Node.js 22) runs every check including `npm run build`. **CI is the build gate**: do not merge a branch whose CI run is not green.
3. Use Vercel preview deployments, once configured (Phase 5 roadmap item), to exercise the app in a browser.

## Continuous integration

`.github/workflows/ci.yml` runs on pull requests, pushes to `main` and manual dispatch:

`npm ci` → lint → typecheck → test → format check → build.

It has read-only repository permissions, no secrets, pins third-party actions to commit SHAs and does not persist the checkout token. Do not add credentials or placeholder secrets to CI to make a check pass; if a future check needs configuration, make validation lazy or add an explicit test environment and document it here.

Branch protection on `main` (require the CI check, disallow force pushes) is configured in GitHub settings, not in this repository. Confirm it is enabled.

## Security headers

See `docs/SECURITY.md` section 8 for what the current headers do and do not enforce.
