"use client";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, PageTitle, buttonStyles } from "@/components/ui";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // The error itself is not shown: details stay in server logs.
  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <PageTitle>Something went wrong</PageTitle>
        <Lede>The page could not be loaded. Try again in a moment.</Lede>
        <div className="mt-8">
          <button type="button" onClick={reset} className={buttonStyles.primary}>
            Try again
          </button>
        </div>
      </PageShell>
    </>
  );
}
