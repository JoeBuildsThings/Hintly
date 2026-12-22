import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageShell, PublicHeader, SiteFooter } from "@/components/site-header";
import { ComposeForm } from "@/features/messages/components/compose-form";
import { Sheet } from "@/features/messages/components/note";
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
        <div className="note-frame">
          {profile.acceptingMessages ? (
            <ComposeForm username={profile.username} displayName={profile.displayName} />
          ) : (
            <Sheet seed={profile.username} paper="white" className="settle">
              <h1 className="note-line">@{profile.username}</h1>
              <p className="note-text text-[12.5cqi] leading-[1.04]">This inbox is paused.</p>
              <p className="note-line">They aren&rsquo;t taking messages right now.</p>
            </Sheet>
          )}
        </div>
      </PageShell>
      <SiteFooter />
    </>
  );
}
