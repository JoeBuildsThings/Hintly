import type { Metadata } from "next";
import type { CSSProperties } from "react";

import { Logo } from "@/components/brand/logo";
import { CardBody, CardStrip, HintlyCard, Monogram, Stage } from "@/components/hintly-card";
import { PageShell, PublicHeader, SiteFooter, frameWidth } from "@/components/site-header";
import { ButtonLink, SectionHeading, TextLink } from "@/components/ui";
import { EXAMPLE_USERNAME } from "@/features/profiles/example";
import { DEFAULT_PROMPT } from "@/features/profiles/prompt";
import { getAppHost } from "@/lib/env/client";

const steps = [
  { title: "Pick a username", body: "It becomes your link." },
  { title: "Share it", body: "In your bio, a story or a group chat." },
  { title: "Read what arrives", body: "In a private inbox only you can open." },
];

/** Lines people ask with. They scroll across the top of the hero. */
const prompts = [
  DEFAULT_PROMPT,
  "First impression of me?",
  "Describe me in three words",
  "Something you never told me",
  "Unpopular opinion about me",
  "What should I do more of?",
];

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * The prompts, twice over, moving left by one copy's width. Decorative, so
 * hidden from screen readers; a pause switch sits at its end (WCAG 2.2.2),
 * and it holds still under reduced motion.
 */
