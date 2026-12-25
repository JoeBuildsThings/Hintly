import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { ButtonLink, Lede, largeButton } from "@/components/ui";
import { Note } from "@/features/messages/components/note";
import { EXAMPLE_USERNAME } from "@/features/profiles/example";
import { getAppHost } from "@/lib/env/client";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * The product itself: a message and its reply, as they would be shared.
 * Labelled, so no one mistakes it for a real one.
 */
function ExampleNote({ host }: { host: string | null }) {
  return (
    <div
      role="img"
      aria-label={`Example: an anonymous message to @${EXAMPLE_USERNAME} on a Hintly note, with a reply stuck on it`}
      className="mx-auto w-full max-w-[24rem] select-none lg:mr-0"
    >
      <div className="-rotate-[1.4deg]">
        <Note
          id="example"
          body="You carry the whole group chat."
          username={EXAMPLE_USERNAME}
          linkHost={host ?? ""}
          inkDelay={300}
        />
      </div>
      <div className="flex items-start justify-between gap-4">
        <p className="pt-3 text-[0.875rem] text-muted">Example</p>
        <p className="relative -mt-3 -mr-2 rotate-2 bg-mark px-5 py-3 font-display text-[1.4rem] leading-tight font-bold tracking-[-0.02em] text-on-mark">
          Someone has to.
        </p>
      </div>
    </div>
  );
}

export default function Home() {
  // Display only: the home page builds even where the environment is not set.
  const host = getAppHost();
  return (
    <>
      <PublicHeader signIn />
      <PageShell width="wide">
        <div className="grid items-center gap-12 lg:min-h-[34rem] lg:grid-cols-[1.15fr_1fr]">
          <div>
            {/* The largest paint, so it is there from the first frame. */}
            <h1 className="max-w-[13ch] font-display text-[clamp(2.7rem,11.5vw,4.9rem)] leading-[0.96] font-bold tracking-[-0.045em] text-balance">
              Let people tell you what they really think.
            </h1>
            <Lede className="mt-5">Anonymous messages from anyone with your link.</Lede>
            <ButtonLink href="/signup" className={`${largeButton} mt-8 sm:w-auto sm:px-10`}>
              Create your link
            </ButtonLink>
          </div>
          <ExampleNote host={host} />
        </div>
      </PageShell>
    </>
  );
}
