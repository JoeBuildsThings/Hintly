import { RowsSkeleton } from "@/components/rows-skeleton";
import { AppHeader, PageShell } from "@/components/site-header";
import { InboxTop } from "@/features/messages/components/inbox-top";

// Scoped to the inbox list by the (list) route group: /inbox/[id] keeps
// rendering in one pass so its not-found responses keep their 404 status.
export default function InboxLoading() {
  return (
    <>
      <AppHeader current="inbox" />
      <PageShell width="list">
        <InboxTop />
        <RowsSkeleton label="Loading your messages" className="mt-5" />
      </PageShell>
    </>
  );
}
