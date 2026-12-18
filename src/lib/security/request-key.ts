import "server-only";

import { headers } from "next/headers";

import { requireServerEnv } from "@/lib/env/server";

import { deriveClientKey } from "./client-key";

/** Rate-limit key for the current request. See client-key.ts. */
export async function currentClientKey(): Promise<string> {
  return deriveClientKey(await headers(), requireServerEnv("HINTLY_RATE_LIMIT_SECRET"));
}
