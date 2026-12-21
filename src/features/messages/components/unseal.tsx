"use client";

import { type ReactNode, useState } from "react";

/**
 * The one moment a sealed note opens: on its first view the message unfolds
 * from the top edge (.unseal in globals.css). The choice is kept from the
 * first render, so marking the message read, which refreshes the page,
 * never cuts the unfold short or plays it again.
 */
export function Unseal({ sealed, children }: { sealed: boolean; children: ReactNode }) {
  const [play] = useState(sealed);
  return (
    <div className={play ? "unseal flex flex-1 flex-col" : "flex flex-1 flex-col"}>{children}</div>
  );
}
