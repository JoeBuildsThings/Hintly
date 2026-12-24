import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { SubmitButton } from "@/components/submit-button";
import { ButtonLink, Lede, PageTitle, largeButton } from "@/components/ui";
import { confirmEmailLink } from "@/features/auth/actions";

export const metadata: Metadata = {
  title: "Confirm",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const TOKEN_HASH = /^[A-Za-z0-9_-]{1,512}$/;
const TYPES = ["email", "signup", "recovery"] as const;
type LinkType = (typeof TYPES)[number];

function one(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

/**
 * Landing page for email links. Loading it changes nothing: link scanners
 * and previews can fetch it freely. The token is spent only when the person
 * presses the button, which posts to a Server Action (Origin-checked by
 * Next.js). See ADR-022.
 */
export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const params = await searchParams;
  const tokenHash = one(params.token_hash);
  const rawType = one(params.type);
  const type = (TYPES as readonly string[]).includes(rawType) ? (rawType as LinkType) : null;
  const valid = TOKEN_HASH.test(tokenHash) && type !== null;
  const recovery = type === "recovery";

  return (
    <>
      <PublicHeader />
      <PageShell>
        {valid ? (
          <>
            <PageTitle>{recovery ? "Reset your password" : "Confirm your email"}</PageTitle>
            <Lede>Didn&rsquo;t ask for this? Close this page.</Lede>
            <form action={confirmEmailLink} className="mt-8">
              <input type="hidden" name="token_hash" value={tokenHash} />
              <input type="hidden" name="type" value={type} />
              <SubmitButton pendingLabel="Checking link" className={largeButton}>
                {recovery ? "Continue" : "Confirm email"}
              </SubmitButton>
            </form>
          </>
        ) : (
          <>
            <PageTitle>This link isn&rsquo;t valid</PageTitle>
            <Lede>Open the whole link from the email, or request a new one.</Lede>
            <ButtonLink href="/login" className={`${largeButton} mt-8`}>
              Sign in
            </ButtonLink>
          </>
        )}
      </PageShell>
    </>
  );
}
