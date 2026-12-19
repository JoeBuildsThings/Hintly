import { ViewTransition, type ReactNode } from "react";

/*
 * Page-level view transition. It lives in PageShell, which every page renders
 * itself, because layouts persist across navigations and would never fire
 * enter or exit. It is the only page-level entrance: page content never
 * fades on its own, so fades do not stack. Link navigations and redirects
 * animate (styles in globals.css, about 280 ms); refreshes and Server Action
 * revalidations do not (default="none"), and browser Back/Forward never do
 * (React skips view transitions for history traversal). Browsers without
 * the View Transitions API swap pages instantly: React catches the missing
 * API and applies the update directly.
 */
export function PageTransition({
  children,
  variant = "page",
}: {
  children: ReactNode;
  /**
   * "placeholder" is for loading skeletons. A navigation that shows one runs
   * two transitions (page to skeleton, skeleton to content), so the skeleton
   * only fades: the real content is the one thing that rises in.
   */
  variant?: "page" | "placeholder";
}) {
  const placeholder = variant === "placeholder";
  return (
    <ViewTransition
      enter={placeholder ? "placeholder-in" : "page-in"}
      exit={placeholder ? "placeholder-out" : "page-out"}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
