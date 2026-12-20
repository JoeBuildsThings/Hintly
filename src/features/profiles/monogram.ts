let segmenter: Intl.Segmenter | null | undefined;

/** Created on first use: older browsers (Firefox before 125) have no Segmenter. */
function graphemes(): Intl.Segmenter | null {
  if (segmenter === undefined) {
    segmenter =
      typeof Intl.Segmenter === "function"
        ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
        : null;
  }
  return segmenter;
}

function firstCharacter(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const first = graphemes()?.segment(trimmed)[Symbol.iterator]().next().value?.segment;
  // Without a segmenter, take the first code point (keeps surrogate pairs whole).
  const character = first ?? Array.from(trimmed)[0] ?? "";
  const upper = character.toLocaleUpperCase();
  // Some letters uppercase to two (ß becomes SS); keep the original then.
  return Array.from(upper).length === Array.from(character).length ? upper : character;
}

/**
 * The single character shown in a profile's round monogram: the first whole
 * character of the display name, or of the username when there is none.
 */
export function monogram(displayName: string | null, username: string): string {
  return firstCharacter(displayName ?? "") || firstCharacter(username);
}
