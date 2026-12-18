import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, PageTitle } from "@/components/ui";
import { ForgotPasswordForm } from "@/features/auth/components/auth-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Reset your password</PageTitle>
          <Lede>Enter the email you signed up with and we will send you a reset link.</Lede>
          <ForgotPasswordForm />
        </div>
      </PageShell>
    </>
  );
}
