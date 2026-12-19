import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, PageTitle, TextLink } from "@/components/ui";

export const metadata: Metadata = { title: "Check your email" };

export default function CheckEmailPage() {
  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Check your email</PageTitle>
          <Lede>
            If that address can be used for a new account, we have sent it a confirmation link. Open
            it on this device to choose your username.
          </Lede>
          <p className="mt-6 text-[0.95rem] text-muted">
            Nothing arrived after a few minutes? Check your spam folder, or{" "}
            <TextLink href="/signup">try again</TextLink>. Already confirmed?{" "}
            <TextLink href="/login">Sign in</TextLink>.
          </p>
        </div>
      </PageShell>
    </>
  );
}
