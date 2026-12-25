import type { Metadata } from "next";

import { NotFoundView } from "@/components/not-found-view";
import { PublicHeader } from "@/components/site-header";
import { ButtonLink, largeButton } from "@/components/ui";

// Next.js adds noindex to every 404 response on its own.
export const metadata: Metadata = { title: "Page not found" };

/** Unmatched URLs anywhere in the app. Route-specific copy lives beside each route. */
export default function NotFound() {
  return (
    <>
      <PublicHeader />
      <NotFoundView
        title={"This page doesn\u2019t exist"}
        action={
          <ButtonLink href="/" className={largeButton}>
            Go to the home page
          </ButtonLink>
        }
      />
    </>
  );
}
