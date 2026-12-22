import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AppHeader, PageShell } from "@/components/site-header";
import { cx, mutedLinkStyles } from "@/components/ui";
import { requireUser } from "@/features/auth/session";
import { DeleteMessage } from "@/features/messages/components/delete-message";
import { MarkRead } from "@/features/messages/components/mark-read";
import { MessageNote } from "@/features/messages/components/message-note";
import { countUnreadMessages, getInboxMessage } from "@/features/messages/queries";
import { messageIdSchema } from "@/features/messages/schemas";
import { getOwnProfile } from "@/features/profiles/queries";
import { getClientEnv } from "@/lib/env/client";
import { relativeTime } from "@/lib/time";

export const metadata: Metadata = { title: "Message", robots: { index: false } };

export default async function MessagePage({ params }: PageProps<"/inbox/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/inbox/${encodeURIComponent(id)}`);
  const parsed = messageIdSchema.safeParse(id);

  // Asked together, not in turn: each question is a trip to the database.
  // RLS returns nothing for another recipient's message, so that is a 404.
  const [profile, message, unread] = await Promise.all([
    getOwnProfile(user.id),
    parsed.success ? getInboxMessage(parsed.data) : null,
    countUnreadMessages(user.id),
  ]);
  if (!profile) {
    redirect("/onboarding");
  }
  if (!message) {
    notFound();
  }

  return (
    <>
      <AppHeader unreadCount={unread} current="inbox" />
      <PageShell>
        {message.readAt === null ? <MarkRead id={message.id} /> : null}
        <div className="note-frame">
          <div className="mb-2 flex items-center justify-between gap-4 text-[0.95rem]">
            <Link
              href="/inbox"
              className={cx("inline-flex min-h-11 items-center", mutedLinkStyles)}
            >
              Back
            </Link>
            <time dateTime={message.createdAt} className="text-muted">
              {relativeTime(message.createdAt)}
            </time>
          </div>
          <MessageNote
            id={message.id}
            body={message.body}
            username={profile.username}
            // The owner's own link, without the scheme so it reads like an address.
            linkHost={new URL(getClientEnv().NEXT_PUBLIC_APP_URL).host}
          />
          <div className="mt-6 flex justify-center">
            <DeleteMessage id={message.id} />
          </div>
        </div>
      </PageShell>
    </>
  );
}
