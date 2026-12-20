import { STORY_LINE_HEIGHT, STORY_TEXT_HEIGHT, fitStory } from "./fit";

const WIDTH = 1080;
const HEIGHT = 1920;
const LEFT = 100;
const COLORS = { graphite: "#121110", ink: "#f3efe6", muted: "#a8a196", mark: "#f1b241" };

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
 * Draws a received message as a 1080x1920 story image, entirely in the
 * browser: the text never leaves the device, and the browser's own fonts draw
 * any emoji or script Bricolage lacks.
 */
export async function drawStory(body: string, link: string): Promise<Blob> {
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

  context.fillStyle = COLORS.graphite;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = COLORS.mark;
  context.fillRect(0, 0, 16, HEIGHT);

  context.textBaseline = "alphabetic";
  context.fillStyle = COLORS.muted;
  context.font = medium(40);
  context.fillText("Anonymous message", LEFT, 240);

  const { size, lines } = fitStory(body, (fontSize) => {
    context.font = bold(fontSize);
    return (text) => context.measureText(text).width;
  });
  const lineHeight = size * STORY_LINE_HEIGHT;
  const blockTop = 340 + (STORY_TEXT_HEIGHT - lines.length * lineHeight) / 2;
  context.fillStyle = COLORS.ink;
  context.font = bold(size);
  lines.forEach((line, index) => {
    context.fillText(line, LEFT, blockTop + (index + 1) * lineHeight - size * 0.22);
  });

  const markHeight = 72;
  // 178 x 244 is the mark's viewBox.
  const markWidth = Math.round((178 / 244) * markHeight);
  if (mark) context.drawImage(mark, LEFT, 1660, markWidth, markHeight);
  const linkLeft = mark ? LEFT + markWidth + 28 : LEFT;
  const linkSize = fitLine(context, link, medium, 40, 24, WIDTH - linkLeft - 80);
  context.fillStyle = COLORS.ink;
  context.font = medium(linkSize);
  context.fillText(link, linkLeft, 1660 + markHeight / 2 + linkSize * 0.35);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not create the image"))),
      "image/png",
    );
  });
}
