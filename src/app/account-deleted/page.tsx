import type { Metadata } from "next";

import { PageShell, PublicHeader } from "@/components/site-header";
import { Lede, PageTitle, TextLink } from "@/components/ui";
import { Sheet } from "@/features/messages/components/note";

export const metadata: Metadata = { title: "Account deleted", robots: { index: false } };

/* Back to front: the front note folds first. */
const notes = [
  { offset: "top-0 scale-[0.88]", delay: "[--fold-delay:620ms]" },
  { offset: "top-2.5 scale-[0.94]", delay: "[--fold-delay:460ms]" },
  { offset: "top-5", delay: "[--fold-delay:300ms]" },
];

/** Decorative: the notes from the inbox, leaving. */
function GoodbyeStack() {
  return (
    <div aria-hidden="true" className="goodbye-stack mb-8 motion-reduce:hidden">
      <div className="min-h-0 overflow-hidden">
        <div className="relative h-48 max-w-xs">
          {notes.map((note) => (
            <div key={note.offset} className={`absolute inset-x-0 ${note.offset}`}>
              <Sheet seed={note.offset} className={`note-small fold-away ${note.delay}`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AccountDeletedPage() {
  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <div className="max-w-md">
          <GoodbyeStack />
          <PageTitle>Your account is deleted</PageTitle>
          <Lede>Your messages and username are gone.</Lede>
          <p className="mt-6">
            <TextLink href="/">Back to Hintly</TextLink>
          </p>
        </div>
      </PageShell>
    </>
  );
}
