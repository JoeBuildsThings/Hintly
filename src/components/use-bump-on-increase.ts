"use client";

import { useEffect, useRef } from "react";

/*
 * The last count each indicator showed in this tab. Module memory only: it
 * is never stored, survives client-side navigation, and resets on reload,
 * so the first count a tab sees never animates.
 */
const lastSeen = new Map<string, number>();

/**
 * Returns a ref; the element it is attached to gets a short bump when
 * `count` is higher than the last value this indicator showed. Uses the Web
 * Animations API on transform (or opacity, with reduced motion), so it runs
 * on the compositor and causes no React re-render.
 */
export function useBumpOnIncrease<T extends HTMLElement>(key: string, count: number) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const previous = lastSeen.get(key);
    lastSeen.set(key, count);

    const element = ref.current;
    if (previous === undefined || count <= previous || !element?.animate) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.animate(
      reduce
        ? [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }]
        : [{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }],
      { duration: reduce ? 420 : 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [key, count]);

  return ref;
}
