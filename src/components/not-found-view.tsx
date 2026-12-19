import type { ReactNode } from "react";

import { Logo } from "./brand/logo";
import { PageShell } from "./site-header";
import { Lede, PageTitle } from "./ui";

/*
 * The body of every not-found screen. Each not-found.tsx supplies its own
 * header (public or signed-in), wording and a way back to a real page, so
 * the copy says what is missing without naming routes or internals.
 *
 * Rendered only through notFound() or an unmatched URL, never from a loading
 * state, so the response keeps its HTTP 404 status.
 */
export function NotFoundView({
  title,
  children,
  actions,
}: {
  title: string;
  /** One or two sentences: what may have happened and what to do. */
  children: ReactNode;
  /** Links back to a valid destination. */
  actions: ReactNode;
}) {
  return (
    <PageShell>
      <div className="settle pt-6 sm:pt-12">
        <Logo variant="symbol" tone="mono" className="h-12 w-auto text-line sm:h-14" />
        <p className="mt-8 font-display text-[0.95rem] font-bold text-muted">Error 404</p>
        <PageTitle className="mt-2 max-w-[18ch]">{title}</PageTitle>
        <Lede>{children}</Lede>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">{actions}</div>
      </div>
    </PageShell>
  );
}
