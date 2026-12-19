import { SettingsSkeleton } from "@/components/loading-skeletons";
import { AppHeader, PageShell } from "@/components/site-header";

export default function SettingsLoading() {
  return (
    <>
      <AppHeader current="settings" />
      <PageShell placeholder>
        <SettingsSkeleton />
      </PageShell>
    </>
  );
}
