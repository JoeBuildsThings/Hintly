import Link from "next/link";

import { signOut } from "@/features/auth/actions";

import { buttonStyles } from "./ui";

function Wordmark() {
  return (
    <Link
      href="/"
      className="font-display text-[1.45rem] font-extrabold tracking-[-0.04em] lowercase"
    >
      hintly
    </Link>
  );
}

/** Header for visitors and auth pages. */
export function PublicHeader({
  showAuthLinks = true,
  quietCta = false,
}: {
  showAuthLinks?: boolean;
  /** Use on pages whose own primary action should stand out, such as the send page. */
  quietCta?: boolean;
}) {
  return (
    <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 py-5 sm:px-8">
      <Wordmark />
      {showAuthLinks ? (
        <nav aria-label="Account" className="flex items-center gap-5 text-[0.98rem]">
          <Link href="/login" className="font-bold hover:underline">
            Sign in
          </Link>
          <Link href="/signup" className={quietCta ? buttonStyles.quiet : buttonStyles.primary}>
            Create your link
          </Link>
        </nav>
      ) : null}
    </header>
  );
}

/** Header for signed-in recipients. */
export function AppHeader({ unreadCount }: { unreadCount?: number }) {
  return (
    <header className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8">
      <Wordmark />
      <nav aria-label="Main" className="flex items-center gap-5 text-[0.98rem] font-bold">
        <Link href="/inbox" className="hover:underline">
          Inbox
          {unreadCount ? (
            <span className="ml-1.5 rounded-full bg-mark px-2 py-0.5 text-[0.82rem] text-on-mark">
              <span className="sr-only">, </span>
              {unreadCount}
              <span className="sr-only"> unread</span>
            </span>
          ) : null}
        </Link>
        <Link href="/settings" className="hover:underline">
          Settings
        </Link>
        <form action={signOut}>
          <button type="submit" className="font-bold text-muted hover:text-ink hover:underline">
            Sign out
          </button>
        </form>
      </nav>
    </header>
  );
}

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl px-5 pt-6 pb-24 sm:px-8 sm:pt-10">
      {children}
    </main>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-3xl px-5 pb-10 text-[0.9rem] text-muted sm:px-8">
      <Link href="/privacy" className="hover:text-ink hover:underline">
        How anonymity works on Hintly
      </Link>
    </footer>
  );
}
