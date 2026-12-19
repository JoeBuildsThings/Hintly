import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, PageTitle } from "@/components/ui";
import { requireUser } from "@/features/auth/session";
import { OnboardingForm } from "@/features/profiles/components/onboarding-form";
import { getOwnProfile } from "@/features/profiles/queries";
import { getClientEnv } from "@/lib/env/client";

export const metadata: Metadata = { title: "Choose your username", robots: { index: false } };

export default async function OnboardingPage() {
  const user = await requireUser("/onboarding");
  if (await getOwnProfile(user.id)) {
    redirect("/inbox");
  }
  const host = getClientEnv().NEXT_PUBLIC_APP_URL.replace(/^https?:\/\//, "");

  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Choose your username</PageTitle>
          <Lede>This becomes your public link. Anyone with it can send you a message.</Lede>
          <OnboardingForm linkPrefix={`${host}/u/`} />
        </div>
      </PageShell>
    </>
  );
}
