import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { SubmitButton } from "@/components/submit-button";
import { ButtonLink, Lede, PageTitle } from "@/components/ui";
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
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          {valid ? (
            <>
              <PageTitle>{recovery ? "Reset your password" : "Confirm your email"}</PageTitle>
              <Lede>
                {recovery
                  ? "Continue to choose a new password. The next page shows which account it is for."
                  : "Confirm this address to finish creating your Hintly account."}
              </Lede>
              <form action={confirmEmailLink} className="mt-8">
                <input type="hidden" name="token_hash" value={tokenHash} />
                <input type="hidden" name="type" value={type} />
                <SubmitButton pendingLabel="Checking link...">
                  {recovery ? "Continue" : "Confirm email"}
                </SubmitButton>
              </form>
              <p className="mt-6 text-[0.95rem] text-muted">
                Did not ask for this? Close this page. Nothing happens unless you press the button.
              </p>
            </>
          ) : (
            <>
              <PageTitle>This link is not valid</PageTitle>
              <Lede>It may be incomplete. Request a new link, or sign in.</Lede>
              <div className="mt-8">
                <ButtonLink href="/login">Sign in</ButtonLink>
              </div>
            </>
          )}
        </div>
      </PageShell>
    </>
  );
}
