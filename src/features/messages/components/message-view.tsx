"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { BackIcon, TrashIcon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { buttonStyles, cx, iconButton, largeButton } from "@/components/ui";

import { deleteMessage } from "../actions";
import { INK_DELAY_MS, Note } from "./note";
import { StoryComposer } from "./story-composer";

/**
 * One message, and the two things its owner can do with it. The main action
 * sits at the foot of the screen; deleting asks once more in the same place,
 * so nothing opens over the page and nothing on it moves.
 */
export function MessageView({
  id,
  body,
  sentAt,
  sentAgo,
  username,
  displayName,
  shareUrl,
}: {
  id: string;
  body: string;
  /** ISO time, and the same time as words. */
  sentAt: string;
  sentAgo: string;
  username: string;
  displayName: string | null;
  shareUrl: string;
}) {
  const [step, setStep] = useState<"reading" | "deleting" | "sharing">("reading");
  const deleteButton = useRef<HTMLButtonElement>(null);
  const host = new URL(shareUrl).host;

  return (
    <>
      <div className="flex items-center gap-1">
        <Link href="/inbox" aria-label="Back to inbox" className={cx(iconButton, "-ml-3")}>
          <BackIcon />
        </Link>
        <time dateTime={sentAt} className="font-mono text-[0.875rem] tracking-[-0.03em] text-muted">
          {sentAgo}
        </time>
        <button
          ref={deleteButton}
          type="button"
          aria-label="Delete message"
          aria-expanded={step === "deleting"}
          onClick={() => setStep(step === "deleting" ? "reading" : "deleting")}
          className={cx(iconButton, "-mr-3 ml-auto text-muted hover:text-ink")}
        >
          <TrashIcon />
        </button>
      </div>

      <article className="mt-3 pb-6">
        <h1 className="sr-only">Anonymous message</h1>
        <Note id={id} body={body} username={username} linkHost={host} inkDelay={INK_DELAY_MS} />
      </article>

      <div className="dock">
        {step === "deleting" ? (
          <form action={deleteMessage} className="enter grid grid-cols-2 gap-3">
            <input type="hidden" name="id" value={id} />
            <button
              type="button"
              autoFocus
              className={cx(buttonStyles.quiet, largeButton)}
              onClick={() => {
                setStep("reading");
                deleteButton.current?.focus();
              }}
            >
              Keep it
            </button>
            <SubmitButton variant="danger" pendingLabel="Deleting" className={largeButton}>
              Yes, delete it
            </SubmitButton>
          </form>
        ) : (
          <button
            type="button"
            className={cx(buttonStyles.primary, largeButton)}
            onClick={() => setStep("sharing")}
          >
            Reply and share
          </button>
        )}
      </div>

      {step === "sharing" ? (
        <StoryComposer
          id={id}
          body={body}
          username={username}
          displayName={displayName}
          shareUrl={shareUrl}
          onClose={() => setStep("reading")}
        />
      ) : null}
    </>
  );
}
