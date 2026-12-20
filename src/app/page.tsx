import type { Metadata } from "next";
import type { CSSProperties } from "react";

import { PageShell, PublicHeader, SiteFooter } from "@/components/site-header";
import { ButtonLink, SectionHeading, TextLink } from "@/components/ui";

const steps = [
  { title: "Pick a username", body: "It becomes your link." },
  { title: "Share it", body: "In your bio, a story or a group chat." },
  { title: "Read what arrives", body: "In a private inbox only you can open." },
];

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <>
      <PublicHeader showCta={false} />
      <PageShell>
        <section aria-labelledby="hero-heading" className="pt-2 sm:pt-10">
          {/* The headline is the largest paint, so it is visible from the
              first frame: it only settles into place, and the rest follows
              in one short cascade. */}
          <h1
            id="hero-heading"
            className="settle max-w-[13ch] font-display text-[clamp(2.3rem,9.6vw,4.6rem)] leading-[0.98] font-bold tracking-[-0.045em] text-balance"
          >
            Let people tell you what they really think.
          </h1>
          <p
            style={{ "--i": 1 } as CSSProperties}
            className="settle mt-4 max-w-[38ch] text-[1.02rem] leading-relaxed text-muted text-pretty sm:text-[1.1rem]"
          >
            One link. Anyone can write to you without an account, and you never see who it was.
          </p>

          {/* The product itself, shown before the ask: an inbox, two rows deep. */}
          <figure style={{ "--i": 2 } as CSSProperties} className="settle mt-7 max-w-xl">
            <ul className="border-y border-line">
              <li className="relative py-4 pl-5">
                <span
                  aria-hidden="true"
                  className="absolute top-4 bottom-4 left-0 w-[3px] origin-top animate-[grow-y_520ms_var(--ease-out-soft)_600ms_both] rounded-full bg-mark"
                />
                <p className="text-[0.84rem] text-muted">
                  <span className="font-bold text-mark-ink">New</span>
                  <span aria-hidden="true" className="px-2 text-edge">
                    /
                  </span>
                  just now
                </p>
                <blockquote className="mt-1 font-display text-[1.2rem] leading-snug font-semibold tracking-[-0.015em] text-pretty sm:text-[1.3rem]">
                  Your talk last week was the first time the roadmap made sense to me. Do more of
                  those.
                </blockquote>
              </li>
              <li className="border-t border-line py-3.5 pl-5">
                <p className="text-[0.84rem] text-muted">2 hours ago</p>
                <blockquote className="mt-0.5 truncate text-muted">
                  Honestly, you carry the whole group chat.
                </blockquote>
              </li>
            </ul>
            <figcaption className="mt-2 text-[0.82rem] text-muted">Example messages.</figcaption>
          </figure>

          <div
            style={{ "--i": 3 } as CSSProperties}
            className="settle mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5"
          >
            <ButtonLink href="/signup" variant="mark" className="w-full sm:w-auto">
              Create your link
            </ButtonLink>
            <p className="text-center text-[0.92rem] text-muted sm:text-left">
              Free. Takes a minute.
            </p>
          </div>
        </section>

        <section aria-labelledby="how-heading" className="mt-16 sm:mt-24">
          <SectionHeading id="how-heading">How it works</SectionHeading>
          {/* A real sequence, so the numbers carry meaning. */}
          <ol className="mt-4 divide-y divide-line border-y border-line sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="flex items-baseline gap-4 py-4 sm:block sm:px-5 sm:py-6 sm:first:pl-0"
              >
                <span
                  aria-hidden="true"
                  className="w-5 shrink-0 font-display text-[1.4rem] leading-none font-bold text-mark-ink tabular-nums sm:block sm:text-[1.8rem]"
                >
                  {index + 1}
                </span>
                <div className="sm:mt-3">
                  <h3 className="font-bold">{step.title}</h3>
                  <p className="text-[0.95rem] text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="honest-heading" className="mt-14 max-w-[60ch] sm:mt-20">
          <SectionHeading id="honest-heading">Anonymous to the person you write to</SectionHeading>
          <p className="mt-3 text-muted text-pretty">
            Recipients never see a sender&rsquo;s name, email or account, and Hintly stores none of
            those with a message. Like any website, Hintly briefly processes technical data such as
            your IP address to stop abuse.{" "}
            <TextLink href="/privacy">Read exactly what we keep</TextLink>.
          </p>
        </section>
      </PageShell>
      <SiteFooter />
    </>
  );
}
