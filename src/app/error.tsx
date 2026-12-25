"use client";

import { PageShell, PublicHeader } from "@/components/site-header";
import { PageTitle, buttonStyles, cx, largeButton } from "@/components/ui";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // The error itself is not shown: details stay in server logs.
  return (
    <>
      <PublicHeader />
      <PageShell>
        <PageTitle>This page didn&rsquo;t load</PageTitle>
        <button
          type="button"
          onClick={reset}
          className={cx(buttonStyles.primary, largeButton, "mt-8")}
        >
          Try again
        </button>
      </PageShell>
    </>
  );
}
