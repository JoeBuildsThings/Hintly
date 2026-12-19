"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/features/auth/session";
import { type FormState, fieldErrorsFrom, readText } from "@/lib/forms";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createProfileSchema, updateDisplayNameSchema } from "./schemas";

const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";

export async function createProfile(_previous: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/onboarding");
  const values = {
    username: readText(formData, "username"),
    displayName: readText(formData, "displayName"),
  };
  const parsed = createProfileSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const supabase = await createSupabaseServerClient();
  // The id comes from the verified session; RLS also rejects any other id.
  const { error } = await supabase.from("profiles").insert({
    id: user.id,
    username: parsed.data.username,
    display_name: parsed.data.displayName,
  });

  if (error) {
    if (error.code === UNIQUE_VIOLATION && error.message.includes("profiles_pkey")) {
      redirect("/inbox");
    }
    if (error.code === UNIQUE_VIOLATION) {
      return { status: "error", fieldErrors: { username: "That username is taken." }, values };
    }
    if (error.code === CHECK_VIOLATION) {
      return {
        status: "error",
        fieldErrors: { username: "That username is not available." },
        values,
      };
    }
    console.error("createProfile failed", { code: error.code });
    return {
      status: "error",
      message: "We could not save your profile. Please try again.",
      values,
    };
  }

  redirect("/inbox?welcome=1");
}

export async function updateDisplayName(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/settings");
  const values = { displayName: readText(formData, "displayName") };
  const parsed = updateDisplayNameSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data.displayName })
    .eq("id", user.id);
  if (error) {
    console.error("updateDisplayName failed", { code: error.code });
    return { status: "error", message: "We could not save your name. Please try again.", values };
  }
  revalidatePath("/settings");
  return { status: "success", message: "Saved.", values };
}

export async function setAcceptingMessages(formData: FormData): Promise<void> {
  const user = await requireUser("/settings");
  const accepting = readText(formData, "accepting") === "true";

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({ accepting_messages: accepting })
    .eq("id", user.id);
  if (error) {
    console.error("setAcceptingMessages failed", { code: error.code });
    throw new Error("Could not update inbox status.");
  }
  revalidatePath("/inbox");
  revalidatePath("/settings");
}
