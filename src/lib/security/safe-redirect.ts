const FALLBACK_PATH = "/inbox";
const PLACEHOLDER_ORIGIN = "https://hintly.invalid";

/**
 * Returns a same-origin path for a post-authentication redirect, or the
 * fallback. Rejects absolute URLs, protocol-relative URLs (`//evil.example`),
 * backslash tricks and anything that would leave this origin.
 */
export function safeNextPath(value: unknown, fallback: string = FALLBACK_PATH): string {
  if (typeof value !== "string" || value === "" || value.length > 512) {
    return fallback;
  }
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  // Control characters can be stripped by browsers, turning "/\t/evil" into "//evil".
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    return fallback;
  }

  let url: URL;
  try {
    url = new URL(value, PLACEHOLDER_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== PLACEHOLDER_ORIGIN) {
    return fallback;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
