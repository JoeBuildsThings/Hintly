import { NotFoundView } from "@/components/not-found-view";
import { AppHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui";
import { countUnreadMessages } from "@/features/messages/queries";
import { requireProfile } from "@/features/profiles/queries";

/*
 * Reached only after the message page has confirmed a signed-in, onboarded
 * user (requireProfile runs before notFound), so this never stands in for a
 * sign-in prompt. It covers a malformed id, a deleted message and another
 * recipient's message alike: RLS makes those indistinguishable, and so does
 * the copy.
 */
export default async function MessageNotFound() {
  const { user } = await requireProfile("/inbox");
  const unread = await countUnreadMessages(user.id);

  return (
    <>
      <AppHeader unreadCount={unread} current="inbox" />
      <NotFoundView
        title="This message isn&rsquo;t in your inbox"
        actions={<ButtonLink href="/inbox">Back to inbox</ButtonLink>}
      >
        It may have been deleted, or the link may be incomplete.
      </NotFoundView>
    </>
  );
}
