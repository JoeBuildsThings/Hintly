"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/features/auth/session";
import { type FormState, readText } from "@/lib/forms";
import { currentSubmissionKeys } from "@/lib/security/request-key";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { messageIdSchema } from "./schemas";
import { submitAnonymousMessage } from "./submit";

/** Public, unauthenticated: anyone with a recipient's link may call this. */
export async function sendAnonymousMessage(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const body = readText(formData, "body");

  // Honeypot: hidden from people and assistive technology. Bots that fill it
  // get a normal-looking success without anything being stored.
  if (readText(formData, "website") !== "") {
    return { status: "success" };
  }

  const admin = createSupabaseAdminClient();
  const outcome = await submitAnonymousMessage(
    { username: readText(formData, "username"), body },
    {
      keysFor: currentSubmissionKeys,
      rpc: async (args) => admin.rpc("submit_anonymous_message", args),
    },
  );

  if (outcome.ok) {
    return { status: "success" };
  }
  return {
    status: "error",
    message: outcome.message,
    ...(outcome.field ? { fieldErrors: { [outcome.field]: outcome.message } } : {}),
    // Keep the text so a temporary failure does not lose the visitor's message.
    values: { body },
  };
}

export async function markMessageRead(id: string): Promise<void> {
  const user = await requireUser("/inbox");
  const parsed = messageIdSchema.safeParse(id);
  if (!parsed.success) {
    return;
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("id", parsed.data)
    .eq("recipient_id", user.id)
    .is("read_at", null);
  if (error) {
    console.error("markMessageRead failed", { code: error.code });
    return;
  }
  revalidatePath("/inbox");
}

export async function deleteMessage(formData: FormData): Promise<void> {
  const user = await requireUser("/inbox");
  const parsed = messageIdSchema.safeParse(readText(formData, "id"));
  if (!parsed.success) {
    redirect("/inbox");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("messages")
    .delete()
    .eq("id", parsed.data)
    .eq("recipient_id", user.id);
  if (error) {
    console.error("deleteMessage failed", { code: error.code });
    throw new Error("Could not delete the message.");
  }
  revalidatePath("/inbox");
  redirect("/inbox?deleted=1");
}
