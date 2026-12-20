import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

import type { InboxCursor } from "./inbox-cursor";
import type { InboxFilter } from "./inbox-filter";
import { type InboxMessage, type InboxPage, fetchInboxPage, toInboxMessage } from "./inbox-page";

/** Newest-first page of the signed-in recipient's messages (see fetchInboxPage). */
export async function listInboxMessages(
  recipientId: string,
  cursor?: InboxCursor | null,
  filter: InboxFilter = "all",
): Promise<InboxPage> {
  return fetchInboxPage(await createSupabaseServerClient(), recipientId, cursor, filter);
}

export async function countUnreadMessages(recipientId: string): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", recipientId)
    .is("read_at", null);
  if (error) {
    throw new Error(`Could not count messages (${error.code})`);
  }
  return count ?? 0;
}

/** One message, or null if it does not exist or belongs to someone else (RLS). */
export async function getInboxMessage(id: string): Promise<InboxMessage | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, body, created_at, read_at")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    throw new Error(`Could not load message (${error.code})`);
  }
  return data ? toInboxMessage(data) : null;
}
