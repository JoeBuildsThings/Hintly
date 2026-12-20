# Small UI Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 44px header buttons, a footer on signed-in pages, All and Unread inbox tabs, a clear Messages heading, and plain zeros in the composer counter.

**Architecture:** The filter is a URL parameter (`?show=unread`) parsed on the server by a small schema module and passed into the existing keyset query. Paging links carry both `before` and `show`. Layout fixes stay in the shared shell components.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind v4, Supabase JS, Zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-20-small-ui-fixes-design.md`

## Global Constraints

- No migration, no new dependency, no change to auth, RLS or rate limits.
- UI copy: short labels, no dashes of any kind, no slash separators, sentence case.
- Commits use Joseph's identity only; no Claude or Anthropic lines.
- Every check (format, lint, typecheck, unit, build, integration, e2e) runs before handoff.

## Review Focus

- `?show=UNREAD`, `?show=` or `?show=x&show=y`: treated as All, never an error page.
- Unread tab with an older-page cursor: paging stays inside Unread and does not leak read rows.
- Unread tab with nothing unread: an empty state that says so and links back to All, not "Nothing here yet".
- Opening a message from the Unread tab marks it read; returning shows it gone from Unread.
- Footer on `/inbox/[id]` and `/settings` must not duplicate on public pages that already render it.

---

### Task 1: Inbox filter in the query layer

**Files:**

- Create: `src/features/messages/inbox-filter.ts`
- Modify: `src/features/messages/inbox-page.ts` (`fetchInboxPage`), `src/features/messages/queries.ts` (`listInboxMessages`)
- Test: `tests/unit/inbox-filter.test.ts`, `tests/integration/inbox-pagination.test.ts`

**Interfaces:**

- Produces: `type InboxFilter = "all" | "unread"`; `parseInboxFilter(value: unknown): InboxFilter`; `fetchInboxPage(client, recipientId, cursor?: InboxCursor | null, filter: InboxFilter = "all"): Promise<InboxPage>`; `listInboxMessages(recipientId, cursor?, filter?: InboxFilter)`.

- [ ] **Step 1: Unit tests** `parseInboxFilter`: `"unread"` gives `"unread"`; `"all"`, `undefined`, `""`, `"UNREAD"`, `["unread","x"]`, `42` give `"all"`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/inbox-filter.test.ts`: FAIL, module missing.
- [ ] **Step 3: Implement** with a Zod `z.enum(["all","unread"]).catch("all")`.
- [ ] **Step 4: Integration test** in `inbox-pagination.test.ts`: mark every third tied message read (direct `db` update), read all pages with `filter "unread"`; assert every returned id has `read_at is null`, count equals the unread count, no duplicates, and the other user's row never appears.
- [ ] **Step 5: Implement** `filter === "unread"` adds `.is("read_at", null)` before ordering. Keep the existing cursor clause unchanged.
- [ ] **Step 6: Run** `npx vitest run tests/unit` and the integration suite against local Supabase: PASS.
- [ ] **Step 7: Commit** "Add unread filter to inbox query".

### Task 2: Inbox page tabs and heading

**Files:**

- Modify: `src/app/inbox/(list)/page.tsx`
- Test: `tests/e2e/journey.spec.ts`

**Interfaces:**

- Consumes: `parseInboxFilter`, `listInboxMessages(recipientId, cursor, filter)`.

- [ ] **Step 1: E2E test** in the journey: after the sent message arrives, the inbox shows a tab list with links "All" and "Unread"; "Unread" has `aria-current="page"` at `/inbox?show=unread` and lists the message; after opening and returning, `/inbox?show=unread` shows the text "No unread messages".
- [ ] **Step 2: Run** `npx playwright test tests/e2e/journey.spec.ts --trace off`: FAIL.
- [ ] **Step 3: Implement**:
  - A `<nav aria-label="Filter messages">` with two links, `/inbox` and `/inbox?show=unread`, current one marked with `aria-current="page"` and the amber underline style used by the header nav.
  - An `h2` "Messages" (using `SectionHeading`) above the tabs, below the share section, with `mt-10` separation.
  - The list's `aria-label` stays "Messages".
  - "Older messages" and "Newest messages" links keep `show=unread` when set.
  - Empty states: All keeps today's copy; Unread shows "No unread messages" and a link "Show all".
- [ ] **Step 4: Run** the e2e file: PASS.
- [ ] **Step 5: Commit** "Add All and Unread tabs to the inbox".

### Task 3: Shell fixes and counter

**Files:**

- Modify: `src/components/ui.tsx:34`, `src/app/inbox/(list)/page.tsx`, `src/app/inbox/[id]/page.tsx`, `src/app/settings/page.tsx`, `src/features/messages/components/compose-form.tsx`
- Test: `tests/e2e/journey.spec.ts`

- [ ] **Step 1: E2E assertion**: on `/inbox` and `/settings` a link named "How anonymity works" points to `/privacy`.
- [ ] **Step 2: Run**: FAIL.
- [ ] **Step 3: Implement**: render `<SiteFooter />` after `</PageShell>` on the three signed-in pages; `compactButton` becomes `min-h-11`; the counter `span` adds `font-display` (Bricolage). Atkinson Hyperlegible draws a slashed zero by design, so only the counter changes font; body text keeps it.
- [ ] **Step 4: Run** the full check set: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npx vitest run`, `npm run build`, integration suite, `npx playwright test --trace off`. All PASS.
- [ ] **Step 5: Screenshots** at 360 and 1440 of `/inbox` (All and Unread), `/settings`, `/u/[username]`, light and dark; check the header button height is 44px.
- [ ] **Step 6: Commit** "Footer on signed-in pages, 44px header buttons, plain counter zeros".
