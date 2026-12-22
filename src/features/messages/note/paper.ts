/** The papers a note can be on. Colours live in globals.css and story/draw.ts. */
export const PAPERS = ["amber", "black", "white"] as const;
export type Paper = (typeof PAPERS)[number];
