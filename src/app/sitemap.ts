import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/site";

/** Only pages meant for search. Personal links (/u/...) are never listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { path: "/", priority: 1 },
    { path: "/signup", priority: 0.8 },
    { path: "/privacy", priority: 0.5 },
    { path: "/login", priority: 0.3 },
  ].map(({ path, priority }) => ({
    url: new URL(path, base).toString(),
    changeFrequency: "monthly",
    priority,
  }));
}
