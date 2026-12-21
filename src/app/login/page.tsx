import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Notice, PageTitle, TextLink } from "@/components/ui";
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

  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Sign in to your inbox</PageTitle>
          {linkFailed ? (
            <div className="mt-6">
              <Notice tone="error">
                That link has expired or isn&rsquo;t valid. Sign in, or request a new one.
              </Notice>
            </div>
          ) : null}
          {confirmed ? (
            <div className="mt-6">
              <Notice tone="success">Email confirmed. Sign in to continue.</Notice>
            </div>
          ) : null}
          {passwordReset ? (
            <div className="mt-6">
              <Notice tone="success">
                Password changed and every device signed out. Sign in with the new one.
              </Notice>
            </div>
          ) : null}
          <SignInForm next={next} />
          <p className="mt-8 text-[0.95rem] text-muted">
            New to Hintly? <TextLink href="/signup">Create your link</TextLink>
          </p>
        </div>
      </PageShell>
    </>
  );
}
