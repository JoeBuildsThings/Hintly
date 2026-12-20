import { InboxSkeleton } from "@/components/loading-skeletons";
import { AppHeader, PageShell, SiteFooter } from "@/components/site-header";

// Scoped to the inbox list by the (list) route group: /inbox/[id] keeps
// rendering in one pass so its not-found responses keep their 404 status.
export default function InboxLoading() {
  return (
    <>
      <AppHeader current="inbox" wide />
      <PageShell placeholder width="wide">
        <InboxSkeleton />
      </PageShell>
      <SiteFooter wide />
    </>
  );
}
