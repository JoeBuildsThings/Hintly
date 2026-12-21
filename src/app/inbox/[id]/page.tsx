import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";

import { Logo } from "@/components/brand/logo";
import { CardBody, CardStrip, HintlyCard, Monogram, Stage } from "@/components/hintly-card";
import { AppHeader, PageShell, SiteFooter, frameWidth } from "@/components/site-header";
import { cx, mutedLinkStyles } from "@/components/ui";
import { DeleteMessage } from "@/features/messages/components/delete-message";
import { MarkRead } from "@/features/messages/components/mark-read";
import { ShareStory } from "@/features/messages/components/share-story";
import { Unseal } from "@/features/messages/components/unseal";
import { type MessageSize, messageSize } from "@/features/messages/message-size";
import { countUnreadMessages, getInboxMessage } from "@/features/messages/queries";
import { messageIdSchema } from "@/features/messages/schemas";
import { monogram } from "@/features/profiles/monogram";
import { DEFAULT_PROMPT } from "@/features/profiles/prompt";
import { requireProfile } from "@/features/profiles/queries";
import { getClientEnv } from "@/lib/env/client";
import { relativeTime } from "@/lib/time";

/** Type for each message length: a one-liner fills the card. */
const bodyType: Record<MessageSize, string> = {
  xl: "text-[2rem] leading-[1.1] font-bold tracking-[-0.03em] sm:text-[2.6rem]",
  lg: "text-[1.6rem] leading-[1.2] font-bold tracking-[-0.02em] sm:text-[2rem]",
  md: "text-[1.3rem] leading-[1.35] font-semibold tracking-[-0.01em] sm:text-[1.5rem]",
  sm: "text-[1.08rem] leading-[1.5] font-medium sm:text-[1.18rem]",
};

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
  const link = `${linkHost}/u/${profile.username}`;

  const initial = monogram(profile.displayName, profile.username);
  // Unread until now: it arrived sealed, so it unfolds as it opens.
  const sealed = message.readAt === null;

  return (
    <>
      <AppHeader unreadCount={unread} current="inbox" wide />
      <PageShell width="stage">
        {sealed ? <MarkRead id={message.id} /> : null}
        <div className={cx(frameWidth.wide, "mb-3")}>
          <Link
            href="/inbox"
            className={cx("inline-flex min-h-11 items-center text-[0.95rem]", mutedLinkStyles)}
          >
            Back to inbox
          </Link>
        </div>
        <Stage as="div">
          <div className="mx-auto w-full max-w-[36rem]">
            {/* Screenshot-ready: the owner's strip, the message on amber, and
                a stamp with the mark and the owner's link. */}
            <HintlyCard as="article" className="settle">
              <h1 className="sr-only">Anonymous message</h1>
              <CardStrip
                lead={<Monogram letter={initial} />}
                aside={
                  <time
                    dateTime={message.createdAt}
                    className="hidden text-[0.88rem] text-muted sm:block"
                  >
                    {relativeTime(message.createdAt)}
                  </time>
                }
              >
                <p className="font-display text-[0.98rem] leading-tight font-bold [overflow-wrap:anywhere]">
                  @{profile.username}
                </p>
                <p className="mt-0.5 font-display text-[1.12rem] leading-snug font-bold tracking-[-0.01em] text-balance">
                  {DEFAULT_PROMPT}
                </p>
              </CardStrip>
              <Unseal sealed={sealed}>
                <CardBody tone="mark" className="px-6 pt-7 pb-5 sm:px-8 sm:pt-9 sm:pb-6">
                  {/* Rendered as text by React: never as HTML or Markdown. */}
                  {/* Paired with the inbox card of the same name (see the inbox list). */}
                  <ViewTransition name={`msg-${message.id}`} share="message-morph" default="none">
                    <p
                      className={cx(
                        "font-display whitespace-pre-line text-pretty break-words [overflow-wrap:anywhere]",
                        bodyType[messageSize(message.body)],
                      )}
                    >
                      {message.body}
                    </p>
                  </ViewTransition>
                  <footer className="mt-8 flex items-center gap-3 border-t border-on-mark/15 pt-4 text-[0.88rem]">
                    <Logo variant="symbol" tone="mono" className="h-5 w-auto shrink-0" />
                    {/* Breaks after "/u/" before it breaks inside the name. */}
                    <span className="min-w-0 font-display [overflow-wrap:anywhere]">
                      {linkHost}/u/
                      <wbr />
                      {profile.username}
                    </span>
                    {/* On phones the strip is too narrow for the time. */}
                    <time
                      dateTime={message.createdAt}
                      className="ml-auto shrink-0 font-display sm:hidden"
                    >
                      {relativeTime(message.createdAt)}
                    </time>
                  </footer>
                </CardBody>
              </Unseal>
            </HintlyCard>
            <div className="mt-8 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
              <ShareStory
                body={message.body}
                link={link}
                username={profile.username}
                initial={initial}
              />
              <DeleteMessage id={message.id} />
            </div>
          </div>
        </Stage>
      </PageShell>
      <SiteFooter wide />
    </>
  );
}
