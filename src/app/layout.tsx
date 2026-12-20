import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";

import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, siteUrl } from "@/lib/site";

import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  applicationName: SITE_NAME,
  title: { default: SITE_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en",
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
  appleWebApp: { title: SITE_NAME, statusBarStyle: "default" },
};

// Light is the default theme; keep in step with --color-paper in globals.css.
// /theme-init.js and ThemeToggle switch the colour for dark mode.
export const viewport: Viewport = {
  themeColor: "#f7f6f2",
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme is set by /theme-init.js before React hydrates, so the
    // attribute is expected to differ from the server render.
    <html
      lang="en"
      className={`${bricolage.variable} ${atkinson.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Must block: it applies the saved theme before first paint. Tiny,
            same-origin and cacheable. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme-init.js" />
      </head>
      <body className="min-h-dvh antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-mark focus:px-4 focus:py-2 focus:font-bold focus:text-on-mark"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
