import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { signOut } from "@/features/auth/actions";

import { Logo } from "./brand/logo";
import { MobileMenu } from "./mobile-menu";
import { PageTransition } from "./page-transition";
import { ThemeToggle } from "./theme-toggle";
import { UnreadBadge } from "./unread-badge";
import { buttonStyles, compactButton, cx } from "./ui";

/*
 * Pinned during page transitions (see globals.css), so the content moves
 * and the header stays put as the user's anchor.
 */
const headerAnchor = { viewTransitionName: "site-header" } as CSSProperties;

/** Page widths. Header, content and footer share one, so their edges line up. */
export const frameWidth = {
  narrow: "mx-auto w-full max-w-3xl px-5 sm:px-8",
  wide: "mx-auto w-full max-w-5xl px-5 sm:px-8",
} as const;

function headerFrame(wide: boolean) {
  return cx(frameWidth[wide ? "wide" : "narrow"], "flex items-center justify-between gap-4 py-5");
}

/** The brand lockup, linking home. Size it by height; the width follows. */
function Wordmark() {
  return (
    <Link
      href="/"
      aria-label="Hintly home"
      className="-m-1.5 rounded-control p-1.5 text-ink transition-opacity duration-(--duration-quick) hover:opacity-80"
    >
      <Logo className="h-[22px] w-auto sm:h-6" />
    </Link>
  );
}

/** Header link: an amber underline marks the current page and follows hover. */
export const navLink =
  "font-bold underline decoration-transparent decoration-2 underline-offset-[8px] transition-[text-decoration-color,color] duration-(--duration-base) hover:decoration-edge aria-[current=page]:decoration-mark";

/** Header for visitors and auth pages. */
export function PublicHeader({
  showAuthLinks = true,
  quietCta = false,
  showCta = true,
  wide = false,
}: {
  showAuthLinks?: boolean;
  /** Match a page that uses the wide frame. */
  wide?: boolean;
  /** Use on pages whose own primary action should stand out, such as the send page. */
  quietCta?: boolean;
  /** Hide the sign-up button where the page already leads with it (the home page). */
  showCta?: boolean;
}) {
  return (
    <header style={headerAnchor} className={headerFrame(wide)}>
      <Wordmark />
      <div className="flex items-center gap-2 sm:gap-4">
        <ThemeToggle />
        {showAuthLinks ? (
          <nav aria-label="Account" className="flex items-center gap-4 text-[0.96rem] sm:gap-6">
            {/* On narrow phones only the sign-up button fits beside the theme
                switch; sign-up and the home page both link to sign-in. */}
            <Link
              href="/login"
              className={cx(
                navLink,
                // A 44px tall touch target without moving the text.
                "-my-2.5 py-2.5 whitespace-nowrap",
                showCta ? "hidden min-[400px]:inline" : "inline",
              )}
            >
              Sign in
            </Link>
            {showCta ? (
              <Link
                href="/signup"
                className={cx(
                  quietCta ? buttonStyles.quiet : buttonStyles.primary,
                  compactButton,
                  "whitespace-nowrap",
                )}
              >
                Create your link
              </Link>
            ) : null}
          </nav>
        ) : null}
      </div>
    </header>
  );
}

/** Header for signed-in recipients. Inline links from 640px, a menu below. */
export function AppHeader({
  unreadCount,
  current,
  wide = false,
}: {
  unreadCount?: number;
  /** Match a page that uses the wide frame. */
  wide?: boolean;
  /** The section being shown, marked for sighted and screen-reader users. */
  current?: "inbox" | "settings";
}) {
  const links: Array<{ href: string; key: "inbox" | "settings"; label: ReactNode }> = [
    {
      href: "/inbox",
      key: "inbox",
      label: (
        <>
          {/* The underline sits on the word, not under the badge. */}
          <span className="underline decoration-transparent decoration-2 underline-offset-[8px] transition-[text-decoration-color] duration-(--duration-base) group-hover:decoration-edge group-aria-[current=page]:decoration-mark">
            Inbox
          </span>
          {unreadCount ? <UnreadBadge count={unreadCount} /> : null}
        </>
      ),
    },
    { href: "/settings", key: "settings", label: "Settings" },
  ];

  return (
    // z-30: the menu panel must paint above the animated <main>, even if the
    // view-transition name makes the header its own stacking context.
    <header style={headerAnchor} className={cx(headerFrame(wide), "relative z-30")}>
      <Wordmark />

      <nav aria-label="Main" className="hidden items-center gap-6 text-[0.96rem] sm:flex">
        {links.map((link) => (
          <Link
            key={link.key}
            href={link.href}
            aria-current={current === link.key ? "page" : undefined}
            className={link.key === "inbox" ? "group inline-flex items-center font-bold" : navLink}
          >
            {link.label}
          </Link>
        ))}
        <form action={signOut}>
          <button type="submit" className={cx(navLink, "cursor-pointer text-muted hover:text-ink")}>
            Sign out
          </button>
        </form>
        <ThemeToggle className="-ml-2" />
      </nav>

      <div className="flex items-center gap-2 sm:hidden">
        <ThemeToggle />
        <MobileMenu unreadCount={unreadCount ?? 0} current={current} />
      </div>
    </header>
  );
}

export function PageShell({
  children,
  placeholder = false,
  width = "narrow",
}: {
  children: ReactNode;
  /** Set by loading.tsx: the skeleton fades in and out without moving. */
  placeholder?: boolean;
  /**
   * narrow: reading pages. wide: grids such as the inbox. stage: pages built
   * on a full-width Stage, which set their own inner widths.
   */
  width?: "narrow" | "wide" | "stage";
}) {
  return (
    <PageTransition variant={placeholder ? "placeholder" : "page"}>
      <main
        id="main"
        className={cx(
          "pb-24",
          width === "stage" ? "w-full pt-2 sm:pt-4" : cx(frameWidth[width], "pt-4 sm:pt-10"),
        )}
      >
        {children}
      </main>
    </PageTransition>
  );
}

export function SiteFooter({ wide = false }: { wide?: boolean }) {
  return (
    <footer className={cx(frameWidth[wide ? "wide" : "narrow"], "pb-12")}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-6 text-[0.9rem] text-muted">
        <p className="flex items-center gap-3">
          <Logo variant="symbol" className="h-5 w-auto text-ink" />
          Anonymous to the person you write to.
        </p>
        <Link
          href="/privacy"
          className={cx(
            navLink,
            "inline-flex min-h-11 items-center font-normal text-muted hover:text-ink",
          )}
        >
          How anonymity works
        </Link>
      </div>
    </footer>
  );
}
