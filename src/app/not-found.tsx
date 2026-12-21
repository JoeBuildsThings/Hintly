import type { Metadata } from "next";

import { NotFoundView } from "@/components/not-found-view";
import { PublicHeader, SiteFooter } from "@/components/site-header";
import { ButtonLink, TextLink } from "@/components/ui";

// Next.js adds noindex to every 404 response on its own.
export const metadata: Metadata = { title: "Page not found" };

/** Unmatched URLs anywhere in the app. Route-specific copy lives beside each route. */
export default function NotFound() {
  return (
    <>
      <PublicHeader showAuthLinks={false} />
      <NotFoundView
        title="This page doesn&rsquo;t exist"
        actions={
          <>
            <ButtonLink href="/">Go to the home page</ButtonLink>
            <TextLink href="/inbox">Open your inbox</TextLink>
          </>
        }
      >
        The address may be mistyped or incomplete. Check it, or start again from the home page.
      </NotFoundView>
      <SiteFooter />
    </>
  );
}
