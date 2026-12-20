import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

type OgFont = { name: string; data: ArrayBuffer; weight: 500 | 700; style: "normal" };

const FONT_DIR = join(process.cwd(), "src/assets/fonts");

async function read(file: string): Promise<ArrayBuffer> {
  const bytes = await readFile(join(FONT_DIR, file));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/**
 * Bricolage Grotesque for link preview images. The image renderer cannot use
 * the web font the site loads, so the TTF files live in the repository (SIL
 * OFL 1.1, see src/assets/fonts/OFL.txt) and are read from disk: previews
 * never wait on a third party.
 */
export async function loadOgFonts(): Promise<OgFont[]> {
  const [bold, medium] = await Promise.all([
    read("BricolageGrotesque-Bold.ttf"),
    read("BricolageGrotesque-Medium.ttf"),
  ]);
  return [
    { name: "Bricolage Grotesque", data: bold, weight: 700, style: "normal" },
    { name: "Bricolage Grotesque", data: medium, weight: 500, style: "normal" },
  ];
}
