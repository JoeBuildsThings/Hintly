import Link from "next/link";

import { PageShell, PublicHeader, SiteFooter } from "@/components/site-header";
import { ButtonLink } from "@/components/ui";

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
          <h1
            id="hero-heading"
            className="max-w-[14ch] font-display text-[clamp(2.7rem,9vw,5rem)] leading-[0.98] font-extrabold tracking-[-0.045em] text-balance"
          >
            Let people tell you what they really think.
          </h1>
          <p className="mt-6 max-w-[50ch] text-[1.15rem] text-muted text-pretty">
            Hintly gives you a link where anyone can send you a message without signing up. You read
            it. You never see who wrote it.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <ButtonLink href="/signup" variant="mark">
              Create your link
            </ButtonLink>
            <ButtonLink href="/login" variant="quiet">
              Sign in
            </ButtonLink>
          </div>
        </section>

        <section aria-labelledby="how-heading" className="mt-20 border-t border-line pt-10">
          <h2 id="how-heading" className="font-display text-[1.5rem] font-bold tracking-[-0.02em]">
            How it works
          </h2>
          <ol className="mt-6 grid gap-8 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title}>
                <span
                  aria-hidden="true"
                  className="font-display text-[2rem] font-extrabold text-muted/60"
                >
                  {index + 1}
                </span>
                <h3 className="mt-1 text-[1.08rem] font-bold">{step.title}</h3>
                <p className="mt-1 text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="honest-heading" className="mt-16 max-w-[60ch]">
          <h2
            id="honest-heading"
            className="font-display text-[1.5rem] font-bold tracking-[-0.02em]"
          >
            Anonymous to the person you write to
          </h2>
          <p className="mt-3 text-muted text-pretty">
            Recipients never see a sender&rsquo;s name, email or account, and Hintly does not store
            any of those with a message. Like any website, Hintly briefly processes technical data
            such as your IP address to keep the service running and to stop abuse.{" "}
            <Link
              href="/privacy"
              className="font-bold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink"
            >
              Read exactly what we keep
            </Link>
            .
          </p>
        </section>
      </PageShell>
      <SiteFooter />
    </>
  );
}
