import type { Metadata } from "next";

import { AppHeader, PageShell, PublicHeader, SiteFooter } from "@/components/site-header";
import { PageTitle } from "@/components/ui";
import { DeleteAccountForm } from "@/features/auth/components/delete-account-form";
import { type CurrentUser, requireUser } from "@/features/auth/session";
import { countUnreadMessages } from "@/features/messages/queries";
import { CopyLink } from "@/features/profiles/components/copy-link";
import { DisplayNameForm } from "@/features/profiles/components/display-name-form";
import { PauseToggle } from "@/features/profiles/components/pause-toggle";
import { getOwnProfile } from "@/features/profiles/queries";
import { getClientEnv } from "@/lib/env/client";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-4 border-t border-line py-8 sm:grid-cols-[12rem_1fr]"
    >
      <h2 id={id} className="font-display text-[1.2rem] font-bold tracking-[-0.015em]">
        {title}
      </h2>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}

function AccountSection({ user }: { user: CurrentUser }) {
  return (
    <Section id="account-heading" title="Account">
      <p>
        Signed in as <span className="font-bold break-all">{user.email ?? "your account"}</span>.
      </p>
      <DeleteAccountForm />
    </Section>
  );
}

/*
 * Someone who has not chosen a username yet gets only the Account section,
 * so they can still delete the account they signed up for.
 */
function SettingsWithoutProfile({ user }: { user: CurrentUser }) {
  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <PageShell>
        <PageTitle>Settings</PageTitle>
        <div className="mt-8">
          <AccountSection user={user} />
        </div>
      </PageShell>
      <SiteFooter />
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
        <div className="mt-8">
          <Section id="link-heading" title="Your link">
            <CopyLink url={shareUrl} />
            <p className="text-[0.95rem] text-muted">@{profile.username} is permanent</p>
          </Section>

          <Section id="pause-heading" title="Incoming messages">
            {/* Keyed on the state, so the new status rises in after a change. */}
            <p key={String(profile.acceptingMessages)} className="enter flex items-start gap-3">
              <span
                aria-hidden="true"
                className={
                  profile.acceptingMessages
                    ? "mt-[0.55em] size-2.5 shrink-0 rounded-full bg-mark"
                    : "mt-[0.55em] size-2.5 shrink-0 rounded-full border-2 border-edge"
                }
              />
              <span>{profile.acceptingMessages ? "Open to new messages" : "Paused"}</span>
            </p>
            <PauseToggle accepting={profile.acceptingMessages} />
          </Section>

          <Section id="name-heading" title="Public page">
            <DisplayNameForm current={profile.displayName} />
          </Section>

          <AccountSection user={user} />
        </div>
      </PageShell>
      <SiteFooter />
    </>
  );
}
