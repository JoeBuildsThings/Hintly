# Link Previews Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Per-user and root link preview images in Hintly's own font and mark.

**Architecture:** A small `src/lib/og` kit (font loader, mark, shared frame) used by two `opengraph-image.tsx` routes. The per-user route reuses `getPublicProfile` and `monogram`.

**Tech Stack:** Next.js 16 `ImageResponse` (next/og), Node runtime, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-20-link-previews-design.md`

## Global Constraints

- Image size 1200x630, `image/png`.
- Exact copy: "Send @{username} an anonymous message"; root keeps "Let people tell you what they really think." and "One link. Anonymous messages. A private inbox."
- Colours from the light theme: paper `#f7f6f2`, ink `#1b1915`, muted `#5e584e`, mark `#f1b241`, on-mark `#1d1406`.
- Fonts read with `readFile(join(process.cwd(), "src/assets/fonts/..."))`; OFL licence file committed beside them.
- No new dependency.

## Review Focus

- Unknown, invalid (`%`, uppercase, 40 characters) and paused usernames: 200 PNG, never a 500.
- Display names with emoji or very long text: no overflow off the canvas.
- The page's `og:image` and `twitter:image` meta point at the per-user image.
- The font files are included in the Vercel function bundle (file tracing).
- The profile lookup error path (database down) falls back to the generic card.

---

### Task 1: OG kit and root preview

**Files:** Create `src/assets/fonts/BricolageGrotesque-Bold.ttf`, `-Medium.ttf`, `OFL.txt`, `src/lib/og/kit.tsx`; Modify `src/app/opengraph-image.tsx`; Test `tests/e2e/previews.spec.ts`

**Interfaces:** Produces `OG_SIZE = { width: 1200, height: 630 }`, `loadOgFonts(): Promise<ImageResponseOptions["fonts"]>`, `HintlyMark({ height }: { height: number })`, `OgFrame({ children })`, `genericPreview(): Promise<ImageResponse>`.

- [ ] E2E: `GET /opengraph-image` (read the URL from the home page's `og:image` meta) returns 200, `image/png`, and PNG IHDR width 1200, height 630.
- [ ] Run, see it fail on the size check only if needed; implement the kit and the redesigned root image; run, pass; commit "Root link preview in Hintly's font and mark".

### Task 2: Per-user preview

**Files:** Create `src/app/u/[username]/opengraph-image.tsx`; Test `tests/e2e/previews.spec.ts`

**Interfaces:** Consumes Task 1 kit, `getPublicProfile`, `usernameSchema`, `monogram`.

- [ ] E2E: a new user's `/u/name` page has `og:image` and `twitter:image` whose path starts with `/u/name/opengraph-image`; fetching it gives a 1200x630 PNG that differs in bytes from the root image; `/u/nobody_here_123/opengraph-image` and `/u/%25bad/opengraph-image` give 200 PNG.
- [ ] Run, see it fail; implement with `revalidate = 86400`, generic fallback on invalid name, missing profile or lookup error; run, pass.
- [ ] Full checks and a visual look at the PNGs; commit "Per-user link preview images".
