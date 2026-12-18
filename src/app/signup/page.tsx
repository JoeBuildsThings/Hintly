import type { Metadata } from "next";
import Link from "next/link";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, PageTitle } from "@/components/ui";
import { SignUpForm } from "@/features/auth/components/auth-forms";

export const metadata: Metadata = { title: "Create your link" };

export default function SignUpPage() {
  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Create your Hintly link</PageTitle>
          <Lede>You need an account to receive messages. People who write to you do not.</Lede>
          <SignUpForm />
          <p className="mt-8 text-[0.95rem] text-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-bold text-ink hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </PageShell>
    </>
  );
}
