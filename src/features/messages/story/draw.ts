import geometry from "@/components/brand/logo-geometry.json";

import { INK_BAR, inkPath } from "../note/ink";
import { seedFrom, tornEdge } from "../note/torn";
import { grainTile } from "./grain";
import {
  type Box,
  FOOTER_MARK,
  type Face,
  INK_SCALE,
  STORY,
  type StoryLayout,
  type StoryTheme,
  type Tilted,
  layoutStory,
} from "./layout";

/*
 * Draws a received message as a story, entirely in the browser: the text and
 * the owner's reply never leave the device, and the browser's own fonts draw
 * any emoji or script Bricolage lacks. The preview and the saved image run
 * the same code at different scales, so what is shown is what is shared.
 */

type Context = CanvasRenderingContext2D;
type Paper = { face: string; torn: string; text: string; lightGrain?: boolean };

const IVORY_PAPER: Paper = { face: "#f3eada", torn: "#cdbfa5", text: "#1a1510" };
const AMBER_PAPER: Paper = { face: "#f1b241", torn: "#fbdc9c", text: "#1a1510" };
const COAL_PAPER: Paper = {
  face: "#1c1814",
  torn: "#5a4a2c",
  text: "#f5f5f7",
  lightGrain: true,
};
const OBSIDIAN = "#0c0c0e";
const IVORY = "#f5f5f7";
const AMBER = "#f1b241";
const INK = "#1a1510";

type Palette = {
  stage: string;
  note: Paper;
  ink: string;
  slip: Paper;
  /** The reply where it has no paper of its own. */
  reply: string;
  footer: { text: string; bar: string };
};

const DARK_STAGE = {
  stage: OBSIDIAN,
  note: IVORY_PAPER,
  ink: INK,
  slip: AMBER_PAPER,
  reply: IVORY,
  footer: { text: IVORY, bar: AMBER },
};
const PALETTES: Record<StoryTheme, Palette> = {
  midnight: DARK_STAGE,
  morning: DARK_STAGE,
  amber: {
    stage: AMBER,
    note: COAL_PAPER,
    ink: AMBER,
    slip: IVORY_PAPER,
    reply: INK,
    footer: { text: INK, bar: INK },
  },
};

/** The family next/font registered for the page, with its fallbacks. */
function family(variable: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return value ? `${value}, ${fallback}` : fallback;
}

function font(face: Face, size: number): string {
  if (face === "mono") return `600 ${size}px ${family("--font-jetbrains", "monospace")}`;
  const weight = face === "black" ? 800 : 700;
  return `${weight} ${size}px ${family("--font-bricolage", "sans-serif")}`;
}

function setFont(context: Context, face: Face, size: number): void {
  context.font = font(face, size);
  // Set as tightly as the note on the page, where the browser can.
  if ("letterSpacing" in context) {
    context.letterSpacing = `${(face === "mono" ? -0.04 : -0.022) * size}px`;
  }
}

/** Loads the faces a story uses. Never fails: a canvas falls back by itself. */
export async function loadStoryFonts(): Promise<void> {
  const faces: Face[] = ["bold", "black", "mono"];
  // next/font's local() fallback rejects where that system font is missing.
  await Promise.allSettled(faces.map((face) => document.fonts.load(font(face, 40))));
}

/** Grain on the current path, or on the whole stage. */
function grain(context: Context, light: boolean, fill: () => void): void {
  const tile = grainTile(light);
  const pattern = tile ? context.createPattern(tile, "repeat") : null;
  if (!pattern) return;
  context.save();
  context.globalAlpha = light ? 0.16 : 0.26;
  context.fillStyle = pattern;
  fill();
  context.restore();
}

function traceSheet(context: Context, box: Box, seed: number): void {
  const { x, y, width, height } = box;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + width, y);
  for (const [across, up] of tornEdge(seed, 30)) {
    context.lineTo(x + across * width, y + height - up);
  }
  context.closePath();
}

/** A sheet of paper with a torn bottom edge, tilted about its centre. */
function drawSheet(
  context: Context,
  box: Tilted,
  paper: Paper,
  seed: number,
  scale: number,
  content: () => void,
): void {
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  context.save();
  context.translate(centre.x, centre.y);
  context.rotate((box.tilt * Math.PI) / 180);
  context.translate(-centre.x, -centre.y);

  context.save();
  // Shadows ignore the canvas transform, so they are scaled here.
  context.shadowColor = "rgb(0 0 0 / 0.38)";
  context.shadowBlur = 60 * scale;
  context.shadowOffsetY = 26 * scale;
  context.fillStyle = paper.torn;
  traceSheet(
    context,
    { x: box.x - 2, y: box.y, width: box.width + 4, height: box.height + 9 },
    seed + 1,
  );
  context.fill();
  context.restore();

  traceSheet(context, box, seed);
  context.fillStyle = paper.face;
  context.fill();
  grain(context, paper.lightGrain ?? false, () => context.fill());
  content();
  context.restore();
}

