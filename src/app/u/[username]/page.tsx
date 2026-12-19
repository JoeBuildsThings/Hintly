import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageShell, PublicHeader, SiteFooter } from "@/components/site-header";
import { Callout } from "@/components/ui";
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
        {/* Usernames run to 24 characters. The size shrinks with the name's
            length (0.62em is a typical Bricolage ExtraBold glyph) so most
            names stay on one line on any screen; break-words remains the
            fallback for unusually wide names. */}
        <h1
          className="mt-1 font-display leading-[0.95] font-extrabold tracking-[-0.045em] break-words"
          style={{
            fontSize: `max(1.1rem, min(clamp(2.6rem, 11vw, 5.2rem), calc((min(100vw, 48rem) - 2.5rem) / ${(profile.username.length + 1) * 0.62})))`,
          }}
        >
          @{profile.username}
        </h1>
        {profile.displayName ? (
          <p className="mt-3 text-[1.15rem] font-bold">{profile.displayName}</p>
        ) : null}

        {profile.acceptingMessages ? (
          <ComposeForm username={profile.username} />
        ) : (
          <Callout tone="line" className="mt-10 max-w-[52ch]">
            <p className="font-bold">This inbox is paused.</p>
            <p className="mt-1 text-muted">
              @{profile.username} is not accepting new messages right now. Try again later.
            </p>
          </Callout>
        )}
      </PageShell>
      <SiteFooter />
    </>
  );
}
