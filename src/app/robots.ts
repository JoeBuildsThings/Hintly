import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/site";

/**
 * Account pages are not crawled. Personal links (/u/...) stay crawlable so
 * search engines can read their noindex tag and keep them out of results.
 */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/inbox",
        "/settings",
        "/onboarding",
        "/auth/",
        "/check-email",
        "/reset-password",
        "/account-deleted",
      ],
    },
    sitemap: new URL("/sitemap.xml", base).toString(),
    host: base.origin,
  };
}
