import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { PageTitle } from "@/components/ui";

export const metadata: Metadata = {
  title: "How anonymity works",
  description:
    "What a Hintly recipient sees, what is stored with a message, what is processed to stop abuse, and when it is deleted. Plain language, no small print.",
  alternates: { canonical: "/privacy" },
};

const sections: Array<{ title: string; body: string[] }> = [
  {
    title: "Who Hintly is for",
    body: ["Hintly is for people 18 and over. You confirm your age when you create an account."],
  },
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
      "To limit spam and protect accounts, Hintly counts requests using one-way keyed hashes, never the original values. Messages are counted by a hash of your IP address (for IPv6, of its /64 block), a hash of the wider network it belongs to, and a short tag derived from your address and the recipient, which on its own cannot identify you. Sign-in, sign-up and password reset requests are also counted by a hash of the email address entered.",
      "After you sign in, your browser keeps a signed cookie holding a random device identifier for up to 30 days. It lets Hintly count failed sign-ins on that browser separately, so someone guessing your password cannot lock you out. It is not used for anything else.",
      "Each count expires after at most 48 hours (most after two hours) and is no longer used once expired. Expired counts are deleted by a periodic cleanup job.",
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
      "You can delete your account in Settings. It removes your account and every message at once. Your username is kept only as a scrambled code, so no one else can take it.",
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
