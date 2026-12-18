import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { safeNextPath } from "@/lib/security/safe-redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const confirmParamsSchema = z.object({
  token_hash: z.string().min(1).max(512),
  type: z.enum(["email", "signup", "recovery", "email_change"] satisfies EmailOtpType[]),
});

/**
 * Email link handler (token-hash flow). Supabase email templates link here
 * with token_hash and type; see supabase/templates and docs/DEPLOYMENT.md.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const parsed = confirmParamsSchema.safeParse({
    token_hash: searchParams.get("token_hash"),
    type: searchParams.get("type"),
  });

  const failure = new URL("/login", request.nextUrl.origin);
  failure.searchParams.set("error", "link");

  if (!parsed.success) {
    return NextResponse.redirect(failure);
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    token_hash: parsed.data.token_hash,
    type: parsed.data.type,
  });
  if (error) {
    return NextResponse.redirect(failure);
  }

  const fallback = parsed.data.type === "recovery" ? "/reset-password" : "/onboarding";
  const destination = safeNextPath(searchParams.get("next"), fallback);
  return NextResponse.redirect(new URL(destination, request.nextUrl.origin));
}
