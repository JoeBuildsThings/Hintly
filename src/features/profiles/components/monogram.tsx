import { cx } from "@/components/ui";

import { monogram } from "../monogram";

/** One letter on a paper disc, for a person who has no picture. */
export function Monogram({
  displayName,
  username,
  className,
}: {
  displayName: string | null;
  username: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid shrink-0 place-items-center rounded-full bg-note font-display leading-none font-bold text-note-ink",
        className,
      )}
    >
      {monogram(displayName, username)}
    </span>
  );
}
