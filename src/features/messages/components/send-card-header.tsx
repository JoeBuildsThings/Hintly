import { CardStrip, Monogram } from "@/components/hintly-card";
import { monogram } from "@/features/profiles/monogram";
import { DEFAULT_PROMPT } from "@/features/profiles/prompt";

// Rendered on the server only (the page passes it into ComposeForm as a node),
// so the monogram helper stays out of the browser bundle.

/** The card's strip: monogram, @username as the page heading, and the prompt. */
export function SendCardHeader({
  username,
  displayName,
}: {
  username: string;
  displayName: string | null;
}) {
  return (
    <CardStrip lead={<Monogram letter={monogram(displayName, username)} />}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h1 className="font-display text-[0.98rem] leading-tight font-bold [overflow-wrap:anywhere]">
          @{username}
        </h1>
        {displayName ? (
          <p className="min-w-0 truncate text-[0.88rem] text-muted">{displayName}</p>
        ) : null}
      </div>
      <p className="mt-0.5 font-display text-[1.12rem] leading-snug font-bold tracking-[-0.01em] text-balance">
        {DEFAULT_PROMPT}
      </p>
    </CardStrip>
  );
}
