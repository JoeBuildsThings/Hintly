"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { type InboxFilter, parseInboxFilter } from "../inbox-filter";

const FILTERS = [
  { show: "all", label: "All", href: "/inbox" },
  { show: "unread", label: "Unread", href: "/inbox?show=unread" },
] as const;

export function InboxFilters({ show }: { show: InboxFilter | null }) {
  return (
    <nav aria-label="Filter messages" className="mt-4 -ml-1 flex gap-1.5">
      {FILTERS.map((filter) => (
        <Link
          key={filter.show}
          href={filter.href}
          aria-current={show === filter.show ? "page" : undefined}
          className="press grid min-h-11 place-items-center rounded-full border border-transparent px-4 text-[0.95rem] font-semibold text-muted hover:text-ink aria-[current=page]:border-line aria-[current=page]:bg-raised aria-[current=page]:text-ink"
        >
          {filter.label}
        </Link>
      ))}
    </nav>
  );
}

export function InboxFiltersFromAddress() {
  return <InboxFilters show={parseInboxFilter(useSearchParams().get("show"))} />;
}
