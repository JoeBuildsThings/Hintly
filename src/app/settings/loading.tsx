import { RowsSkeleton } from "@/components/rows-skeleton";
import { AppHeader, PageShell } from "@/components/site-header";
import { PageTitle } from "@/components/ui";

export default function SettingsLoading() {
  return (
    <>
      <AppHeader current="settings" />
      <PageShell>
        <PageTitle>Settings</PageTitle>
        <RowsSkeleton label="Loading your settings" className="mt-6" />
      </PageShell>
    </>
  );
}
