import { monogram } from "@/features/profiles/monogram";
import { getPublicProfile } from "@/features/profiles/queries";
import { usernameSchema } from "@/features/profiles/schemas";
import { OG_COLORS, OG_SIZE, genericPreview, renderPreview } from "@/lib/og/kit";
import { headlineSize, previewDisplayName } from "@/lib/og/text";

export const alt = "Send an anonymous message on Hintly";
export const size = OG_SIZE;
export const contentType = "image/png";

// Chat apps fetch previews rarely and cache them; a day keeps renders cheap
// while a changed display name catches up within 24 hours.
const CACHE = {
  "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
};

async function lookup(raw: string) {
  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) return null;
  try {
    return await getPublicProfile(parsed.data);
  } catch {
    // A failed lookup still gets a preview: the generic card.
    return null;
  }
}

/**
 * Preview for a shared /u/[username] link. Shows only what the public page
 * shows. Unknown or invalid names get the generic card, never an error; the
 * page itself already answers 404 for them, so this reveals nothing new.
 */
export default async function ProfilePreview({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const profile = await lookup((await params).username);
  if (!profile) return genericPreview(CACHE);

  const { username } = profile;
  // Only text the bundled font covers, so rendering never fetches glyphs or
  // emoji from a third party; otherwise the card shows the username alone.
  const displayName = previewDisplayName(profile.displayName);
  const headline = headlineSize(username);
  return renderPreview(
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 84,
            height: 84,
            borderRadius: 84,
            background: OG_COLORS.note,
            color: OG_COLORS.noteInk,
            fontSize: 44,
            fontWeight: 700,
          }}
        >
          {monogram(displayName, username)}
        </div>
        {displayName ? (
          <div
            style={{
              display: "flex",
              fontSize: 40,
              fontWeight: 500,
              color: OG_COLORS.muted,
              maxWidth: 880,
              overflow: "hidden",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
            }}
          >
            {displayName}
          </div>
        ) : null}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: 44,
          fontSize: headline,
          fontWeight: 700,
          lineHeight: 1.02,
          letterSpacing: "-0.04em",
        }}
      >
        <div style={{ display: "flex" }}>Send @{username}</div>
        <div style={{ display: "flex" }}>an anonymous message</div>
      </div>
    </div>,
    CACHE,
  );
}
