import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, NextLink, PageTitle } from "@/components/ui";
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
      <PublicHeader />
      <PageShell>
        <PageTitle>Choose your username</PageTitle>
        <Lede>This becomes your link. You can&rsquo;t change it later.</Lede>
        <OnboardingForm linkPrefix={`${host}/u/`} />
        <NextLink href="/settings" className="mt-4">
          Delete your account
        </NextLink>
      </PageShell>
    </>
  );
}
