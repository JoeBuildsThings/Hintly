import { type ReactNode, Suspense } from "react";

import { PageTitle } from "@/components/ui";

import { InboxFilters, InboxFiltersFromAddress } from "./inbox-filters";

/**
 * The title and filters of the inbox. The list's loading state shows the same
 * ones in the same place, so nothing moves when the messages arrive. A
 * loading state is not told which filter is open, so it is read from the
 * address in the browser.
 */
export function InboxTop({ action }: { action?: ReactNode }) {
  return (
    <>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <PageTitle>Messages</PageTitle>
        {action}
      </div>
      <Suspense fallback={<InboxFilters show={null} />}>
        <InboxFiltersFromAddress />
      </Suspense>
    </>
  );
}
