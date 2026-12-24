import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { ButtonLink, Lede, PageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Check your email" };

export default function CheckEmailPage() {
  return (
    <>
      <PublicHeader />
      <PageShell>
        <PageTitle>Check your email</PageTitle>
        {/* Conditional on purpose: it must not reveal who already has an account. */}
        <Lede>
          If that address is new to Hintly, a confirmation link is on its way. Open it on this
          device.
        </Lede>
        <p className="mt-8 text-muted">Nothing yet? Check spam, then try again.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <ButtonLink href="/signup" variant="quiet">
            Try again
          </ButtonLink>
          <ButtonLink href="/login" variant="quiet">
            Sign in
          </ButtonLink>
        </div>
      </PageShell>
    </>
  );
}
