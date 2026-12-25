import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Notice, PageTitle } from "@/components/ui";
import { ForgotPasswordForm } from "@/features/auth/components/auth-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const params = await searchParams;
  return (
    <>
      <PublicHeader />
      <PageShell>
        <PageTitle>Reset your password</PageTitle>
        {params.expired === "1" ? (
          <Notice className="mt-5">
            A reset link lasts 15 minutes once you open it. Request a new one.
          </Notice>
        ) : null}
        <ForgotPasswordForm />
      </PageShell>
    </>
  );
}
