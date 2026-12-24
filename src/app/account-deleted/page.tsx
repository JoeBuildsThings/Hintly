import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { ButtonLink, Lede, PageTitle, largeButton } from "@/components/ui";

export const metadata: Metadata = { title: "Account deleted", robots: { index: false } };

export default function AccountDeletedPage() {
  return (
    <>
      <PublicHeader />
      <PageShell>
        <PageTitle>Your account is deleted</PageTitle>
        <Lede>Your messages and username are gone.</Lede>
        <ButtonLink href="/" variant="quiet" className={`${largeButton} mt-8`}>
          Go to the home page
        </ButtonLink>
      </PageShell>
    </>
  );
}
