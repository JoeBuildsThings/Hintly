import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { NextLink, PageTitle } from "@/components/ui";
import { SignUpForm } from "@/features/auth/components/auth-forms";

export const metadata: Metadata = {
  title: "Create your link",
  description:
    "Make a free Hintly link in a minute. Share it in your bio and receive anonymous messages in a private inbox only you can open.",
  alternates: { canonical: "/signup" },
};

export default function SignUpPage() {
  return (
    <>
      <PublicHeader />
      <PageShell>
        <PageTitle>Create your link</PageTitle>
        <SignUpForm />
        <NextLink href="/login" className="mt-4">
          Sign in instead
        </NextLink>
      </PageShell>
    </>
  );
}
