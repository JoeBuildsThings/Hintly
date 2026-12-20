import { monogram } from "@/features/profiles/monogram";

// Rendered on the server only (the page passes it into ComposeForm as a node),
// so the monogram helper stays out of the browser bundle.

/** Monogram, @username as the page heading, and the display name. */
export function SendCardHeader({
  username,
  displayName,
}: {
  username: string;
  displayName: string | null;
}) {
  return (
    <div className="flex items-center gap-4">
      <span
        aria-hidden="true"
        className="grid size-12 shrink-0 place-items-center rounded-full bg-mark font-display text-[1.35rem] font-bold text-on-mark"
      >
        {monogram(displayName, username)}
      </span>
      <div className="min-w-0">
        {/* Shrinks with the name's length (0.72em covers a wide Bricolage
            bold glyph); overflow-wrap remains the fallback for the widest names. */}
        <h1
          className="font-display leading-[1.02] font-bold tracking-[-0.035em] [overflow-wrap:anywhere]"
          style={{
            fontSize: `max(1.25rem, min(2.4rem, calc((min(100vw, 42rem) - 10.5rem) / ${(username.length + 1) * 0.72})))`,
          }}
        >
          @{username}
        </h1>
        {displayName ? <p className="mt-0.5 text-muted">{displayName}</p> : null}
      </div>
    </div>
  );
}
