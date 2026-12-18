import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, PageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "How anonymity works" };

const sections: Array<{ title: string; body: string[] }> = [
  {
    title: "What the recipient sees",
    body: [
      "The text of the message and roughly when it arrived. Nothing else: no name, email address, account, location or device.",
    ],
  },
  {
    title: "What Hintly stores with a message",
    body: [
      "The message text, who it was sent to, when it was sent and whether the recipient has opened it. No sender identity or sender metadata is stored with a message.",
    ],
  },
  {
    title: "What Hintly processes to prevent abuse",
    body: [
      "To limit spam, Hintly counts how many messages and sign-in attempts come from each connection. It does this with a one-way keyed hash of your IP address, never the address itself. Each count is only used for up to an hour, and old counts are deleted periodically.",
      "Our hosting and database providers may keep standard request logs, such as IP addresses and timestamps, for their own security and operations. Hintly cannot guarantee that no technical data exists anywhere.",
    ],
  },
  {
    title: "What this means for you",
    body: [
      "Hintly is anonymous to the person you write to, not untraceable. Do not use it to send anything illegal or to threaten anyone. What you write can still identify you if it contains details only you would know.",
    ],
  },
  {
    title: "Recipients",
    body: [
      "Your email address is used to sign in and is never shown on your public page. Your username and optional display name are public. You can delete any message, and you can pause new messages at any time.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <>
      <PublicHeader />
      <PageShell>
        <div className="max-w-[64ch]">
          <PageTitle>How anonymity works on Hintly</PageTitle>
          <Lede>A plain description of what is kept, what is not, and why.</Lede>
          {sections.map((section) => (
            <section key={section.title} className="mt-10">
              <h2 className="font-display text-[1.3rem] font-bold tracking-[-0.015em]">
                {section.title}
              </h2>
              {section.body.map((paragraph) => (
                <p key={paragraph.slice(0, 32)} className="mt-3 text-pretty">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </PageShell>
    </>
  );
}
