/**
 * Characters in the bundled Bricolage "latin" subset (Fontsource). Text
 * outside it would make next/og fetch glyphs or emoji from Google Fonts or a
 * CDN at render time, so previews only show text that is fully covered.
 */
const COVERED =
  /^[\u0020-\u007e\u00a0-\u00ff\u0131\u0152\u0153\u02bb\u02bc\u02c6\u02da\u02dc\u2000-\u206f\u20ac\u2122\u2212]*$/u;

/** The display name if the bundled font can draw all of it, otherwise null. */
export function previewDisplayName(displayName: string | null): string | null {
  const name = displayName?.trim();
  return name && COVERED.test(name) ? name : null;
}

/** Card width less padding (1200 - 16 edge - 72 - 80). */
const TEXT_WIDTH = 1032;
/** Widest Bricolage Bold glyph used in usernames ("w"), as a share of 1em. */
const WIDEST_GLYPH = 0.9;

/**
 * Headline size so "@username", one unbreakable word, always fits the card,
 * even when every character is the widest one.
 */
export function headlineSize(username: string): number {
  const fit = Math.floor(TEXT_WIDTH / ((username.length + 1) * WIDEST_GLYPH));
  return Math.min(84, fit);
}
