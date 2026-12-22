import { DEFAULT_PROMPT } from "@/features/profiles/prompt";

import {
  ANSWER_HEIGHT,
  ANSWER_LINE_HEIGHT,
  STORY_TEXT_HEIGHT_WITH_ANSWER,
  answerText,
  fitAnswer,
  placeStory,
} from "./answer";
import { STORY_LINE_HEIGHT, STORY_TEXT_HEIGHT, fitStory } from "./fit";
import { grainTile } from "./grain";

const WIDTH = 1080;
const HEIGHT = 1920;

/** The card, as on screen: a white strip over an amber body, on graphite. */
const CARD = { x: 90, width: 900, radius: 56 };
const STRIP = 200;
const BODY_PAD_X = 70;
const BODY_PAD_TOP = 80;
const STAMP_GAP = 70;
const STAMP_RULE_GAP = 34;
const MARK_HEIGHT = 56;
const BODY_PAD_BOTTOM = 60;

const COLORS = {
  stage: "#1b1916",
  strip: "#ffffff",
  ink: "#1b1915",
  muted: "#5e584e",
  paper: "#f7f6f2",
  mark: "#f1b241",
  onMark: "#1d1406",
  lip: "rgba(0, 0, 0, 0.4)",
};

/** Grain strength, as on screen: faint on the white strip, fuller on amber. */
const GRAIN_ALPHA = { strip: 0.06, body: 0.15 };
const GRAIN_SCALE = 2.5;

/** The Bricolage family next/font registered for the page, with its fallbacks. */
function bricolage(): string {
  const family = getComputedStyle(document.documentElement)
    .getPropertyValue("--font-bricolage")
    .trim();
  return family || "sans-serif";
}

/** The H mark, or null if it cannot load: the story is still worth sharing. */
async function loadMark(): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.src = "/brand/hintly-symbol.svg";
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

/** The mark in one colour, as the page draws it on amber. */
function monoMark(image: HTMLImageElement, height: number, color: string): HTMLCanvasElement {
  // 178 x 244 is the mark's viewBox.
  const width = Math.round((178 / 244) * height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) {
    context.drawImage(image, 0, 0, width, height);
    context.globalCompositeOperation = "source-in";
    context.fillStyle = color;
    context.fillRect(0, 0, width, height);
  }
  return canvas;
}

/** Largest size from `start` down to `min` at which `text` fits `maxWidth`. */
function fitLine(
  context: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  start: number,
  min: number,
  maxWidth: number,
): number {
  let size = start;
  context.font = font(size);
  while (size > min && context.measureText(text).width > maxWidth) {
    size -= 2;
    context.font = font(size);
  }
  return size;
}

/**
 * Path for a rectangle with each corner rounded by its own radius (top left,
 * top right, bottom right, bottom left). Drawn with arcTo rather than
 * roundRect, which older Safari and Firefox lack.
 */
function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  [topLeft, topRight, bottomRight, bottomLeft]: [number, number, number, number],
) {
  context.beginPath();
  context.moveTo(x + topLeft, y);
  context.arcTo(x + width, y, x + width, y + height, topRight);
  context.arcTo(x + width, y + height, x, y + height, bottomRight);
  context.arcTo(x, y + height, x, y, bottomLeft);
  context.arcTo(x, y, x + width, y, topLeft);
  context.closePath();
}

/**
 * Draws a received message as a 1080x1920 story image, entirely in the
 * browser: the text never leaves the device, and the browser's own fonts draw
 * any emoji or script Bricolage lacks. The image is the card from the
 * message page, so the post matches what the owner saw. An answer, if the
 * owner typed one, is drawn large on the graphite below the card.
 */
