import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AppHeader, PageShell, PublicHeader } from "@/components/site-header";
import { SubmitButton } from "@/components/submit-button";
import { PageTitle } from "@/components/ui";
import { signOut } from "@/features/auth/actions";
import { DeleteAccountForm } from "@/features/auth/components/delete-account-form";
import { type CurrentUser, requireUser } from "@/features/auth/session";
import { countUnreadMessages } from "@/features/messages/queries";
import { AcceptingSwitch } from "@/features/profiles/components/accepting";
import { CopyLinkRow } from "@/features/profiles/components/copy-link";
import { DisplayNameForm } from "@/features/profiles/components/display-name-form";
import { getOwnProfile } from "@/features/profiles/queries";
import { getClientEnv } from "@/lib/env/client";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };

/** One list of rows. A row that does one thing is that control, edge to edge. */
function Rows({ children }: { children: ReactNode }) {
  return <div className="mt-6 divide-y divide-line border-y border-line">{children}</div>;
}

function AccountRows({ user }: { user: CurrentUser }) {
  const [name, host] = (user.email ?? "Your account").split("@");
  return (
    <>
      <div className="flex min-h-16 items-center justify-between gap-4 py-2.5">
        <span className="min-w-0 text-muted [overflow-wrap:anywhere]">
          {name}
          {host ? (
            <>
              @<wbr />
              {host}
            </>
          ) : null}
        </span>
        <form action={signOut}>
          <SubmitButton variant="quiet" pendingLabel="Signing out">
            Sign out
          </SubmitButton>
        </form>
      </div>
      <DeleteAccountForm />
    </>
  );
}

/*
 * Someone who has not chosen a username yet gets only the account rows, so
 * they can still delete the account they signed up for.
 */
function SettingsWithoutProfile({ user }: { user: CurrentUser }) {
  return (
    <>
      <PublicHeader />
      <PageShell>
        <PageTitle>Settings</PageTitle>
        <Rows>
          <AccountRows user={user} />
        </Rows>
      </PageShell>
    </>
  );
}

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const profile = await getOwnProfile(user.id);
  if (!profile) {
    return <SettingsWithoutProfile user={user} />;
  }
  const unread = await countUnreadMessages(user.id);
  const shareUrl = `${getClientEnv().NEXT_PUBLIC_APP_URL}/u/${profile.username}`;

  return (
    <>
      <AppHeader unreadCount={unread} current="settings" />
      <PageShell>
        <PageTitle>Settings</PageTitle>
        <Rows>
          <CopyLinkRow
            url={shareUrl}
            className="flex min-h-16 w-full items-center justify-between gap-4 py-3 text-left"
          />
          <AcceptingSwitch accepting={profile.acceptingMessages} />
          <div className="pt-4 pb-1">
            <DisplayNameForm current={profile.displayName} />
          </div>
          <AccountRows user={user} />
        </Rows>
      </PageShell>
    </>
  );
}
