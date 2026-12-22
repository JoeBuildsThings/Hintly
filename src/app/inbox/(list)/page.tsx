import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { LinkPending } from "@/components/link-pending";
import { AppHeader, PageShell, SiteFooter } from "@/components/site-header";
import { Callout, Notice, PageTitle, buttonStyles } from "@/components/ui";
import { requireUser } from "@/features/auth/session";
import { Sheet } from "@/features/messages/components/note";
import {
  type InboxCursor,
  encodeInboxCursor,
  parseInboxCursor,
} from "@/features/messages/inbox-cursor";
import { type InboxFilter, parseInboxFilter } from "@/features/messages/inbox-filter";
import { noteType } from "@/features/messages/note/type";
import { countUnreadMessages, listInboxMessages } from "@/features/messages/queries";
import { CopyLink } from "@/features/profiles/components/copy-link";
import { PauseToggle } from "@/features/profiles/components/pause-toggle";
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

const filterTab =
  "inline-flex min-h-11 items-center gap-1.5 font-bold text-muted underline decoration-transparent decoration-2 underline-offset-[8px] transition-[color,text-decoration-color] duration-(--duration-quick) hover:text-ink aria-[current=page]:text-ink aria-[current=page]:decoration-mark";

/** Largest type on a note in the list, in cqi. */
const LIST_TEXT_MAX = 11.5;
/** The first screenful is loaded ahead, so opening one of these is instant. */
const PRELOADED = 6;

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
  const isFirstPage = !before;

  return (
    <>
      <AppHeader unreadCount={unread} current="inbox" wide />
      <PageShell width="wide">
        <div className="flex flex-wrap items-center justify-between gap-x-6">
          <PageTitle>Inbox</PageTitle>
          <nav aria-label="Filter messages" className="flex gap-5 text-[1rem]">
            <Link
              href={inboxHref("all")}
              aria-current={show === "all" ? "page" : undefined}
              className={filterTab}
            >
              All
            </Link>
            <Link
              href={inboxHref("unread")}
              aria-current={show === "unread" ? "page" : undefined}
              className={filterTab}
            >
              Unread
            </Link>
          </nav>
        </div>

        {isFirstPage ? (
          <section aria-labelledby="share-heading" className="mt-3">
            <h2 id="share-heading" className="sr-only">
              Your link
            </h2>
            <CopyLink url={shareUrl} />
          </section>
        ) : null}

        <div className="mt-6 space-y-4 empty:hidden">
          {params.welcome === "1" ? <Notice tone="success">Your link is ready.</Notice> : null}
          {params.deleted === "1" ? <Notice tone="info">Message deleted.</Notice> : null}
          {!profile.acceptingMessages ? (
            <Callout className="flex flex-wrap items-center justify-between gap-4">
              <p className="font-bold">Your inbox is paused.</p>
              <PauseToggle accepting={false} />
            </Callout>
          ) : null}
        </div>

        <section aria-labelledby="messages-heading" className="mt-8">
          <h2 id="messages-heading" className="sr-only">
            Messages
          </h2>
          {messages.length === 0 && isFirstPage ? (
            show === "unread" ? (
              <div className="mt-12">
                <h3 className="font-display text-[1.6rem] font-bold">All caught up</h3>
                <p className="mt-2">
                  <Link href={inboxHref("all")} className={buttonStyles.link}>
                    Show all
                  </Link>
                </p>
              </div>
            ) : (
              <div className="mt-12">
                <h3 className="font-display text-[1.6rem] font-bold">No messages yet</h3>
                <p className="mt-1 text-muted">Share your link.</p>
              </div>
            )
          ) : (
            <ol
              aria-label="Messages"
              className="grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-3"
            >
              {messages.map((message, index) => {
                const isNew = message.readAt === null;
                return (
                  <li key={message.id}>
                    <Link
                      href={`/inbox/${message.id}`}
                      prefetch={index < PRELOADED ? true : null}
                      className="note-pick relative block outline-offset-6 focus-visible:outline-3 focus-visible:outline-mark-ink"
                    >
                      {/* First, so the link is announced as a message before its words. */}
                      <span className="sr-only">{isNew ? "New message: " : "Message: "}</span>
                      <Sheet
                        seed={message.id}
                        paper={isNew ? "amber" : "white"}
                        className="note-small"
                      >
                        <span
                          className="note-text line-clamp-4"
                          style={{
                            fontSize: `max(${Math.min(noteType(message.body).size, LIST_TEXT_MAX)}cqi, 1.05rem)`,
                          }}
                        >
                          {message.body}
                        </span>
                        <p className="note-line mt-auto flex gap-2">
                          {isNew ? <b aria-hidden="true">New</b> : null}
                          <time dateTime={message.createdAt}>
                            {relativeTime(message.createdAt)}
                          </time>
                        </p>
                      </Sheet>
                      {/* Below the torn edge, where the bar can be seen. */}
                      <span className="absolute inset-x-0 -bottom-3 h-0.5">
                        <LinkPending />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}

          {nextCursor || before ? (
            <nav aria-label="More messages" className="mt-10 flex gap-4">
              {before ? (
                <Link href={inboxHref(show)} className={buttonStyles.quiet}>
                  Newest messages
                </Link>
              ) : null}
              {nextCursor ? (
                <Link href={inboxHref(show, nextCursor)} className={buttonStyles.quiet}>
                  Older messages
                </Link>
              ) : null}
            </nav>
          ) : null}
        </section>
      </PageShell>
      <SiteFooter wide />
    </>
  );
}
