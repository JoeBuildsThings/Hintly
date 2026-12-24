import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { NextLink, Notice, PageTitle } from "@/components/ui";
import { SignInForm } from "@/features/auth/components/auth-forms";
import { safeNextPath } from "@/lib/security/safe-redirect";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to read the anonymous messages people sent to your Hintly link.",
  alternates: { canonical: "/login" },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const linkFailed = params.error === "link";
  const confirmed = params.confirmed === "1";
  const passwordReset = params.reset === "1";

  const notice = linkFailed
    ? "That link has expired or isn\u2019t valid. Sign in, or request a new one."
    : confirmed
      ? "Email confirmed. Sign in to continue."
      : passwordReset
        ? "Password changed and every device signed out. Sign in with the new one."
        : null;

  return (
    <>
      <PublicHeader />
      <PageShell>
        <PageTitle>Sign in</PageTitle>
        {notice ? <Notice className="mt-5">{notice}</Notice> : null}
        <SignInForm next={next} />
        <div className="mt-4 flex justify-between">
          <NextLink href="/forgot-password" className="mx-0 -ml-2">
            Forgot your password?
          </NextLink>
          <NextLink href="/signup" className="mx-0 -mr-2">
            Create your link
          </NextLink>
        </div>
      </PageShell>
    </>
  );
}
