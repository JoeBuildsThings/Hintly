# Story Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A screenshot-friendly message card and a one-tap 9:16 story export.

**Architecture:** A pure text-fitting module (unit tested with a fake measurer), a client drawing module on Canvas, and a small client `ShareStory` button. The page passes the message body and the owner's link.

**Tech Stack:** React 19 client component, Canvas 2D, Web Share API, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-20-story-card-design.md`

## Global Constraints

- Image 1080x1920 PNG; colours graphite `#121110`, ink `#f3efe6`, muted `#a8a196`, mark `#f1b241`.
- Copy exactly: button "Share to story", note "This posts their words publicly.", label "Anonymous message", file `hintly-message.png`.
- Font: the page's Bricolage family read from `--font-bricolage`, awaited with `document.fonts.load`.
- Mark from `/brand/hintly-symbol.svg` (same origin, CSP safe).
- No new dependency; nothing sent to any server.

## Review Focus

- A 2000-character message with no spaces: fits or ends with an ellipsis, never runs off the canvas.
- Emoji and non-Latin text: drawn by the browser's own fonts.
- Share cancelled by the user (AbortError): no error shown.
- Browsers without file sharing: download works.
- The link footer wraps on 360px screens without overflow.

---

### Task 1: Text fitting

**Files:** Create `src/features/messages/story/fit.ts`; Test `tests/unit/story-fit.test.ts`

**Interfaces:** Produces `wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[]` and `fitStory(text: string, measureAt: (size: number) => (s: string) => number): { size: number; lines: string[] }` with sizes from 96 down to 44 in steps of 4, at most `Math.floor(1100 / (size * 1.18))` lines, ellipsis on the last line when it still does not fit.

- [ ] Tests (fake measurer: width = characters x size x 0.5): short text gets 96 and one line; explicit newlines are kept; a word wider than the line is broken by character; 2000 "a" characters gives size 44 and a last line ending with "…"; no line is wider than 880.
- [ ] Run, fail; implement; run, pass; commit "Fit story text to the card".

### Task 2: Story export and the screenshot footer

**Files:** Create `src/features/messages/story/draw.ts`, `src/features/messages/components/share-story.tsx`; Modify `src/app/inbox/[id]/page.tsx`; Test `tests/e2e/journey.spec.ts`

**Interfaces:** Consumes `fitStory`, `wrapText`. Produces `drawStory(body: string, link: string): Promise<Blob>` and `<ShareStory body={string} link={string} />`.

- [ ] E2E (journey, on the message page): the article contains the owner's link text `/u/{username}`; clicking "Share to story" in desktop Chromium triggers a download named `hintly-message.png` whose PNG header reads 1080x1920; the note "This posts their words publicly." is visible.
- [ ] Run, fail; implement; run, pass. Full checks; view the PNG for a short message, an emoji message and a 2000-character message; screenshot the page at 360 and 1440, light and dark.
- [ ] Commit "Story export and a screenshot-friendly message card".
