import type { Metadata } from "next";
import Link from "next/link";

import { AppHeader, PageShell } from "@/components/site-header";
import { Notice, PageTitle, buttonStyles } from "@/components/ui";
import { countUnreadMessages, listInboxMessages } from "@/features/messages/queries";
import { inboxCursorSchema } from "@/features/messages/schemas";
import { CopyLink } from "@/features/profiles/components/copy-link";
import { PauseToggle } from "@/features/profiles/components/pause-toggle";
import { requireProfile } from "@/features/profiles/queries";
import { getClientEnv } from "@/lib/env/client";
import { relativeTime } from "@/lib/time";

export const metadata: Metadata = { title: "Inbox", robots: { index: false } };

export default async function InboxPage({ searchParams }: PageProps<"/inbox">) {
  const { user, profile } = await requireProfile("/inbox");
  const params = await searchParams;
  const cursor = inboxCursorSchema.safeParse(params.before);
  const before = cursor.success ? cursor.data : undefined;

  const [{ messages, nextCursor }, unread] = await Promise.all([
    listInboxMessages(user.id, before),
    countUnreadMessages(user.id),
  ]);
  const shareUrl = `${getClientEnv().NEXT_PUBLIC_APP_URL}/u/${profile.username}`;
  const isFirstPage = !before;

  return (
    <>
      <AppHeader unreadCount={unread} />
      <PageShell>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageTitle>Inbox</PageTitle>
          {isFirstPage ? (
            <p className="text-muted">{unread === 0 ? "No unread messages" : `${unread} unread`}</p>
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
            <div className="flex flex-wrap items-center justify-between gap-4 border-l-4 border-mark py-1 pl-4">
              <p className="max-w-[46ch]">
                <span className="font-bold">Your inbox is paused.</span> New messages are turned
                away until you resume.
              </p>
              <PauseToggle accepting={false} />
            </div>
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
          <div className="mt-12 max-w-[48ch]">
            <h2 className="font-display text-[1.5rem] font-bold tracking-[-0.02em]">
              Nothing here yet
            </h2>
            <p className="mt-2 text-muted">
              Post your link anywhere people can find it: your bio, a story, a group chat. New
              messages appear here, and only you can read them.
            </p>
          </div>
        ) : (
          <ol aria-label="Messages" className="mt-4 divide-y divide-line">
            {messages.map((message) => {
              const unreadMessage = message.readAt === null;
              return (
                <li key={message.id}>
                  <Link
                    href={`/inbox/${message.id}`}
                    className="group relative block py-5 pl-5 hover:bg-line/25"
                  >
                    <span
                      aria-hidden="true"
                      className={
                        unreadMessage
                          ? "absolute top-5 bottom-5 left-0 w-1.5 rounded-full bg-mark"
                          : "absolute top-5 bottom-5 left-0 w-1.5 rounded-full bg-transparent"
                      }
                    />
                    <span className="sr-only">
                      {unreadMessage ? "Unread message: " : "Message: "}
                    </span>
                    <span
                      className={`line-clamp-3 text-[1.08rem] whitespace-pre-line text-pretty ${unreadMessage ? "font-bold" : ""}`}
                    >
                      {message.body}
                    </span>
                    <time
                      dateTime={message.createdAt}
                      className="mt-2 block text-[0.9rem] text-muted"
                    >
                      {relativeTime(message.createdAt)}
                    </time>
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
                href={`/inbox?before=${encodeURIComponent(nextCursor)}`}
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
