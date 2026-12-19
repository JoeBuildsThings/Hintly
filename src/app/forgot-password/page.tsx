import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, Notice, PageTitle } from "@/components/ui";
import { ForgotPasswordForm } from "@/features/auth/components/auth-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const params = await searchParams;
  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Reset your password</PageTitle>
          {params.expired === "1" ? (
            <div className="mt-4">
              <Notice tone="info">
                For your security, a new password can only be set within 15 minutes of opening a
                reset link. Request a new link below.
              </Notice>
            </div>
          ) : null}
          <Lede>Enter the email you signed up with and we will send you a reset link.</Lede>
          <ForgotPasswordForm />
        </div>
      </PageShell>
    </>
  );
}
