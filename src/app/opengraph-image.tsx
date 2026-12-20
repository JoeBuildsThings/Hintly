import { OG_ALT, OG_SIZE, genericPreview } from "@/lib/og/kit";

export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

/** Link preview for WhatsApp, Instagram, X and others. Built once at build time. */
export default function OpengraphImage() {
  return genericPreview();
}
