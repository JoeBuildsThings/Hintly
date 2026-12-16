# Hintly engineering instructions

These instructions apply to every AI agent and human contributor working in this repository.

## Before changing code

1. Read this file, `README.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/DECISIONS.md`, and the current `docs/ROADMAP.md`.
2. Inspect the existing implementation before proposing or creating files. Do not assume the repository is still empty or that a previous plan remains current.
3. Identify the smallest coherent change and its acceptance criteria before implementation.
4. Check current official documentation when framework APIs, security behaviour, or package versions may have changed.

## Engineering standards

- Use TypeScript with strict type checking. Avoid `any`; justify exceptional use.
- Prefer Next.js App Router and server-first rendering. Add Client Components only when browser interactivity requires them.
- Keep a modular monolith. Organise code by feature and responsibility; do not introduce microservices without a demonstrated need.
- Keep business rules out of presentation components. Validate untrusted input at server boundaries with Zod or an equivalent shared schema.
- Treat all browser input, headers, cookies, URL parameters, and client state as untrusted.
- Enforce access control on the server and in PostgreSQL Row Level Security. UI visibility is not authorisation.
- Never expose Supabase secret/service-role keys or other server secrets to browser code, commits, logs, or error responses.
- Do not log message bodies, authentication tokens, passwords, or unnecessary sender metadata.
- Use accessible semantic HTML, keyboard-operable controls, visible focus states, and reduced-motion support.
- Avoid fake data in production interfaces. Label seed/demo data clearly.
- Keep dependencies lean. Explain why a new dependency is needed before adding it.
- Do not silently change product scope, privacy promises, data retention, or architecture decisions.

## Workflow

- GitHub `main` is the shared source of truth. Do substantial work on a focused branch and merge only after checks pass.
- Before editing, inspect `git status` and sync with the remote. Never overwrite another contributor's uncommitted work.
- Do not force-push or rewrite shared history.
- Make small, descriptive commits. Do not commit `.env.local`, credentials, build output, or personal data.
- Run relevant lint, typecheck, unit, and build checks before declaring work complete. Add or update tests with behaviour changes.
- Report exactly what changed, what commands were run, their results, and any unresolved risks. Never claim a check passed if it was not run.
- Update the roadmap and relevant documentation when a task changes project status or an architectural decision.

## Collaboration between agents

- Treat repository documentation and code as the persistent handoff, not chat history.
- Read the latest repository state before acting. Another agent may have made changes since the last session.
- Do not duplicate or revert another agent's work without inspecting it.
- If instructions conflict, preserve security and user privacy first, then follow the latest documented architecture decision. Record material changes in `docs/DECISIONS.md`.

## Definition of done

A task is complete only when its acceptance criteria are met, relevant tests/checks have actually run, security implications have been considered, documentation is current, and the final handoff states any remaining limitations.
