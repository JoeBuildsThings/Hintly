import type { Paper } from "../note/paper";
import { INK_BAR, inkPath } from "../note/ink";
import { TEAR_DEPTH, seedFrom, tornEdge } from "../note/torn";
import {
  ANSWER_HEIGHT,
  ANSWER_LINE_HEIGHT,
  SLIP_PAD_X,
  SLIP_PAD_Y,
  STORY_TEXT_HEIGHT_WITH_ANSWER,
  answerText,
  fitAnswer,
  placeStory,
} from "./answer";
import {
  NOTE_LAYOUT,
  STORY_TEXT_HEIGHT,
  STORY_UNIT,
  fitStory,
  noteHeight,
  storyLineHeight,
} from "./fit";
import { grainTile } from "./grain";

const WIDTH = 1080;
const HEIGHT = 1920;
const STAGE = "#1b1916";
const SHADOW = "rgba(0, 0, 0, 0.4)";

/** The note is 900 wide here and about 340 on a phone. */
const NOTE = { x: 90, width: 900, padX: 7 * STORY_UNIT, corner: 13 };
const PX = 900 / 342;

/** The papers of the message page (see .note in globals.css). */
const PAPERS: Record<Paper, { face: string; text: string; torn: string; ink: string }> = {
  amber: { face: "#f1b241", text: "#1d1406", torn: "#fbdc9c", ink: "#17120a" },
  black: { face: "#2b2823", text: "#f7f6f2", torn: "#6a6357", ink: "#f1b241" },
  white: { face: "#ffffff", text: "#1b1915", torn: "#dcd6c9", ink: "#1b1915" },
};
const GRAIN_ALPHA: Record<Paper, number> = { amber: 0.11, black: 0.07, white: 0.05 };
/**
 * The story is shown at about a third of its size, so each
 * speck is drawn larger to match the grain on screen.
 */
const GRAIN_SCALE = 2;
const SLIP_TILT = (-1.6 * Math.PI) / 180;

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

/** The mark in one colour, as the note draws it. */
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

/** A sheet with square-cut sides and a torn bottom edge. */
function tornSheet(
  context: CanvasRenderingContext2D,
  y: number,
  height: number,
  seed: number,
): void {
  const { x, width, corner } = NOTE;
  context.beginPath();
  context.moveTo(x + corner, y);
  context.lineTo(x + width - corner, y);
  context.quadraticCurveTo(x + width, y, x + width, y + corner);
  for (const [across, up] of tornEdge(seed, TEAR_DEPTH * PX)) {
    context.lineTo(x + across * width, y + height - up);
  }
  context.lineTo(x, y + corner);
  context.quadraticCurveTo(x, y, x + corner, y);
  context.closePath();
}

/** Fills the current path with paper: its colour, then its grain. */
function fillPaper(context: CanvasRenderingContext2D, paper: Paper): void {
  context.fillStyle = PAPERS[paper].face;
  context.fill();
  const tile = grainTile(paper === "black");
  const pattern = tile ? context.createPattern(tile, "repeat") : null;
  if (!pattern) return;
  pattern.setTransform?.(new DOMMatrix().scale(GRAIN_SCALE));
  context.save();
  context.globalAlpha = GRAIN_ALPHA[paper];
  context.fillStyle = pattern;
  context.fill();
  context.restore();
}

/** Draws lines from `top`, each centred in its line box as a browser does. */
function drawLines(
  context: CanvasRenderingContext2D,
  lines: string[],
  { x, top, size, leading }: { x: number; top: number; size: number; leading: number },
): void {
  lines.forEach((line, index) => {
    context.fillText(line, x, top + (index + 0.5) * leading + size * 0.34);
  });
}

/**
 * Draws a received message as a 1080x1920 story image, entirely in the
 * browser: the text never leaves the device, and the browser's own fonts draw
 * any emoji or script Bricolage lacks. The image is the note from the message
 * page, with the same tear, ink and paper, so the post matches what the owner
 * saw. An answer, if the owner wrote one, is the slip over its corner.
 */
