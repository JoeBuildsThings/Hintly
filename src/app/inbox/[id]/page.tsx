import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";

import { AppHeader, PageShell, SiteFooter } from "@/components/site-header";
import { cx, mutedLinkStyles } from "@/components/ui";
import { DeleteMessage } from "@/features/messages/components/delete-message";
import { ShareStory } from "@/features/messages/components/share-story";
import { Logo } from "@/components/brand/logo";
import { MarkRead } from "@/features/messages/components/mark-read";
import { countUnreadMessages, getInboxMessage } from "@/features/messages/queries";
import { messageIdSchema } from "@/features/messages/schemas";
import { requireProfile } from "@/features/profiles/queries";
import { getClientEnv } from "@/lib/env/client";
import { relativeTime } from "@/lib/time";

export const metadata: Metadata = { title: "Message", robots: { index: false } };

export default async function MessagePage({ params }: PageProps<"/inbox/[id]">) {
  const { id } = await params;
  const { user, profile } = await requireProfile(`/inbox/${encodeURIComponent(id)}`);
  const parsed = messageIdSchema.safeParse(id);
  if (!parsed.success) {
    notFound();
  }

  // RLS returns nothing for another recipient's message, so this is a 404.
  const [message, unread] = await Promise.all([
    getInboxMessage(parsed.data),
    countUnreadMessages(user.id),
  ]);
  if (!message) {
    notFound();
  }
  // The owner's own link, shown without the scheme so it reads like an address.
  const link = `${new URL(getClientEnv().NEXT_PUBLIC_APP_URL).host}/u/${profile.username}`;

  return (
    <>
      <AppHeader unreadCount={unread} current="inbox" />
      <PageShell>
        {message.readAt === null ? <MarkRead id={message.id} /> : null}
        <Link href="/inbox" className={cx("text-[0.95rem]", mutedLinkStyles)}>
          Back to inbox
        </Link>
        {/* The message is the moment of the page: a note on its own sheet,
            with the amber fold mark from the logo along its edge. */}
        <article className="settle relative mt-6 overflow-hidden rounded-2xl border border-line bg-raised px-6 py-7 shadow-[0_1px_0_rgb(0_0_0/0.03),0_12px_32px_-20px_rgb(0_0_0/0.25)] sm:px-10 sm:py-10 dark:shadow-none">
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-0 left-0 w-[3px] origin-top animate-grow-y bg-mark [animation-delay:160ms]"
          />
          <h1 className="sr-only">Anonymous message</h1>
          {/* Rendered as text by React: never as HTML or Markdown. */}
          {/* Paired with the inbox row of the same name (see the inbox list). */}
          <ViewTransition name={`msg-${message.id}`} share="message-morph" default="none">
            <p className="max-w-[62ch] font-display text-[1.45rem] leading-[1.45] font-medium tracking-[-0.01em] whitespace-pre-line text-pretty break-words sm:text-[1.75rem]">
              {message.body}
            </p>
          </ViewTransition>
          <p className="mt-6 text-[0.92rem] text-muted">
            <time dateTime={message.createdAt}>{relativeTime(message.createdAt)}</time>
          </p>
          {/* Screenshots of this card carry the mark and the owner's link. */}
          <p className="mt-6 flex items-center gap-3 border-t border-line pt-4 text-[0.88rem] text-muted">
            <Logo variant="symbol" className="h-5 w-auto shrink-0 text-ink" />
            <span className="font-display [overflow-wrap:anywhere]">{link}</span>
          </p>
        </article>
        <div className="mt-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <ShareStory body={message.body} link={link} />
          <DeleteMessage id={message.id} />
        </div>
      </PageShell>
      <SiteFooter />
    </>
  );
}
