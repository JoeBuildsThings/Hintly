import { describe, expect, it } from "vitest";

import { ANSWER_MAX_LENGTH } from "@/features/messages/story/answer";
import {
  type Box,
  type Face,
  INK_SCALE,
  STORY,
  STORY_THEMES,
  layoutStory,
} from "@/features/messages/story/layout";
import { INK_BAR } from "@/features/messages/note/ink";

const measure = (face: Face, size: number) => (text: string) =>
  Array.from(text).length * size * (face === "mono" ? 0.57 : 0.52);

const link = "hintlyanonymous.vercel.app/u/joe";
const bodies = {
  short: "Hi",
  usual: "You were on mute for the first four minutes and nobody told you.",
  longest: "word ".repeat(400).trim(),
  oneWord: "a".repeat(2000),
  manyLines: "a\n".repeat(60).trim(),
};
const replies = {
  none: null,
  short: "Thanks",
  longest: "reply ".repeat(ANSWER_MAX_LENGTH / 6).trim(),
};

function inside(inner: Box, outer: Box) {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 0.5);
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height + 0.5);
}

describe.each(STORY_THEMES)("the %s story", (theme) => {
  for (const [bodyName, body] of Object.entries(bodies)) {
    for (const [replyName, reply] of Object.entries(replies)) {
      it(`keeps every word on its paper and in view: ${bodyName}, reply ${replyName}`, () => {
        const layout = layoutStory(theme, { body, reply, link }, measure);
        const { note, message, ink, slip, footer } = layout;
        const words = (block: NonNullable<typeof layout.reply>, face: Face): Box => ({
          x: block.x,
          y: block.y,
          width: Math.max(...block.lines.map(measure(face, block.size))),
          height: block.height,
        });

        inside(words(message, message.face), note);
        // The message, then the inked-out sender, then the end of the paper.
        expect(message.y + message.height).toBeLessThanOrEqual(ink.y);
        expect(ink.y + INK_BAR.height * INK_SCALE).toBeLessThan(note.y + note.height);
        // Nothing the owner wants read is under the social app's own controls.
        expect(message.y).toBeGreaterThanOrEqual(STORY.safeTop);
        expect(footer.y).toBeLessThanOrEqual(STORY.safeBottom);

        expect(layout.reply === null).toBe(reply === null);
        if (layout.reply) {
          const box = words(layout.reply, "bold");
          if (slip) inside(box, slip);
          // The reply never covers the message or the inked-out sender.
          expect((slip ?? box).y).toBeGreaterThan(ink.y + INK_BAR.height * INK_SCALE);
          expect(box.y + box.height).toBeLessThan(footer.y - footer.size);
        }
      });
    }
  }

  it("shrinks the longest possible link to fit on one line", () => {
    const longLink = `a-rather-long-preview-host-name.vercel.app/u/${"m".repeat(24)}`;
    const { footer } = layoutStory(theme, { body: "Hi", reply: null, link: longLink }, measure);
    expect(footer.x).toBeGreaterThanOrEqual(60);
    expect(footer.x + 54 + measure("mono", footer.size)(longLink)).toBeLessThanOrEqual(1020);
  });
});
