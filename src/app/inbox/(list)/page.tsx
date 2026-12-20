import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition, type CSSProperties } from "react";

import { LinkPending } from "@/components/link-pending";
import { CardBody, CardStrip, HintlyCard, Monogram } from "@/components/hintly-card";
import { AppHeader, PageShell, SiteFooter } from "@/components/site-header";
import { Callout, Notice, PageTitle, SectionHeading, buttonStyles, cx } from "@/components/ui";
import { countUnreadMessages, listInboxMessages } from "@/features/messages/queries";
import {
  type InboxCursor,
  encodeInboxCursor,
  parseInboxCursor,
} from "@/features/messages/inbox-cursor";
import { type InboxFilter, parseInboxFilter } from "@/features/messages/inbox-filter";
import { CopyLink } from "@/features/profiles/components/copy-link";
import { monogram } from "@/features/profiles/monogram";
import { PauseToggle } from "@/features/profiles/components/pause-toggle";
import { requireProfile } from "@/features/profiles/queries";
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
  "inline-flex min-h-11 items-center font-bold text-muted underline decoration-transparent decoration-2 underline-offset-[8px] transition-[color,text-decoration-color] duration-(--duration-base) hover:text-ink aria-[current=page]:text-ink aria-[current=page]:decoration-mark";

export default async function InboxPage({ searchParams }: PageProps<"/inbox">) {
  const { user, profile } = await requireProfile("/inbox");
  const params = await searchParams;
  // A missing or malformed cursor shows the first page.
  const before = parseInboxCursor(params.before);
  // Anything other than "unread" shows every message.
  const show = parseInboxFilter(params.show);

  const [{ messages, nextCursor }, unread] = await Promise.all([
    listInboxMessages(user.id, before, show),
    countUnreadMessages(user.id),
  ]);
  const shareUrl = `${getClientEnv().NEXT_PUBLIC_APP_URL}/u/${profile.username}`;
  const isFirstPage = !before;

  return (
    <>
      <AppHeader unreadCount={unread} current="inbox" wide />
      <PageShell width="wide">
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
          <section aria-labelledby="share-heading" className="mt-8">
            <HintlyCard>
              <CardStrip
                lead={<Monogram letter={monogram(profile.displayName, profile.username)} />}
              >
                <h2 id="share-heading" className="font-display text-[1.05rem] font-bold">
                  Your link
                </h2>
                <p className="text-[0.9rem] text-muted">Post it anywhere people can tap it.</p>
              </CardStrip>
              <CardBody tone="tint">
                <CopyLink url={shareUrl} />
              </CardBody>
            </HintlyCard>
          </section>
        ) : null}

        <section aria-labelledby="messages-heading" className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <SectionHeading id="messages-heading">Messages</SectionHeading>
            <nav aria-label="Filter messages" className="flex gap-5 text-[0.96rem]">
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

          {messages.length === 0 && isFirstPage && show === "unread" ? (
            <div className="settle mt-8 max-w-[48ch]" style={{ "--i": 2 } as CSSProperties}>
              <h3 className="font-display text-[1.25rem] font-bold">All caught up</h3>
              <p className="mt-2 text-muted">
                Nothing new right now.{" "}
                <Link href={inboxHref("all")} className={buttonStyles.link}>
                  Show all
                </Link>
              </p>
            </div>
          ) : messages.length === 0 && isFirstPage ? (
            <div className="settle mt-8 max-w-[48ch]" style={{ "--i": 2 } as CSSProperties}>
              <p className="flex items-center gap-3 text-[0.95rem] text-muted">
                <span aria-hidden="true" className="size-2.5 rounded-full bg-mark" />
                {profile.acceptingMessages ? "Waiting for your first message" : "Paused"}
              </p>
              <h3 className="mt-4 font-display text-[1.25rem] font-bold">Nothing here yet</h3>
              <p className="mt-2 text-muted">
                Post your link in your bio, a story or a group chat.
              </p>
            </div>
          ) : (
            <ol aria-label="Messages" className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {messages.map((message, index) => {
                const unreadMessage = message.readAt === null;
                return (
                  <li
                    key={message.id}
                    className="settle flex"
                    style={{ "--i": index } as CSSProperties}
                  >
                    <Link
                      href={`/inbox/${message.id}`}
                      className="group relative flex w-full rounded-card outline-offset-4 focus-visible:outline-3 focus-visible:outline-mark-ink"
                    >
                      {/* First, so the link is announced as a message before its time. */}
                      <span className="sr-only">
                        {unreadMessage ? "Unread message: " : "Message: "}
                      </span>
                      <HintlyCard className="w-full transition-[translate,box-shadow] duration-(--duration-quick) group-hover:shadow-[0_6px_0_0_rgb(27_25_21/0.14)] motion-safe:group-hover:-translate-y-0.5">
                        <CardStrip
                          className="py-3"
                          aside={
                            <time
                              dateTime={message.createdAt}
                              className="text-[0.88rem] text-muted"
                            >
                              {relativeTime(message.createdAt)}
                            </time>
                          }
                        >
                          {unreadMessage ? (
                            <span
                              aria-hidden="true"
                              className="inline-flex items-center rounded-full bg-mark px-2.5 py-0.5 text-[0.8rem] font-bold text-on-mark"
                            >
                              New
                            </span>
                          ) : (
                            <span aria-hidden="true" className="text-[0.88rem] text-muted">
                              Opened
                            </span>
                          )}
                        </CardStrip>
                        <CardBody tone={unreadMessage ? "mark" : "plain"} className="min-h-28">
                          {/* Shares a name with the message page body, so opening a
                            message expands the card into it, and Back collapses it. */}
                          <ViewTransition
                            name={`msg-${message.id}`}
                            share="message-morph"
                            default="none"
                          >
                            <span
                              className={cx(
                                "line-clamp-4 font-display text-[1.12rem] leading-snug whitespace-pre-line text-pretty break-words [overflow-wrap:anywhere]",
                                unreadMessage ? "font-bold" : "font-medium",
                              )}
                            >
                              {message.body}
                            </span>
                          </ViewTransition>
                        </CardBody>
                      </HintlyCard>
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
