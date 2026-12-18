import type { Metadata } from "next";
import Link from "next/link";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Notice, PageTitle } from "@/components/ui";
import { SignInForm } from "@/features/auth/components/auth-forms";
import { safeNextPath } from "@/lib/security/safe-redirect";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const linkFailed = params.error === "link";

  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Sign in to your inbox</PageTitle>
          {linkFailed ? (
            <div className="mt-6">
              <Notice tone="error">
                That email link is invalid or has expired. Sign in, or request a new link.
              </Notice>
            </div>
          ) : null}
          <SignInForm next={next} />
          <p className="mt-8 text-[0.95rem] text-muted">
            New to Hintly?{" "}
            <Link href="/signup" className="font-bold text-ink hover:underline">
              Create your link
            </Link>
          </p>
        </div>
      </PageShell>
    </>
  );
}
