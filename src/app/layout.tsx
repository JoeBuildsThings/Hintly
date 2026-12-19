import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";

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
  applicationName: "Hintly",
  title: { default: "Hintly", template: "%s | Hintly" },
  description:
    "Share a link and receive anonymous messages. Recipients never see who sent a message.",
  appleWebApp: { title: "Hintly", statusBarStyle: "black" },
};

// Dark is Hintly's only theme; keep in step with --color-paper in globals.css.
export const viewport: Viewport = {
  themeColor: "#121110",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${atkinson.variable}`}>
      <body className="min-h-dvh antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-mark focus:px-4 focus:py-2 focus:font-bold focus:text-on-mark"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
