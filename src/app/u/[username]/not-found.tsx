import { NotFoundView } from "@/components/not-found-view";
import { PublicHeader, SiteFooter } from "@/components/site-header";
import { ButtonLink, TextLink } from "@/components/ui";

/*
 * Shown for a malformed, reserved or unknown username alike, so the page
 * never reveals which of those it was.
 */
export default function ProfileNotFound() {
  return (
    <>
      <PublicHeader quietCta />
      <NotFoundView
        title="This link does not lead to anyone"
        actions={
          <>
            <ButtonLink href="/signup">Create your own link</ButtonLink>
            <TextLink href="/">Go to the home page</TextLink>
          </>
        }
      >
        The username may be mistyped, or its owner may have changed it or deleted their account. Ask
        them to share their link again.
      </NotFoundView>
      <SiteFooter />
    </>
  );
}
