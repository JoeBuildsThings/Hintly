import type { NextConfig } from "next";

import { assertNoExposedSecrets } from "./src/lib/env/shared";
import { buildSecurityHeaders } from "./src/lib/security/headers";

// Fail the build (and dev server start) if a secret was given a NEXT_PUBLIC_
// name, because Next.js would inline it into browser bundles.
assertNoExposedSecrets(process.env);

const securityHeaders = buildSecurityHeaders({
  isDevelopment: process.env.NODE_ENV === "development",
  enableHsts: process.env.HINTLY_ENABLE_HSTS,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
});

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
