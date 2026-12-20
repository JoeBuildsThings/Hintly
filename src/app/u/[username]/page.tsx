import type { Metadata } from "next";
import { notFound } from "next/navigation";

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
      <PublicHeader quietCta />
      <PageShell>
        <p className="mb-4 text-[1.02rem] text-muted">Send an anonymous message to</p>
        {profile.acceptingMessages ? (
          <ComposeForm
            username={profile.username}
            header={
              <SendCardHeader username={profile.username} displayName={profile.displayName} />
            }
          />
        ) : (
          <SendCard className="max-w-2xl">
            <SendCardHeader username={profile.username} displayName={profile.displayName} />
            <div className="mt-6 border-t border-line pt-5">
              <p className="font-bold">This inbox is paused.</p>
              <p className="mt-1 text-muted">
                @{profile.username} is not accepting new messages right now. Try again later.
              </p>
            </div>
          </SendCard>
        )}
      </PageShell>
      <SiteFooter />
    </>
  );
}
