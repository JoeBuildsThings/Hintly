import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageShell, PublicHeader } from "@/components/site-header";
import { ButtonLink, PageTitle, largeButton } from "@/components/ui";
import { ComposeForm } from "@/features/messages/components/compose-form";
import { Monogram } from "@/features/profiles/components/monogram";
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

  const { username, displayName, acceptingMessages } = profile;
  return (
    <>
      <PublicHeader />
      <PageShell fill={acceptingMessages}>
        <div className="mb-5 flex items-center gap-3">
          <Monogram displayName={displayName} username={username} className="size-11 text-xl" />
          <p className="min-w-0 leading-snug">
            {displayName ? <b className="block truncate">{displayName}</b> : null}
            <span className="block truncate font-mono text-[0.875rem] tracking-[-0.03em] text-muted">
              @{username}
            </span>
          </p>
        </div>
        {acceptingMessages ? (
          <ComposeForm username={username} />
        ) : (
          <>
            <PageTitle>This inbox is paused.</PageTitle>
            <ButtonLink href="/signup" variant="quiet" className={`${largeButton} mt-8`}>
              Create your own link
            </ButtonLink>
          </>
        )}
      </PageShell>
    </>
  );
}
