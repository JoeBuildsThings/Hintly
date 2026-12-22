import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Stage } from "@/components/hintly-card";
import { AppHeader, PageShell, SiteFooter, frameWidth } from "@/components/site-header";
import { cx, mutedLinkStyles } from "@/components/ui";
import { DeleteMessage } from "@/features/messages/components/delete-message";
import { MarkRead } from "@/features/messages/components/mark-read";
import { MessageNote } from "@/features/messages/components/message-note";
import { countUnreadMessages, getInboxMessage } from "@/features/messages/queries";
import { messageIdSchema } from "@/features/messages/schemas";
import { monogram } from "@/features/profiles/monogram";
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
  const linkHost = new URL(getClientEnv().NEXT_PUBLIC_APP_URL).host;
  // Unread until now: it arrived sealed, so it unfolds as it opens.
  const sealed = message.readAt === null;

  return (
    <>
      <AppHeader unreadCount={unread} current="inbox" wide />
      <PageShell width="stage">
        {sealed ? <MarkRead id={message.id} /> : null}
        <div className={cx(frameWidth.wide, "mb-3 flex items-center justify-between gap-4")}>
          <Link
            href="/inbox"
            className={cx("inline-flex min-h-11 items-center text-[0.95rem]", mutedLinkStyles)}
          >
            Back to inbox
          </Link>
          <time dateTime={message.createdAt} className="text-[0.92rem] text-muted">
            {relativeTime(message.createdAt)}
          </time>
        </div>
        <Stage as="div">
          <MessageNote
            id={message.id}
            body={message.body}
            username={profile.username}
            linkHost={linkHost}
            initial={monogram(profile.displayName, profile.username)}
            sealed={sealed}
          />
          <div className="note-frame mt-6">
            <DeleteMessage id={message.id} />
          </div>
        </Stage>
      </PageShell>
      <SiteFooter wide />
    </>
  );
}
