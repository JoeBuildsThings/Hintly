import type { MetadataRoute } from "next";

/*
 * Installable app metadata, served at /manifest.webmanifest. Colours match
 * --color-paper in globals.css. The icons are generated from the logo
 * geometry by scripts/brand/generate-assets.mjs; do not edit them by hand.
 *
 * start_url is the inbox: an installed Hintly is opened to read messages.
 * Signed-out visitors are sent to sign in by the proxy, as on the web.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Hintly",
    short_name: "Hintly",
    description:
      "Share a link and receive anonymous messages. Recipients never see who sent a message.",
    start_url: "/inbox",
    scope: "/",
    display: "standalone",
    background_color: "#0c0c0e",
    theme_color: "#0c0c0e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