export async function drawStory({
  id,
  body,
  link,
  username,
  paper,
  answer: rawAnswer,
}: {
  id: string;
  body: string;
  link: string;
  username: string;
  paper: Paper;
  answer: string;
}): Promise<Blob> {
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
  context.fillStyle = STAGE;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  // Set as tightly as on the page, where the browser can, so lines break alike.
  const setBold = (fontSize: number) => {
    context.font = bold(fontSize);
    if ("letterSpacing" in context) context.letterSpacing = `${-0.022 * fontSize}px`;
  };
  const setMedium = (fontSize: number) => {
    context.font = medium(fontSize);
    if ("letterSpacing" in context) context.letterSpacing = "0px";
  };
  const measureAt = (fontSize: number) => {
    setBold(fontSize);
    return (text: string) => context.measureText(text).width;
  };
  const maxHeight = answer ? STORY_TEXT_HEIGHT_WITH_ANSWER : STORY_TEXT_HEIGHT;
  const { size, lines } = fitStory(body, measureAt, { maxHeight });
  const leading = size * storyLineHeight(size);
  const textHeight = Math.min(lines.length * leading, maxHeight);
  const slip = answer ? fitAnswer(answer, measureAt) : null;
  const slipLeading = slip ? slip.size * ANSWER_LINE_HEIGHT : 0;
  const slipHeight = slip
    ? Math.min(slip.lines.length * slipLeading, ANSWER_HEIGHT) + SLIP_PAD_Y * 2
    : 0;
  const height = noteHeight(textHeight);
  const { noteTop, slipTop } = placeStory(height, slipHeight);

  // The sheet: its shadow, the torn fibres, then the face.
  const colors = PAPERS[paper];
  const seed = seedFrom(id);
  context.fillStyle = SHADOW;
  tornSheet(context, noteTop + 5 * PX, height + 4 * PX, seed + 1);
  context.fill();
  context.fillStyle = colors.torn;
  tornSheet(context, noteTop, height + 4 * PX, seed + 1);
  context.fill();
  tornSheet(context, noteTop, height, seed);
  fillPaper(context, paper);

  // From, inked out, and To.
  const left = NOTE.x + NOTE.padX;
  const right = NOTE.x + NOTE.width - NOTE.padX;
  const labelSize = 42;
  const nameLeft = left + labelSize * 3.3;
  const fromMiddle = noteTop + NOTE_LAYOUT.padTop + NOTE_LAYOUT.row / 2;
  const toMiddle = fromMiddle + NOTE_LAYOUT.row + NOTE_LAYOUT.rowGap;
  context.fillStyle = colors.text;
  context.save();
  context.globalAlpha = 0.74;
  setMedium(labelSize);
  context.fillText("From", left, fromMiddle + labelSize * 0.34);
  context.fillText("To", left, toMiddle + labelSize * 0.34);
  context.restore();
  const handle = `@${username}`;
  const handleSize = fitLine(context, handle, bold, labelSize, 28, right - nameLeft);
  context.fillText(handle, nameLeft, toMiddle + handleSize * 0.34);

  const inkScale = NOTE_LAYOUT.row / INK_BAR.height;
  context.save();
  context.translate(nameLeft - STORY_UNIT, fromMiddle - NOTE_LAYOUT.row / 2);
  context.scale(inkScale, inkScale);
  context.strokeStyle = colors.ink;
  context.lineWidth = INK_BAR.stroke;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.stroke(new Path2D(inkPath(seed)));
  context.restore();

  // The message.
  const textTop = toMiddle + NOTE_LAYOUT.row / 2 + NOTE_LAYOUT.textTop;
  context.fillStyle = colors.text;
  setBold(size);
  drawLines(context, lines, { x: left, top: textTop, size, leading });

  // The mark and the owner's link.
  const stampTop = noteTop + height - NOTE_LAYOUT.padBottom - NOTE_LAYOUT.mark;
  let linkLeft = left;
  if (mark) {
    const tinted = monoMark(mark, NOTE_LAYOUT.mark, colors.text);
    context.drawImage(tinted, left, stampTop);
    linkLeft = left + tinted.width + 23;
  }
  setMedium(36);
  const linkSize = fitLine(context, link, medium, 36, 22, right - linkLeft);
  context.fillText(link, linkLeft, stampTop + NOTE_LAYOUT.mark / 2 + linkSize * 0.34);

  // The owner's answer: a slip laid over the note's bottom corner.
  if (slip && slipTop !== null) {
    setBold(slip.size);
    const widest = Math.max(...slip.lines.map((line) => context.measureText(line).width));
    const slipWidth = Math.max(58 * STORY_UNIT, Math.ceil(widest) + SLIP_PAD_X * 2);
    const slipLeft = NOTE.x + NOTE.width + 13 - slipWidth;
    context.save();
    context.translate(slipLeft + slipWidth / 2, slipTop + slipHeight / 2);
    context.rotate(SLIP_TILT);
    context.translate(-slipWidth / 2, -slipHeight / 2);
    context.fillStyle = SHADOW;
    context.fillRect(0, 5 * PX, slipWidth, slipHeight);
    context.beginPath();
    context.rect(0, 0, slipWidth, slipHeight);
    // On white paper the slip is amber, as on the page.
    const slipPaper = paper === "white" ? "amber" : "white";
    fillPaper(context, slipPaper);
    context.fillStyle = PAPERS[slipPaper].text;
    drawLines(context, slip.lines, {
      x: SLIP_PAD_X,
      top: SLIP_PAD_Y,
      size: slip.size,
      leading: slipLeading,
    });
    context.restore();
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not create the image"))),
      "image/png",
    );
  });
}
