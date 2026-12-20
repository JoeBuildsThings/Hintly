const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function firstGrapheme(value: string): string {
  const [first] = graphemes.segment(value.trim());
  return first ? first.segment.toLocaleUpperCase() : "";
}

/**
 * The single character shown in a profile's round monogram: the first whole
 * character of the display name, or of the username when there is none.
 */
export function monogram(displayName: string | null, username: string): string {
  return firstGrapheme(displayName ?? "") || firstGrapheme(username);
}
