import { NotFoundView } from "@/components/not-found-view";
import { PublicHeader } from "@/components/site-header";
import { ButtonLink, largeButton } from "@/components/ui";

/*
 * Shown for a malformed, reserved or unknown username alike, so the page
 * never reveals which of those it was.
 */
export default function ProfileNotFound() {
  return (
    <>
      <PublicHeader />
      <NotFoundView
        title={"This link doesn\u2019t lead to anyone"}
        action={
          <ButtonLink href="/signup" className={largeButton}>
            Create your own link
          </ButtonLink>
        }
      >
        Check the spelling, or ask them to send it again.
      </NotFoundView>
    </>
  );
}
