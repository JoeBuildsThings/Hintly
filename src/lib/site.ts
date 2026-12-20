/**
 * The public origin, for absolute URLs in metadata, the sitemap and robots.
 * Read directly (not through getClientEnv) so a build without configuration,
 * such as a docs-only CI run, still succeeds; validated pages fail loudly
 * elsewhere if the variable is missing.
 */
export function siteUrl(): URL {
  return new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
}

export const SITE_NAME = "Hintly";
export const SITE_TITLE = "Hintly: anonymous messages from one link you share";
export const SITE_DESCRIPTION =
  "Get one link for your bio. Friends send you anonymous messages without an account, and you read them in a private inbox. Free, no sender names stored.";
