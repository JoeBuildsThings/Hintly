import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageShell, PublicHeader } from "@/components/site-header";
import { PageTitle } from "@/components/ui";
import { ResetPasswordForm } from "@/features/auth/components/auth-forms";
import { getCurrentUser } from "@/features/auth/session";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  // Reached through the recovery email link, which signs the user in.
  const user = await getCurrentUser();
  if (!user) {
    redirect("/forgot-password");
  }
  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Choose a new password</PageTitle>
          <ResetPasswordForm />
        </div>
      </PageShell>
    </>
  );
}