function PromptStrip() {
  const copy = (key: string) => (
    <ul key={key} className="flex shrink-0 items-center">
      {prompts.map((prompt) => (
        <li key={prompt} className="flex items-center">
          <span className="px-5 font-display text-[0.95rem] font-bold whitespace-nowrap text-muted">
            {prompt}
          </span>
          <span className="size-1.5 rounded-full bg-mark" />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="prompt-strip flex items-center border-b border-line">
      <div aria-hidden="true" className="min-w-0 flex-1 overflow-hidden py-3.5">
        <div className="marquee flex w-max">{[copy("a"), copy("b")]}</div>
      </div>
      <label className="grid size-12 shrink-0 cursor-pointer place-items-center border-l border-line text-muted transition-colors duration-(--duration-quick) hover:text-ink has-[input:focus-visible]:outline-3 has-[input:focus-visible]:-outline-offset-4 has-[input:focus-visible]:outline-mark motion-reduce:hidden">
        <input type="checkbox" className="peer sr-only" aria-label="Pause the moving prompts" />
        <svg viewBox="0 0 24 24" className="size-4 peer-checked:hidden" aria-hidden="true">
          <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
          <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
        </svg>
        <svg viewBox="0 0 24 24" className="hidden size-4 peer-checked:block" aria-hidden="true">
          <path d="M7 5v14l12-7z" fill="currentColor" />
        </svg>
      </label>
    </div>
  );
}

/** A visible marker on each example card, so no one mistakes it for a real one. */
function ExampleChip() {
  return (
    <span className="rounded-full border border-line px-2.5 py-0.5 text-[0.78rem] font-bold text-muted">
      Example
    </span>
  );
}

/** The product itself: a card being written, and the same words arriving. */
function ExampleCards({ host }: { host: string | null }) {
  return (
    <div
      role="img"
      aria-label={`Example: a message being written to @${EXAMPLE_USERNAME} on a Hintly card, and a message arriving in the inbox`}
      className="relative mx-auto w-full max-w-[29rem] pb-3 select-none lg:mx-0 lg:ml-auto"
    >
      <HintlyCard className="mr-5 -rotate-[2.5deg] sm:mr-10">
        <CardStrip lead={<Monogram letter="Y" />} aside={<ExampleChip />}>
          <p className="font-display text-[0.95rem] leading-tight font-bold">@{EXAMPLE_USERNAME}</p>
          <p className="mt-0.5 font-display text-[1.05rem] leading-snug font-bold">
            {DEFAULT_PROMPT}
          </p>
        </CardStrip>
        <CardBody tone="tint" className="pt-4 pb-16 sm:pt-5 sm:pb-16">
          <p className="font-display text-[1.2rem] leading-snug font-semibold">
            You carry the whole group chat.
          </p>
        </CardBody>
      </HintlyCard>
      <HintlyCard className="relative -mt-8 ml-5 rotate-[2deg] sm:ml-10">
        <CardStrip lead={<Monogram letter="Y" />} aside={<ExampleChip />}>
          <p className="font-display text-[0.95rem] leading-tight font-bold">@{EXAMPLE_USERNAME}</p>
          <p className="text-[0.85rem] text-muted">New message</p>
        </CardStrip>
        <CardBody tone="mark">
          <p className="font-display text-[1.45rem] leading-[1.15] font-bold tracking-[-0.02em] text-balance">
            Your talk last week was the first time the roadmap made sense to me.
          </p>
          <p className="mt-6 flex items-center gap-2.5 border-t border-on-mark/15 pt-3 text-[0.82rem]">
            <Logo variant="symbol" tone="mono" className="h-4 w-auto shrink-0" />
            <span className="font-display">
              {host ?? ""}/u/{EXAMPLE_USERNAME}
            </span>
          </p>
        </CardBody>
      </HintlyCard>
    </div>
  );
}

export default function Home() {
  // Display only: the home page builds even where the environment is not set.
  const host = getAppHost();
  return (
    <>
      <PublicHeader showCta={false} wide />
      <PageShell width="stage">
        <Stage labelledBy="hero-heading" flush className="overflow-hidden">
          <PromptStrip />
          <div className="grid items-center gap-12 px-3 pt-10 pb-12 sm:px-10 sm:pt-14 sm:pb-16 lg:grid-cols-2 lg:gap-12 lg:px-14 lg:py-20">
            <div>
              {/* The headline is the largest paint, so it is visible from the
                  first frame: it only settles into place. */}
              <h1
                id="hero-heading"
                className="settle max-w-[13ch] font-display text-[clamp(2.4rem,9.4vw,4.4rem)] leading-[0.98] font-bold tracking-[-0.045em] text-balance"
              >
                Let people tell you what they really think.
              </h1>
              <p
                style={{ "--i": 1 } as CSSProperties}
                className="settle mt-5 max-w-[38ch] text-[1.05rem] leading-relaxed text-muted text-pretty sm:text-[1.12rem]"
              >
                One link. Anyone can write to you without an account, and you never see who it was.
              </p>
              <div
                style={{ "--i": 2 } as CSSProperties}
                className="settle mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5"
              >
                <ButtonLink
                  href="/signup"
                  variant="mark"
                  className="min-h-14 w-full px-7 text-[1.05rem] shadow-[0_4px_0_0_rgb(0_0_0/0.35)] sm:w-auto"
                >
                  Create your link
                </ButtonLink>
                <p className="text-center text-[0.92rem] text-muted sm:text-left">
                  Free. Takes a minute.
                </p>
              </div>
            </div>
            <div style={{ "--i": 3 } as CSSProperties} className="settle">
              <ExampleCards host={host} />
            </div>
          </div>
        </Stage>

        <div className={frameWidth.wide}>
          <section aria-labelledby="how-heading" className="mt-16 sm:mt-24">
            <SectionHeading id="how-heading">How it works</SectionHeading>
            {/* A real sequence, so the numbers carry meaning. */}
            <ol className="mt-4 divide-y divide-line border-y border-line sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className="flex items-baseline gap-4 py-4 sm:block sm:px-6 sm:py-7 sm:first:pl-0"
                >
                  <span
                    aria-hidden="true"
                    className="w-5 shrink-0 font-display text-[1.4rem] leading-none font-bold text-mark-ink tabular-nums sm:block sm:text-[2rem]"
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
            <SectionHeading id="honest-heading">
              Anonymous to the person you write to
            </SectionHeading>
            <p className="mt-3 text-muted text-pretty">
              Recipients never see a sender&rsquo;s name, email or account, and Hintly stores none
              of those with a message. Like any website, Hintly briefly processes technical data
              such as your IP address to stop abuse.{" "}
              <TextLink href="/privacy">Read exactly what we keep</TextLink>.
            </p>
          </section>
        </div>
      </PageShell>
      <SiteFooter wide />
    </>
  );
}
