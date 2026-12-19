import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition, type CSSProperties } from "react";

import { LinkPending } from "@/components/link-pending";
import { AppHeader, PageShell } from "@/components/site-header";
import { Callout, Notice, PageTitle, SectionHeading, buttonStyles, cx } from "@/components/ui";
import { countUnreadMessages, listInboxMessages } from "@/features/messages/queries";
import { encodeInboxCursor, parseInboxCursor } from "@/features/messages/inbox-cursor";
import { CopyLink } from "@/features/profiles/components/copy-link";
import { PauseToggle } from "@/features/profiles/components/pause-toggle";
import { requireProfile } from "@/features/profiles/queries";
import { getClientEnv } from "@/lib/env/client";
import { relativeTime } from "@/lib/time";

export const metadata: Metadata = { title: "Inbox", robots: { index: false } };

export default async function InboxPage({ searchParams }: PageProps<"/inbox">) {
  const { user, profile } = await requireProfile("/inbox");
  const params = await searchParams;
  // A missing or malformed cursor shows the first page.
  const before = parseInboxCursor(params.before);

  const [{ messages, nextCursor }, unread] = await Promise.all([
    listInboxMessages(user.id, before),
    countUnreadMessages(user.id),
  ]);
  const shareUrl = `${getClientEnv().NEXT_PUBLIC_APP_URL}/u/${profile.username}`;
  const isFirstPage = !before;

  return (
    <>
      <AppHeader unreadCount={unread} current="inbox" />
      <PageShell>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageTitle>Inbox</PageTitle>
          {isFirstPage ? (
            <p className="text-muted tabular-nums">
              {unread === 0 ? "No unread messages" : `${unread} unread`}
            </p>
          ) : null}
        </div>

        <div className="mt-6 space-y-4">
          {params.welcome === "1" ? (
            <Notice tone="success">
              Your link is ready. Share it to start receiving messages.
            </Notice>
          ) : null}
          {params.deleted === "1" ? <Notice tone="info">Message deleted.</Notice> : null}
          {!profile.acceptingMessages ? (
            <Callout className="flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-[46ch]">
                <span className="font-bold">Your inbox is paused.</span> New messages are turned
                away until you resume.
              </p>
              <PauseToggle accepting={false} />
            </Callout>
          ) : null}
        </div>

        {isFirstPage ? (
          <section aria-labelledby="share-heading" className="mt-8 border-y border-line py-5">
            <h2 id="share-heading" className="mb-2 text-[0.95rem] text-muted">
              Your link
            </h2>
            <CopyLink url={shareUrl} />
          </section>
        ) : null}

        {messages.length === 0 && isFirstPage ? (
          <div className="settle mt-12 max-w-[48ch]" style={{ "--i": 2 } as CSSProperties}>
            <p className="flex items-center gap-3 text-[0.95rem] text-muted">
              {/* Three slow pulses, then still: noticeable, but no endless motion on an
                  idle page. Static under reduced motion. */}
              <span aria-hidden="true" className="relative flex size-2.5">
                <span className="absolute inset-0 animate-[ripple_2.4s_var(--ease-out-soft)_3] rounded-full bg-mark" />
                <span className="relative size-2.5 rounded-full bg-mark" />
              </span>
              {profile.acceptingMessages ? "Waiting for your first message" : "Paused"}
            </p>
            <SectionHeading className="mt-4">Nothing here yet</SectionHeading>
            <p className="mt-2 text-muted">
              Post your link anywhere people can find it: your bio, a story, a group chat. New
              messages appear here, and only you can read them.
            </p>
          </div>
        ) : (
          <ol aria-label="Messages" className="mt-4 divide-y divide-line">
            {messages.map((message, index) => {
              const unreadMessage = message.readAt === null;
              return (
                <li key={message.id} className="settle" style={{ "--i": index } as CSSProperties}>
                  <Link
                    href={`/inbox/${message.id}`}
                    className="group relative block py-5 pr-2 pl-5 transition-colors duration-(--duration-quick) hover:bg-raised"
                  >
                    {/* Unread: an amber rule that draws in, plus bold text. */}
                    <span
                      aria-hidden="true"
                      className={cx(
                        "absolute top-5 bottom-5 left-0 w-1.5 origin-top rounded-full",
                        unreadMessage
                          ? "animate-grow-y bg-mark [animation-delay:calc(min(var(--i),8)*60ms+160ms)]"
                          : "bg-transparent",
                      )}
                    />
                    <span className="sr-only">
                      {unreadMessage ? "Unread message: " : "Message: "}
                    </span>
                    {/* Shares a name with the message page body, so opening a
                        message expands the row into it, and Back collapses it. */}
                    <ViewTransition name={`msg-${message.id}`} share="message-morph" default="none">
                      <span
                        className={cx(
                          "line-clamp-3 text-[1.08rem] whitespace-pre-line text-pretty break-words",
                          unreadMessage && "font-bold",
                        )}
                      >
                        {message.body}
                      </span>
                    </ViewTransition>
                    <time
                      dateTime={message.createdAt}
                      className="mt-2 block text-[0.9rem] text-muted"
                    >
                      {relativeTime(message.createdAt)}
                    </time>
                    <LinkPending />
                  </Link>
                </li>
              );
            })}
          </ol>
        )}

        {nextCursor || before ? (
          <nav aria-label="More messages" className="mt-8 flex gap-4">
            {before ? (
              <Link href="/inbox" className={buttonStyles.quiet}>
                Newest messages
              </Link>
            ) : null}
            {nextCursor ? (
              <Link
                href={`/inbox?before=${encodeURIComponent(encodeInboxCursor(nextCursor))}`}
                className={buttonStyles.quiet}
              >
                Older messages
              </Link>
            ) : null}
          </nav>
        ) : null}
      </PageShell>
    </>
  );
}
