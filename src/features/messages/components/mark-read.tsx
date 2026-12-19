"use client";

import { useEffect } from "react";

import { markMessageRead } from "../actions";

/**
 * Marks the message as read once it has actually been displayed. Done from
 * the client so link prefetching never marks unseen messages as read.
 */
export function MarkRead({ id }: { id: string }) {
  useEffect(() => {
    void markMessageRead(id);
  }, [id]);
  return null;
}
