import type { CSSProperties } from "react";

import { PageShell, PublicHeader, SiteFooter } from "@/components/site-header";
import { ButtonLink, SectionHeading, TextLink } from "@/components/ui";

const steps = [
  {
    title: "Pick a username",
    body: "Create an account and choose the name that goes in your link.",
  },
  {
    title: "Share your link",
    body: "Put it in your bio, a story or a group chat. People can write to you without an account.",
  },
  {
    title: "Read your inbox",
    body: "Messages arrive in a private inbox only you can open. Pause new messages whenever you like.",
  },
];

export default function Home() {
  return (
    <>
      <PublicHeader />
      <PageShell>
        <section aria-labelledby="hero-heading" className="pt-6 sm:pt-12">
          {/* The headline is the largest paint, so it is visible from the
              first frame: it only settles into place (no fade, no clip), and
              the rest follows in a short cascade. */}
          <h1
            id="hero-heading"
            className="settle max-w-[14ch] font-display text-[clamp(2.7rem,9vw,5rem)] leading-[0.98] font-extrabold tracking-[-0.045em] text-balance"
          >
            Let people tell you what they really think.
          </h1>
          <p
            style={{ "--i": 1 } as CSSProperties}
            className="settle mt-6 max-w-[50ch] text-[1.15rem] text-muted text-pretty"
          >
            Hintly gives you a link where anyone can send you a message without signing up. You read
            it. You never see who wrote it.
          </p>
          <div
            style={{ "--i": 2 } as CSSProperties}
            className="settle mt-8 flex flex-wrap items-center gap-4"
          >
            <ButtonLink href="/signup" variant="mark">
              Create your link
            </ButtonLink>
            <ButtonLink href="/login" variant="quiet">
              Sign in
            </ButtonLink>
          </div>

          {/* A labelled illustration of what arrives, styled like an inbox row. */}
          <figure style={{ "--i": 4 } as CSSProperties} className="settle mt-14 max-w-xl sm:mt-16">
            <div className="relative border-y border-line py-5 pl-5">
              <span
                aria-hidden="true"
                className="absolute top-5 bottom-5 left-0 w-[3px] origin-top animate-[grow-y_520ms_var(--ease-out-soft)_600ms_both] rounded-full bg-mark"
              />
              <p className="text-[0.86rem] text-muted">
                <span className="font-bold text-mark">New</span>
                <span aria-hidden="true" className="px-2 text-edge">
                  /
                </span>
                just now
              </p>
              <blockquote className="mt-1.5 font-display text-[1.3rem] leading-snug font-semibold tracking-[-0.015em] text-pretty">
                Your talk last week was the first time the roadmap made sense to me. Do more of
                those.
              </blockquote>
            </div>
            <figcaption className="mt-2.5 text-[0.86rem] text-muted">
              Example message. Real ones only appear in your inbox.
            </figcaption>
          </figure>
        </section>

        <section aria-labelledby="how-heading" className="mt-20 sm:mt-24">
          <SectionHeading id="how-heading">How it works</SectionHeading>
          {/* A real sequence, so the numbers carry meaning. Each step rises in
              turn as it scrolls into view (or on load where unsupported). */}
          <ol className="mt-6 grid gap-x-8 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li
                key={step.title}
                style={{ "--i": index } as CSSProperties}
                className="settle reveal border-t border-line pt-5 pb-8 sm:pb-0"
              >
                <span
                  aria-hidden="true"
                  className="block font-display text-[2.1rem] leading-none font-extrabold tracking-[-0.04em] text-muted tabular-nums"
                >
                  {index + 1}
                </span>
                <h3 className="mt-3 text-[1.08rem] font-bold">{step.title}</h3>
                <p className="mt-1 text-muted text-pretty">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="honest-heading"
          className="settle reveal mt-16 max-w-[60ch] sm:mt-24"
        >
          <SectionHeading id="honest-heading">Anonymous to the person you write to</SectionHeading>
          <p className="mt-3 text-muted text-pretty">
            Recipients never see a sender&rsquo;s name, email or account, and Hintly does not store
            any of those with a message. Like any website, Hintly briefly processes technical data
            such as your IP address to keep the service running and to stop abuse.{" "}
            <TextLink href="/privacy">Read exactly what we keep</TextLink>.
          </p>
        </section>
      </PageShell>
      <SiteFooter />
    </>
  );
}
