import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageShell, PublicHeader, SiteFooter } from "@/components/site-header";
import { ComposeForm } from "@/features/messages/components/compose-form";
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
        <p className="text-[1.02rem] text-muted">Send an anonymous message to</p>
        <h1 className="mt-1 font-display text-[clamp(2.6rem,11vw,5.2rem)] leading-[0.95] font-extrabold tracking-[-0.045em] break-words">
          @{profile.username}
        </h1>
        {profile.displayName ? (
          <p className="mt-3 text-[1.15rem] font-bold">{profile.displayName}</p>
        ) : null}

        {profile.acceptingMessages ? (
          <ComposeForm username={profile.username} />
        ) : (
          <div className="mt-10 max-w-[52ch] border-l-4 border-line py-1 pl-4">
            <p className="font-bold">This inbox is paused.</p>
            <p className="mt-1 text-muted">
              @{profile.username} is not accepting new messages right now. Try again later.
            </p>
          </div>
        )}
      </PageShell>
      <SiteFooter />
    </>
  );
}
