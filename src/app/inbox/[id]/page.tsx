import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";

import { AppHeader, PageShell } from "@/components/site-header";
import { cx, mutedLinkStyles } from "@/components/ui";
import { DeleteMessage } from "@/features/messages/components/delete-message";
import { MarkRead } from "@/features/messages/components/mark-read";
import { countUnreadMessages, getInboxMessage } from "@/features/messages/queries";
import { messageIdSchema } from "@/features/messages/schemas";
import { requireProfile } from "@/features/profiles/queries";
import { relativeTime } from "@/lib/time";

export const metadata: Metadata = { title: "Message", robots: { index: false } };

export default async function MessagePage({ params }: PageProps<"/inbox/[id]">) {
  const { id } = await params;
  const { user } = await requireProfile(`/inbox/${encodeURIComponent(id)}`);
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

  return (
    <>
      <AppHeader unreadCount={unread} current="inbox" />
      <PageShell>
        {message.readAt === null ? <MarkRead id={message.id} /> : null}
        <Link href="/inbox" className={cx("text-[0.95rem]", mutedLinkStyles)}>
          Back to inbox
        </Link>
        <article className="mt-8">
          <h1 className="sr-only">Anonymous message</h1>
          {/* Rendered as text by React: never as HTML or Markdown. */}
          {/* Paired with the inbox row of the same name (see the inbox list). */}
          <ViewTransition name={`msg-${message.id}`} share="message-morph" default="none">
            <p className="max-w-[62ch] font-display text-[1.4rem] leading-[1.5] font-medium tracking-[-0.01em] whitespace-pre-line text-pretty break-words sm:text-[1.6rem]">
              {message.body}
            </p>
          </ViewTransition>
          <p className="mt-6 text-[0.95rem] text-muted">
            Received <time dateTime={message.createdAt}>{relativeTime(message.createdAt)}</time>.
            Sender not shown.
          </p>
        </article>
        <div className="mt-10 border-t border-line pt-6">
          <DeleteMessage id={message.id} />
        </div>
      </PageShell>
    </>
  );
}
