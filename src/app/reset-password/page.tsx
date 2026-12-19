import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, PageTitle } from "@/components/ui";
import { readRecoveryGrant } from "@/features/auth/auth-cookies";
import { ResetPasswordForm } from "@/features/auth/components/auth-forms";
import { maskEmail } from "@/features/auth/email-display";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  // Reached only through a recovery link confirmed on /auth/confirm, which
  // leaves a 15-minute recovery grant and does not sign this browser in.
  const grant = await readRecoveryGrant();
  if (!grant) {
    redirect("/forgot-password?expired=1");
  }
  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Choose a new password</PageTitle>
          <Lede>
            For the account <strong className="text-ink">{maskEmail(grant.email)}</strong>. If that
            is not your address, close this page.
          </Lede>
          <ResetPasswordForm />
        </div>
      </PageShell>
    </>
  );
}
