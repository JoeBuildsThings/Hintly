import "server-only";

import { headers } from "next/headers";

import { requireServerEnv } from "@/lib/env/server";

import {
  type RecipientPairKeys,
  type SenderKeys,
  deriveAccountKey,
  deriveRecipientPairKeys,
  deriveSenderKeys,
} from "./client-key";

/** Rate-limit keys for the current request. See client-key.ts. */
export async function currentSenderKeys(): Promise<SenderKeys> {
  return deriveSenderKeys(await headers(), requireServerEnv("HINTLY_RATE_LIMIT_SECRET"));
}

/** Rate-limit key for an account's email address. See client-key.ts. */
export function accountKeyFor(email: string): string {
  return deriveAccountKey(email, requireServerEnv("HINTLY_RATE_LIMIT_SECRET"));
}

/** Sender and pair keys for a message from this request to `username`. */
export async function currentSubmissionKeys(
  username: string,
): Promise<SenderKeys & RecipientPairKeys> {
  const requestHeaders = await headers();
  const secret = requireServerEnv("HINTLY_RATE_LIMIT_SECRET");
  return {
    ...deriveSenderKeys(requestHeaders, secret),
    ...deriveRecipientPairKeys(requestHeaders, secret, username),
  };
}
