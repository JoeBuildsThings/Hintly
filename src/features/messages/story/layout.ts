import { INK_BAR } from "../note/ink";
import { type Fitted, type Measure, fitText, sizesFrom } from "./fit";

/*
 * Where everything goes on a 1080 x 1920 story. Pure: it is given a way to
 * measure text, so every theme can be tested without a canvas.
 */

export const STORY = {
  width: 1080,
  height: 1920,
  /** Social apps draw over a story above and below this band. */
  safeTop: 270,
  safeBottom: 1570,
} as const;

export const STORY_THEMES = ["midnight", "morning", "amber"] as const;
export type StoryTheme = (typeof STORY_THEMES)[number];

export type Face = "bold" | "black" | "mono";
export type MeasureFace = (face: Face, size: number) => Measure;

export type Box = { x: number; y: number; width: number; height: number };
export type Tilted = Box & {
  /** Degrees, around the centre. */
  tilt: number;
};
type Placed = Fitted & { x: number; y: number };

export type StoryLayout = {
  /** The paper the message is on. */
  note: Tilted;
  message: Placed & { face: Face };
  /** Top left of the inked-out sender. */
  ink: { x: number; y: number };
  /** The paper the reply is on. Morning sets it straight on the page. */
  slip: Tilted | null;
  reply: Placed | null;
  /** The mark and the owner's link, centred. y is the text's baseline. */
  footer: { x: number; y: number; size: number };
};

export const INK_SCALE = 1.75;
const INK_HEIGHT = INK_BAR.height * INK_SCALE;

export const FOOTER_MARK = { width: 34, gap: 20 } as const;
const FOOTER_SIZE = 38;
const FOOTER_WIDTH = 900;

function placeFooter(link: string, y: number, measure: MeasureFace): StoryLayout["footer"] {
  const mark = FOOTER_MARK.width + FOOTER_MARK.gap;
  // A 24 letter username on a long address still has to fit on one line.
  const natural = measure("mono", FOOTER_SIZE)(link);
  const size = Math.floor(FOOTER_SIZE * Math.min(1, (FOOTER_WIDTH - mark) / natural));
  const width = measure("mono", size)(link) + mark;
  return { x: (STORY.width - width) / 2, y, size };
}

type StoryText = { body: string; reply: string | null; link: string };

const MESSAGE_SIZES = sizesFrom(130);
const REPLY_SIZES = sizesFrom(70);

/** A note with the reply on a slip over its corner, centred in the safe band. */
function stack(
  { body, reply, link }: StoryText,
  measure: MeasureFace,
  note: { width: number; x: number; tilt: number },
  slip: { maxText: number; tilt: number },
): StoryLayout {
  const padX = 74;
  const padTop = 88;
  const footerRoom = 128;
  const overlap = 46;
  const slipPad = { x: 58, top: 50, bottom: 74 };
  const signRoom = 56 + INK_HEIGHT + (reply ? 100 : 92);
  const innerWidth = note.width - padX * 2;

  const replyFit = reply
    ? fitText(reply, (size) => measure("bold", size), {
        sizes: REPLY_SIZES,
        maxWidth: slip.maxText,
        maxHeight: 360,
      })
    : null;
  const slipHeight = replyFit ? replyFit.height + slipPad.top + slipPad.bottom : 0;
  const below = slipHeight ? slipHeight - overlap : 0;

  const band = STORY.safeBottom - STORY.safeTop;
  const messageFit = fitText(body, (size) => measure("bold", size), {
    sizes: MESSAGE_SIZES,
    maxWidth: innerWidth,
    maxHeight: band - footerRoom - below - padTop - signRoom,
  });
  const height = Math.max(padTop + messageFit.height + signRoom, 600);
  const y = STORY.safeTop + Math.max(0, (band - height - below - footerRoom) / 2);

  let slipBox: Tilted | null = null;
  if (replyFit) {
    const widest = Math.max(...replyFit.lines.map(measure("bold", replyFit.size)));
    const width = Math.max(widest, 220) + slipPad.x * 2;
    slipBox = {
      x: STORY.width - 64 - width,
      y: y + height - overlap,
      width,
      height: slipHeight,
      tilt: slip.tilt,
    };
  }

  return {
    note: { x: note.x, y, width: note.width, height, tilt: note.tilt },
    message: { ...messageFit, face: "bold", x: note.x + padX, y: y + padTop },
    ink: { x: note.x + padX - 4, y: y + height - signRoom + 56 },
    slip: slipBox,
    reply:
      replyFit && slipBox
        ? { ...replyFit, x: slipBox.x + slipPad.x, y: slipBox.y + slipPad.top }
        : null,
    footer: placeFooter(link, y + height + below + 104, measure),
  };
}

/** A warm page torn across the screen, with the reply in the dark below it. */
function tornPage({ body, reply, link }: StoryText, measure: MeasureFace): StoryLayout {
  const x = 90;
  const maxWidth = 900;
  const footerY = 1530;
  const replyFit = reply
    ? fitText(reply, (size) => measure("bold", size), {
        sizes: sizesFrom(90),
        maxWidth,
        maxHeight: 400,
      })
    : null;
  const tear = replyFit ? footerY - 206 - replyFit.height : footerY - 170;
  const top = STORY.safeTop + 10;
  const inkY = tear - 86 - INK_HEIGHT;
  const messageFit = fitText(body, (size) => measure("black", size), {
    sizes: sizesFrom(174),
    maxWidth,
    maxHeight: inkY - 50 - top,
  });
  return {
    note: { x: 0, y: -20, width: STORY.width, height: tear + 20, tilt: 0 },
    message: { ...messageFit, face: "black", x, y: top },
    ink: { x: x - 4, y: inkY },
    slip: null,
    reply: replyFit ? { ...replyFit, x, y: tear + 84 } : null,
    footer: placeFooter(link, footerY, measure),
  };
}

export function layoutStory(theme: StoryTheme, text: StoryText, measure: MeasureFace): StoryLayout {
  if (theme === "morning") return tornPage(text, measure);
  if (theme === "midnight") {
    const note = { width: 900, x: 90, tilt: -1.2 };
    return stack(text, measure, note, { maxText: 640, tilt: 1.8 });
  }
  const note = text.reply ? { width: 880, x: 76, tilt: -2.2 } : { width: 880, x: 100, tilt: 1.2 };
  return stack(text, measure, note, { maxText: 680, tilt: 2 });
}
