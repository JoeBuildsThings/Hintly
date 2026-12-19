import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { SubmitButton } from "@/components/submit-button";
import { ButtonLink, Lede, PageTitle } from "@/components/ui";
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
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Email confirmed</PageTitle>
          {user ? (
            <>
              <Lede>
                That address is confirmed, but this browser is signed in to another account
                {user.email ? ` (${maskEmail(user.email)})` : ""}. You are still signed in to it.
              </Lede>
              <p className="mt-4 text-[0.98rem] text-muted">
                To use the confirmed address, sign out first and then sign in with it.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/inbox">Back to my inbox</ButtonLink>
                <form action={signOut}>
                  <SubmitButton variant="quiet" pendingLabel="Signing out...">
                    Sign out
                  </SubmitButton>
                </form>
              </div>
            </>
          ) : (
            <>
              <Lede>Sign in with the confirmed address to continue.</Lede>
              <div className="mt-8">
                <ButtonLink href="/login">Sign in</ButtonLink>
              </div>
            </>
          )}
        </div>
      </PageShell>
    </>
  );
}
