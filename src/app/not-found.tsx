import { PageShell, PublicHeader } from "@/components/site-header";
import { ButtonLink, Lede, PageTitle } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <PublicHeader />
      <PageShell>
        <PageTitle>This page does not exist</PageTitle>
        <Lede>
          If someone shared a Hintly link with you, check that it was copied in full. Usernames only
          contain letters, numbers and underscores.
        </Lede>
        <div className="mt-8">
          <ButtonLink href="/" variant="quiet">
            Go to the home page
          </ButtonLink>
        </div>
      </PageShell>
    </>
  );
}
