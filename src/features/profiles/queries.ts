import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { type CurrentUser, requireUser } from "@/features/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type OwnProfile = {
  username: string;
  displayName: string | null;
  acceptingMessages: boolean;
};

export type PublicProfile = OwnProfile;

/** The signed-in user's profile, read under RLS. Cached per request. */
export const getOwnProfile = cache(async (userId: string): Promise<OwnProfile | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("username, display_name, accepting_messages")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(`Could not load profile (${error.code})`);
  }
  return data
    ? {
        username: data.username,
        displayName: data.display_name,
        acceptingMessages: data.accepting_messages,
      }
    : null;
});

/** Requires a signed-in user who has finished onboarding. */
export async function requireProfile(
  nextPath: string,
): Promise<{ user: CurrentUser; profile: OwnProfile }> {
  const user = await requireUser(nextPath);
  const profile = await getOwnProfile(user.id);
  if (!profile) {
    redirect("/onboarding");
  }
  return { user, profile };
}

/** Public fields only, via the get_public_profile() database function. */
export async function getPublicProfile(username: string): Promise<PublicProfile | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_public_profile", { p_username: username });
  if (error) {
    throw new Error(`Could not load public profile (${error.code})`);
  }
  const row = data?.[0];
  return row
    ? {
        username: row.username,
        displayName: row.display_name,
        acceptingMessages: row.accepting_messages,
      }
    : null;
}
