import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, PageTitle, TextLink } from "@/components/ui";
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
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <PageTitle>Create your Hintly link</PageTitle>
          <Lede>Free. People who write to you never need an account.</Lede>
          <SignUpForm />
          <p className="mt-8 text-[0.95rem] text-muted">
            Already have an account? <TextLink href="/login">Sign in</TextLink>
          </p>
        </div>
      </PageShell>
    </>
  );
}
