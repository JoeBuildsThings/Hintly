import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export const INBOX_PAGE_SIZE = 30;

export type InboxMessage = {
  id: string;
  body: string;
  createdAt: string;
  readAt: string | null;
};

type Row = { id: string; body: string; created_at: string; read_at: string | null };

function toMessage(row: Row): InboxMessage {
  return { id: row.id, body: row.body, createdAt: row.created_at, readAt: row.read_at };
}

/**
 * Newest-first page of the signed-in recipient's messages. RLS restricts rows
 * to the recipient; the explicit filter keeps the query plan on the index.
 */
export async function listInboxMessages(
  recipientId: string,
  before?: string,
): Promise<{ messages: InboxMessage[]; nextCursor: string | null }> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("messages")
    .select("id, body, created_at, read_at")
    .eq("recipient_id", recipientId)
    .order("created_at", { ascending: false })
    .limit(INBOX_PAGE_SIZE + 1);
  if (before) {
    query = query.lt("created_at", before);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Could not load messages (${error.code})`);
  }
  const rows = data ?? [];
  const hasMore = rows.length > INBOX_PAGE_SIZE;
  const page = rows.slice(0, INBOX_PAGE_SIZE).map(toMessage);
  return { messages: page, nextCursor: hasMore ? (page.at(-1)?.createdAt ?? null) : null };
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
  return data ? toMessage(data) : null;
}
