import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { SubmitButton } from "@/components/submit-button";
import { ButtonLink, Lede, PageTitle, largeButton } from "@/components/ui";
import { signOut } from "@/features/auth/actions";
import { maskEmail } from "@/features/auth/email-display";
import { getCurrentUser } from "@/features/auth/session";

export const metadata: Metadata = {
  title: "Email confirmed",
  robots: { index: false, follow: false },
};

/**
 * Shown when a confirmation link was opened in a browser that is signed in
 * to a different account. That session is kept; nothing from the URL is
 * displayed, so the page cannot be used to show attacker-chosen text.
 */
export default async function ConfirmedPage() {
  const user = await getCurrentUser();
  return (
    <>
      <PublicHeader />
      <PageShell>
        <PageTitle>Email confirmed</PageTitle>
        {user ? (
          <>
            <Lede>
              This browser is still signed in to another account
              {user.email ? ` (${maskEmail(user.email)})` : ""}. Sign out to use the new one.
            </Lede>
            <div className="mt-8 grid gap-3">
              <ButtonLink href="/inbox" className={largeButton}>
                Back to my inbox
              </ButtonLink>
              <form action={signOut}>
                <SubmitButton variant="quiet" pendingLabel="Signing out" className={largeButton}>
                  Sign out
                </SubmitButton>
              </form>
            </div>
          </>
        ) : (
          <ButtonLink href="/login" className={`${largeButton} mt-8`}>
            Sign in
          </ButtonLink>
        )}
      </PageShell>
    </>
  );
}
