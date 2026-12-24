import type { ReactNode } from "react";

import { PageShell } from "./site-header";
import { Lede, PageTitle } from "./ui";

/*
 * The body of every not-found screen. Each not-found.tsx supplies its own
 * header (public or signed-in), wording and one way on, so the copy says what
 * is missing without naming routes or internals.
 *
 * Rendered only through notFound() or an unmatched URL, never from a loading
 * state, so the response keeps its HTTP 404 status.
 */
export function NotFoundView({
  title,
  children,
  action,
}: {
  title: string;
  /** What the visitor can do about it, if anything. */
  children?: ReactNode;
  /** One link to a page that exists. */
  action: ReactNode;
}) {
  return (
    <PageShell>
      <PageTitle>{title}</PageTitle>
      {children ? <Lede>{children}</Lede> : null}
      <div className="mt-8">{action}</div>
    </PageShell>
  );
}
