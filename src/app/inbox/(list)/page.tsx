import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { LinkPending } from "@/components/link-pending";
import { AppHeader, PageShell } from "@/components/site-header";
import { Toast, buttonStyles, cx, largeButton } from "@/components/ui";
import { requireUser } from "@/features/auth/session";
import { InboxTop } from "@/features/messages/components/inbox-top";
import { Sheet } from "@/features/messages/components/note";
import {
  type InboxCursor,
  encodeInboxCursor,
  parseInboxCursor,
} from "@/features/messages/inbox-cursor";
import { type InboxFilter, parseInboxFilter } from "@/features/messages/inbox-filter";
import { countUnreadMessages, listInboxMessages } from "@/features/messages/queries";
import { CopyLinkButton } from "@/features/profiles/components/copy-link";
import { ResumeRow } from "@/features/profiles/components/accepting";
import { getOwnProfile } from "@/features/profiles/queries";
import { getClientEnv } from "@/lib/env/client";
import { relativeTime } from "@/lib/time";

export const metadata: Metadata = { title: "Inbox", robots: { index: false } };

/** Inbox address for a filter and, optionally, an older page. */
function inboxHref(show: InboxFilter, before?: InboxCursor | null): string {
  const query = new URLSearchParams();
  if (show === "unread") query.set("show", "unread");
  if (before) query.set("before", encodeInboxCursor(before));
  const search = query.toString();
  return search ? `/inbox?${search}` : "/inbox";
}

/** The first screenful is loaded ahead, so opening one of these is instant. */
const PRELOADED = 6;

function EmptyInbox({ title, shareUrl }: { title: string; shareUrl?: string }) {
  return (
    <div className="mt-16">
      <h2 className="font-display text-[1.6rem] leading-tight font-bold tracking-[-0.025em]">
        {title}
      </h2>
      {shareUrl ? (
        <>
          <p className="mt-2 font-mono text-[0.95rem] tracking-[-0.04em] text-muted [overflow-wrap:anywhere]">
            {shareUrl.replace(/^https?:\/\//, "")}
          </p>
          <CopyLinkButton
            url={shareUrl}
            variant="primary"
            className={cx(largeButton, "mt-7 sm:w-auto sm:px-10")}
          />
        </>
      ) : null}
    </div>
  );
}

export default async function InboxPage({ searchParams }: PageProps<"/inbox">) {
  const user = await requireUser("/inbox");
  const params = await searchParams;
  // A missing or malformed cursor shows the first page.
  const before = parseInboxCursor(params.before);
  // Anything other than "unread" shows every message.
  const show = parseInboxFilter(params.show);

  // Asked together, not in turn: each question is a trip to the database.
  const [profile, { messages, nextCursor }, unread] = await Promise.all([
    getOwnProfile(user.id),
    listInboxMessages(user.id, before, show),
    countUnreadMessages(user.id),
  ]);
  if (!profile) {
    redirect("/onboarding");
  }
  const shareUrl = `${getClientEnv().NEXT_PUBLIC_APP_URL}/u/${profile.username}`;
  const empty = messages.length === 0;
  const emptyTitle =
    show === "unread" ? "No unread messages" : before ? "No older messages" : "No messages yet";
  // With nothing in it, the one thing to do is share the link, unless it is paused.
  const share = empty && show === "all" && !before && profile.acceptingMessages;

  return (
    <>
      <AppHeader unreadCount={unread} current="inbox" />
      <PageShell width="list">
        {/* An open, empty inbox has the same button as its main action. */}
        <InboxTop action={share ? null : <CopyLinkButton url={shareUrl} />} />
        {profile.acceptingMessages ? null : <ResumeRow />}

        {empty ? <EmptyInbox title={emptyTitle} shareUrl={share ? shareUrl : undefined} /> : null}

        {empty ? null : (
          <ol aria-label="Messages" className="mt-5 grid gap-1.5">
            {messages.map((message, index) => {
              const isNew = message.readAt === null;
              const words = (
                <>
                  {/* First, so the link is announced as a message before its words. */}
                  <span className="sr-only">{isNew ? "New message: " : "Message: "}</span>
                  <span className="row-text">{message.body}</span>
                  <time dateTime={message.createdAt} className="row-meta">
                    {relativeTime(message.createdAt)}
                  </time>
                </>
              );
              return (
                <li key={message.id}>
                  <Link
                    href={`/inbox/${message.id}`}
                    prefetch={index < PRELOADED ? true : null}
                    className="row press"
                  >
                    {isNew ? (
                      <Sheet seed={message.id}>{words}</Sheet>
                    ) : (
                      <span className="row-plain">{words}</span>
                    )}
                    <LinkPending />
                  </Link>
                </li>
              );
            })}
          </ol>
        )}

        {nextCursor || before ? (
          <nav aria-label="More messages" className="mt-8 flex gap-3">
            {before ? (
              <Link href={inboxHref(show)} className={buttonStyles.quiet}>
                Newest
              </Link>
            ) : null}
            {nextCursor ? (
              <Link href={inboxHref(show, nextCursor)} className={buttonStyles.quiet}>
                Older
              </Link>
            ) : null}
          </nav>
        ) : null}
        {params.welcome === "1" ? <Toast>Your link is ready</Toast> : null}
        {params.deleted === "1" ? <Toast>Message deleted</Toast> : null}
      </PageShell>
    </>
  );
}