export async function drawStory(
  body: string,
  link: string,
  owner: { username: string; initial: string },
  rawAnswer = "",
): Promise<Blob> {
  const answer = answerText(rawAnswer);
  const family = bricolage();
  const bold = (size: number) => `700 ${size}px ${family}`;
  const medium = (size: number) => `500 ${size}px ${family}`;
  // Best effort: the family list includes next/font's local() fallback, which
  // rejects where that system font is missing. Canvas falls back either way.
  await Promise.allSettled([document.fonts.load(bold(80)), document.fonts.load(medium(40))]);
  const mark = await loadMark();

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  context.textBaseline = "alphabetic";

  context.fillStyle = COLORS.stage;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const measureAt = (fontSize: number) => {
    context.font = bold(fontSize);
    return (text: string) => context.measureText(text).width;
  };
  const maxTextHeight = answer ? STORY_TEXT_HEIGHT_WITH_ANSWER : STORY_TEXT_HEIGHT;
  const { size, lines } = fitStory(body, measureAt, { maxHeight: maxTextHeight });
  const lineHeight = size * STORY_LINE_HEIGHT;
  const textHeight = Math.min(lines.length * lineHeight, maxTextHeight);
  const answerFit = answer ? fitAnswer(answer, measureAt) : null;
  const answerHeight = answerFit
    ? Math.min(answerFit.lines.length * answerFit.size * ANSWER_LINE_HEIGHT, ANSWER_HEIGHT)
    : 0;
  const bodyHeight =
    BODY_PAD_TOP + textHeight + STAMP_GAP + STAMP_RULE_GAP + MARK_HEIGHT + BODY_PAD_BOTTOM;
  const cardHeight = STRIP + bodyHeight;
  const { cardTop: top, answerTop } = placeStory(cardHeight, answerHeight);
  const right = CARD.x + CARD.width;

  // The lip under the card, then the strip and the body.
  context.fillStyle = COLORS.lip;
  roundedRect(context, CARD.x, top + 12, CARD.width, cardHeight, [
    CARD.radius,
    CARD.radius,
    CARD.radius,
    CARD.radius,
  ]);
  context.fill();
  context.fillStyle = COLORS.strip;
  roundedRect(context, CARD.x, top, CARD.width, STRIP, [CARD.radius, CARD.radius, 0, 0]);
  context.fill();
  context.fillStyle = COLORS.mark;
  roundedRect(context, CARD.x, top + STRIP, CARD.width, bodyHeight, [
    0,
    0,
    CARD.radius,
    CARD.radius,
  ]);
  context.fill();

  // Paper grain over both parts of the card, under the text.
  const tile = grainTile();
  const pattern = tile ? context.createPattern(tile, "repeat") : null;
  if (pattern) {
    // The story is shown about three times smaller than it is drawn, so
    // each speck is drawn larger to match the size of the grain on screen.
    pattern.setTransform?.(new DOMMatrix().scale(GRAIN_SCALE));
    context.save();
    context.fillStyle = pattern;
    context.globalAlpha = GRAIN_ALPHA.strip;
    roundedRect(context, CARD.x, top, CARD.width, STRIP, [CARD.radius, CARD.radius, 0, 0]);
    context.fill();
    context.globalAlpha = GRAIN_ALPHA.body;
    roundedRect(context, CARD.x, top + STRIP, CARD.width, bodyHeight, [
      0,
      0,
      CARD.radius,
      CARD.radius,
    ]);
    context.fill();
    context.restore();
  }

  // Strip: monogram, @username and the prompt.
  const discRadius = 50;
  const discX = CARD.x + 60 + discRadius;
  const discY = top + STRIP / 2;
  context.fillStyle = COLORS.ink;
  context.beginPath();
  context.arc(discX, discY, discRadius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = COLORS.paper;
  context.font = bold(52);
  context.textAlign = "center";
  context.fillText(owner.initial, discX, discY + 19);
  context.textAlign = "left";

  const stripText = discX + discRadius + 32;
  const stripWidth = right - 60 - stripText;
  const handle = `@${owner.username}`;
  const handleSize = fitLine(context, handle, bold, 38, 24, stripWidth);
  context.fillStyle = COLORS.ink;
  context.fillText(handle, stripText, top + 86);
  const promptSize = fitLine(context, DEFAULT_PROMPT, bold, 46, 28, stripWidth);
  context.font = bold(promptSize);
  context.fillText(DEFAULT_PROMPT, stripText, top + 86 + Math.max(handleSize, 30) + 30);

  // Body: the message.
  const textLeft = CARD.x + BODY_PAD_X;
  const textTop = top + STRIP + BODY_PAD_TOP;
  context.fillStyle = COLORS.onMark;
  context.font = bold(size);
  lines.forEach((line, index) => {
    context.fillText(line, textLeft, textTop + (index + 1) * lineHeight - size * 0.22);
  });

  // Stamp: a rule, the mark and the owner's link.
  const ruleY = textTop + textHeight + STAMP_GAP;
  context.fillStyle = "rgba(29, 20, 6, 0.15)";
  context.fillRect(textLeft, ruleY, CARD.width - BODY_PAD_X * 2, 2);
  const stampY = ruleY + STAMP_RULE_GAP;
  let linkLeft = textLeft;
  if (mark) {
    const tinted = monoMark(mark, MARK_HEIGHT, COLORS.onMark);
    context.drawImage(tinted, textLeft, stampY);
    linkLeft = textLeft + tinted.width + 24;
  }
  const linkSize = fitLine(context, link, medium, 34, 22, right - BODY_PAD_X - linkLeft);
  context.fillStyle = COLORS.onMark;
  context.font = medium(linkSize);
  context.fillText(link, linkLeft, stampY + MARK_HEIGHT / 2 + linkSize * 0.35);

  // The owner's answer, on the graphite under the card, in the page's paper.
  if (answerFit && answerTop !== null) {
    const answerLineHeight = answerFit.size * ANSWER_LINE_HEIGHT;
    context.fillStyle = COLORS.paper;
    context.font = bold(answerFit.size);
    answerFit.lines.forEach((line, index) => {
      context.fillText(
        line,
        CARD.x + 20,
        answerTop + (index + 1) * answerLineHeight - answerFit.size * 0.22,
      );
    });
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not create the image"))),
      "image/png",
    );
  });
}
