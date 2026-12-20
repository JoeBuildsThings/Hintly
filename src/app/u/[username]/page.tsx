import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CardBody, Stage } from "@/components/hintly-card";
import { PageShell, PublicHeader, SiteFooter } from "@/components/site-header";
import { ComposeForm } from "@/features/messages/components/compose-form";
import { SendCard } from "@/features/messages/components/send-card";
import { SendCardHeader } from "@/features/messages/components/send-card-header";
import { getPublicProfile } from "@/features/profiles/queries";
import { usernameSchema } from "@/features/profiles/schemas";

async function loadProfile(raw: string) {
  // Next.js passes route params already decoded; decoding again could throw on "%".
  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  return getPublicProfile(parsed.data);
}

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const profile = await loadProfile((await params).username);
  return {
    title: profile ? `Send @${profile.username} an anonymous message` : "Link not found",
    // Keep public links out of search results; they are meant to be shared directly.
    robots: { index: false, follow: false },
  };
}

export default async function PublicProfilePage({ params }: PageProps<"/u/[username]">) {
  const profile = await loadProfile((await params).username);
  if (!profile) {
    notFound();
  }

  return (
    <>
      <PublicHeader quietCta wide />
      <PageShell width="stage">
        <Stage as="div">
          <div className="mx-auto w-full max-w-[34rem]">
            {profile.acceptingMessages ? (
              <ComposeForm
                username={profile.username}
                header={
                  <SendCardHeader username={profile.username} displayName={profile.displayName} />
                }
              />
            ) : (
              <SendCard>
                <SendCardHeader username={profile.username} displayName={profile.displayName} />
                <CardBody tone="plain">
                  <p className="font-bold">This inbox is paused.</p>
                  <p className="mt-1 text-muted">
                    @{profile.username} is not accepting new messages right now. Try again later.
                  </p>
                </CardBody>
              </SendCard>
            )}
          </div>
        </Stage>
      </PageShell>
      <SiteFooter wide />
    </>
  );
}
