import type { Metadata } from "next";

import { PageShell, PublicHeader, SiteFooter } from "@/components/site-header";
import { ButtonLink } from "@/components/ui";
import { Note } from "@/features/messages/components/note";
import { EXAMPLE_USERNAME } from "@/features/profiles/example";
import { getAppHost } from "@/lib/env/client";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * The product itself: a message and its answer, as they would be shared.
 * Labelled, so no one mistakes it for a real one.
 */
function ExampleNote({ host }: { host: string | null }) {
  return (
    <div
      role="img"
      aria-label={`Example: an anonymous message to @${EXAMPLE_USERNAME} on a Hintly note, with an answer stuck on it`}
      className="mx-auto w-full max-w-[24rem] px-1 select-none lg:mr-0"
    >
      <div className="rotate-[1.6deg]">
        <Note
          id="example"
          body="You carry the whole group chat."
          username={EXAMPLE_USERNAME}
          linkHost={host ?? ""}
          paper="amber"
          inkDelay={300}
          slip={<div className="slip -rotate-3">Someone has to.</div>}
        />
      </div>
      <p className="mt-3 text-[0.88rem] text-muted">Example</p>
    </div>
  );
}

export default function Home() {
  // Display only: the home page builds even where the environment is not set.
  const host = getAppHost();
  return (
    <>
      <PublicHeader showCta={false} wide />
      <PageShell width="wide">
        <div className="grid items-center gap-14 lg:min-h-[34rem] lg:grid-cols-[1.15fr_1fr]">
          <div>
            {/* The largest paint, so it is there from the first frame. */}
            <h1 className="max-w-[13ch] font-display text-[clamp(2.7rem,11.5vw,4.9rem)] leading-[0.96] font-bold tracking-[-0.045em] text-balance">
              Let people tell you what they really think.
            </h1>
            <p className="mt-5 text-[1.12rem] text-muted text-pretty">
              Anonymous messages from anyone with your link.
            </p>
            <ButtonLink
              href="/signup"
              variant="primary"
              className="mt-8 min-h-14 w-full px-8 text-[1.05rem] sm:w-auto"
            >
              Create your link
            </ButtonLink>
          </div>
          <ExampleNote host={host} />
        </div>
      </PageShell>
      <SiteFooter wide />
    </>
  );
}