function drawLines(
  context: Context,
  text: NonNullable<StoryLayout["reply"]>,
  face: Face,
  color: string,
): void {
  setFont(context, face, text.size);
  context.fillStyle = color;
  text.lines.forEach((line, index) => {
    context.fillText(line, text.x, text.y + text.leading * index + text.size * 0.86);
  });
}

function drawInk(
  context: Context,
  { x, y }: { x: number; y: number },
  color: string,
  seed: number,
): void {
  context.save();
  context.translate(x, y);
  context.scale(INK_SCALE, INK_SCALE);
  context.strokeStyle = color;
  context.lineWidth = INK_BAR.stroke;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.stroke(new Path2D(inkPath(seed)));
  context.restore();
}

/** The H mark, with the gap around its bar cut out, as the logo has it. */
function markImage({ text, bar }: Palette["footer"], width: number): HTMLCanvasElement {
  const { symbol } = geometry;
  const scale = width / symbol.width;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(symbol.height * scale);
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const barPath = new Path2D(symbol.bar);
  context.scale(scale, scale);
  context.fillStyle = text;
  for (const pill of symbol.pills) {
    context.beginPath();
    context.roundRect(pill.x, pill.y, pill.width, pill.height, pill.radius);
    context.fill();
  }
  context.globalCompositeOperation = "destination-out";
  context.lineWidth = symbol.knockout * 2;
  context.lineJoin = "round";
  context.stroke(barPath);
  context.globalCompositeOperation = "source-over";
  context.fillStyle = bar;
  context.fill(barPath);
  return canvas;
}

function drawFooter(
  context: Context,
  { x, y, size }: StoryLayout["footer"],
  link: string,
  colors: Palette["footer"],
): void {
  const { symbol } = geometry;
  const { width, gap } = FOOTER_MARK;
  const height = (symbol.height / symbol.width) * width;
  // Drawn larger than it is shown, so it stays sharp.
  context.drawImage(markImage(colors, width * 3), x, y - size * 0.35 - height / 2, width, height);
  setFont(context, "mono", size);
  context.fillStyle = colors.text;
  context.fillText(link, x + width + gap, y);
}

export type Story = {
  /** The message id: it decides how the paper is torn and inked. */
  id: string;
  body: string;
  reply: string | null;
  link: string;
  theme: StoryTheme;
};

/** Paints the story on a canvas at a share of its full 1080 x 1920 size. */
export function paintStory(canvas: HTMLCanvasElement, scale: number, story: Story): void {
  canvas.width = Math.round(STORY.width * scale);
  canvas.height = Math.round(STORY.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  context.scale(scale, scale);
  context.textBaseline = "alphabetic";

  const palette = PALETTES[story.theme];
  const seed = seedFrom(story.id);
  const layout = layoutStory(story.theme, story, (face, size) => {
    return (text) => {
      setFont(context, face, size);
      return context.measureText(text).width;
    };
  });

  context.fillStyle = palette.stage;
  context.fillRect(0, 0, STORY.width, STORY.height);
  grain(context, story.theme !== "amber", () => context.fillRect(0, 0, STORY.width, STORY.height));

  drawSheet(context, layout.note, palette.note, seed, scale, () => {
    drawLines(context, layout.message, layout.message.face, palette.note.text);
    drawInk(context, layout.ink, palette.ink, seed);
  });
  const { reply } = layout;
  if (reply && layout.slip) {
    drawSheet(context, layout.slip, palette.slip, seed + 9, scale, () =>
      drawLines(context, reply, "bold", palette.slip.text),
    );
  } else if (reply) {
    drawLines(context, reply, "bold", palette.reply);
  }
  drawFooter(context, layout.footer, story.link, palette.footer);
}

/** The story as a full-size PNG. */
export async function exportStory(story: Story): Promise<Blob> {
  await loadStoryFonts();
  const canvas = document.createElement("canvas");
  paintStory(canvas, 1, story);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not create the image"))),
      "image/png",
    );
  });
}
