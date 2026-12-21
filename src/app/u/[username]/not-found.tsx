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
        title="This link doesn&rsquo;t lead to anyone"
        actions={
          <>
            <ButtonLink href="/signup">Create your own link</ButtonLink>
            <TextLink href="/">Go to the home page</TextLink>
          </>
        }
      >
        Check the spelling, or ask them for their link again.
      </NotFoundView>
      <SiteFooter />
    </>
  );
}
