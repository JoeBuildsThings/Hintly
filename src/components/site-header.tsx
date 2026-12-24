import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { Logo } from "./brand/logo";
import { PageTransition } from "./page-transition";
import { ThemeToggle } from "./theme-toggle";
import { UnreadBadge } from "./unread-badge";
import { cx } from "./ui";

/*
 * Pinned during page transitions (see globals.css), so the content moves
 * and the header stays put as the user's anchor. It has one width and one
 * height on every page, so it never moves between them either.
 */
const headerAnchor = { viewTransitionName: "site-header" } as CSSProperties;
const headerFrame =
  "relative z-30 mx-auto flex h-16 w-full max-w-[69rem] items-center justify-between gap-4 px-6";

const frameWidth = {
  /** One column of controls or one message. */
  form: "max-w-[30rem]",
  list: "max-w-[40rem]",
  reading: "max-w-[42rem]",
  wide: "max-w-[69rem]",
} as const;

/** The brand lockup, linking home. The mark alone where space is tight. */
function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Hintly home"
      className="-m-2 grid min-h-11 place-items-center rounded-control p-2 text-ink"
    >
      <Logo className={cx("h-6 w-auto", compact && "hidden sm:block")} />
      {compact ? <Logo variant="symbol" className="h-7 w-auto sm:hidden" /> : null}
    </Link>
  );
}

/** Header for visitors. A page with its own main action leaves out sign-in. */
export function PublicHeader({ signIn = false }: { signIn?: boolean }) {
  return (
    <header style={headerAnchor} className={headerFrame}>
      <Wordmark />
      {signIn ? (
        <nav aria-label="Account">
          <Link
            href="/login"
            className="-mx-2 inline-flex min-h-11 items-center px-2 text-[0.95rem] font-bold"
          >
            Sign in
          </Link>
        </nav>
      ) : null}
    </header>
  );
}

/** Header for signed-in recipients: both places they can go, always in view. */
export function AppHeader({
  unreadCount = 0,
  current,
}: {
  unreadCount?: number;
  /** The section being shown, marked for sighted and screen-reader users. */
  current?: "inbox" | "settings";
}) {
  const tab =
    "flex min-h-10 items-center justify-center gap-1.5 rounded-full text-[0.9rem] font-semibold text-muted transition-colors duration-(--duration-quick) hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper";
  return (
    <header style={headerAnchor} className={headerFrame}>
      <Wordmark compact />
      {/* A fixed width, so a new count never moves the tabs. */}
      <nav
        aria-label="Main"
        className="grid w-54 grid-cols-2 rounded-full border border-line bg-raised p-[3px]"
      >
        <Link href="/inbox" aria-current={current === "inbox" ? "page" : undefined} className={tab}>
          Inbox
          {unreadCount ? <UnreadBadge count={unreadCount} /> : null}
        </Link>
        <Link
          href="/settings"
          aria-current={current === "settings" ? "page" : undefined}
          className={tab}
        >
          Settings
        </Link>
      </nav>
    </header>
  );
}

export function PageShell({
  children,
  width = "form",
  fill = false,
  footer = true,
}: {
  children: ReactNode;
  width?: keyof typeof frameWidth;
  /** As tall as the screen, so the main action can sit at its foot. */
  fill?: boolean;
  footer?: boolean;
}) {
  return (
    <>
      <PageTransition>
        <main
          id="main"
          className={cx(
            "mx-auto w-full flex-1 px-6",
            frameWidth[width],
            fill ? "flex min-h-[calc(100dvh-4rem)] flex-col pt-3" : "pt-6 pb-16 sm:pt-10",
          )}
        >
          {children}
        </main>
      </PageTransition>
      {footer ? <SiteFooter /> : null}
    </>
  );
}

function SiteFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-[69rem] items-center justify-between px-6 pt-4 pb-4">
      <Link
        href="/privacy"
        className="inline-flex min-h-11 items-center text-[0.9rem] text-muted transition-colors duration-(--duration-quick) hover:text-ink"
      >
        How anonymity works
      </Link>
      <div className="-mr-3">
        <ThemeToggle />
      </div>
    </footer>
  );
}
