/**
 * Cleaning for free text that other people read (messages, display names).
 *
 * - Unicode NFC, so visually identical text is stored identically.
 * - Control characters are removed, keeping line breaks and tabs where
 *   allowed. They are invisible and can corrupt rendering or logs.
 * - Bidirectional embedding, override and isolate controls (U+202A to U+202E,
 *   U+2066 to U+2069) are removed. They can make text read differently from
 *   how it is stored ("Trojan Source" style spoofing). Plain right-to-left
 *   writing does not need them: the browser orders Arabic or Hebrew itself.
 *
 * Emoji joiners and variation selectors are kept, so emoji stay intact.
 */

const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/g;
// C0 controls except tab (09) and line feed (0A), DEL, and C1 controls.
const CONTROLS_KEEP_LINES = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
const CONTROLS_ALL = /[\u0000-\u001F\u007F-\u009F]/g;
/** Whitespace and characters that draw nothing (zero-width space, fillers). */
const INVISIBLE = /[\s\p{Default_Ignorable_Code_Point}]/gu;

export function cleanText(value: string, { multiline }: { multiline: boolean }): string {
  return value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(BIDI_CONTROLS, "")
    .replace(multiline ? CONTROLS_KEEP_LINES : CONTROLS_ALL, multiline ? "" : " ");
}

/** True when the text contains at least one character that is visible. */
export function hasVisibleText(value: string): boolean {
  return value.replace(INVISIBLE, "").length > 0;
}
