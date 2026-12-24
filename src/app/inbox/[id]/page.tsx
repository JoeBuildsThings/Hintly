import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { AppHeader, PageShell } from "@/components/site-header";
import { requireUser } from "@/features/auth/session";
import { MarkRead } from "@/features/messages/components/mark-read";
import { MessageView } from "@/features/messages/components/message-view";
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
      <PageShell fill footer={false}>
        {message.readAt === null ? <MarkRead id={message.id} /> : null}
        <MessageView
          id={message.id}
          body={message.body}
          sentAt={message.createdAt}
          sentAgo={relativeTime(message.createdAt)}
          username={profile.username}
          displayName={profile.displayName}
          shareUrl={`${getClientEnv().NEXT_PUBLIC_APP_URL}/u/${profile.username}`}
        />
      </PageShell>
    </>
  );
}
