/**
 * Baseline HTTP security headers, applied to every route by next.config.ts.
 *
 * Kept free of Next.js imports so the policy can be unit tested directly.
 * See docs/SECURITY.md and ADR-010 for what is and is not enforced.
 */

export type SecurityHeader = { key: string; value: string };

export type SecurityHeaderOptions = {
  /** Development servers need `'unsafe-eval'` for React debugging and HMR. */
  isDevelopment: boolean;
  /** Raw value of HINTLY_ENABLE_HSTS. Only "true" enables HSTS. */
  enableHsts: string | undefined;
  /** Raw value of NEXT_PUBLIC_SUPABASE_URL, used to allow Supabase connections. */
  supabaseUrl: string | undefined;
};

/** Parses the HSTS opt-in flag strictly so a typo cannot silently change behaviour. */
export function parseHstsFlag(value: string | undefined): boolean {
  if (value === undefined || value.trim() === "" || value === "false") {
    return false;
  }
  if (value === "true") {
    return true;
  }
  throw new Error('HINTLY_ENABLE_HSTS must be "true", "false" or unset.');
}

function originOf(url: string | undefined): string | undefined {
  if (url === undefined || url.trim() === "") {
    return undefined;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.origin : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Target Content Security Policy, currently sent as report-only.
 *
 * It deliberately omits `'unsafe-inline'` for scripts: Next.js inline
 * bootstrap scripts will be reported until a nonce strategy is introduced.
 * Those reports are the evidence needed before enforcing the policy.
 */
export function buildContentSecurityPolicy(options: SecurityHeaderOptions): string {
  const supabaseOrigin = originOf(options.supabaseUrl);
  const supabaseRealtime = supabaseOrigin?.replace(/^http/, "ws");

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", ...(options.isDevelopment ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    "connect-src": [
      "'self'",
      ...(supabaseOrigin && supabaseRealtime ? [supabaseOrigin, supabaseRealtime] : []),
    ],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

export function buildSecurityHeaders(options: SecurityHeaderOptions): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Not "no-referrer": for POST requests that policy makes browsers send
    // `Origin: null`, which breaks the Origin check Next.js Server Actions use
    // against CSRF. This value sends only the origin to other sites.
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    {
      key: "Permissions-Policy",
      value: [
        "camera=()",
        "microphone=()",
        "geolocation=()",
        "payment=()",
        "usb=()",
        "browsing-topics=()",
      ].join(", "),
    },
    {
      key: "Content-Security-Policy-Report-Only",
      value: buildContentSecurityPolicy(options),
    },
  ];

  if (parseHstsFlag(options.enableHsts)) {
    // No includeSubDomains or preload: both are hard to undo and must be an
    // explicit decision once every subdomain is known to serve HTTPS.
    headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000" });
  }

  return headers;
}
