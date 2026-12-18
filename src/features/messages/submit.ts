import { messageBodySchema } from "./schemas";
import { usernameSchema } from "@/features/profiles/schemas";

export type SubmissionStatus = "sent" | "invalid" | "not_found" | "paused" | "rate_limited";

export type SubmitMessageRpc = (args: {
  p_username: string;
  p_body: string;
  p_client_key: string;
}) => Promise<{ data: string | null; error: { code?: string } | null }>;

export type SubmitOutcome =
  | { ok: true }
  | {
      ok: false;
      reason: Exclude<SubmissionStatus, "sent"> | "unavailable";
      message: string;
      field?: "body";
    };

const KNOWN_STATUSES = new Set<string>(["sent", "invalid", "not_found", "paused", "rate_limited"]);

export const SUBMISSION_MESSAGES = {
  invalid: "Write a message between 1 and 2000 characters.",
  not_found: "This link is not active.",
  paused: "This inbox is paused and is not accepting messages right now.",
  rate_limited: "Too many messages from your connection. Please wait a few minutes and try again.",
  unavailable: "Your message could not be sent. Please try again later.",
} as const;

/**
 * Validates and submits an anonymous message. The database function repeats
 * the length, pause and rate-limit checks at write time, so this layer is a
 * first line of defence, not the only one.
 *
 * Never log `body`.
 */
export async function submitAnonymousMessage(
  input: { username: string; body: string },
  deps: { clientKey: string; rpc: SubmitMessageRpc },
): Promise<SubmitOutcome> {
  const username = usernameSchema.safeParse(input.username);
  if (!username.success) {
    return { ok: false, reason: "not_found", message: SUBMISSION_MESSAGES.not_found };
  }

  const body = messageBodySchema.safeParse(input.body);
  if (!body.success) {
    return {
      ok: false,
      reason: "invalid",
      message: body.error.issues[0]?.message ?? SUBMISSION_MESSAGES.invalid,
      field: "body",
    };
  }

  const { data, error } = await deps.rpc({
    p_username: username.data,
    p_body: body.data,
    p_client_key: deps.clientKey,
  });

  if (error || data === null || !KNOWN_STATUSES.has(data)) {
    console.error("submit_anonymous_message failed", { code: error?.code ?? "unexpected_result" });
    return { ok: false, reason: "unavailable", message: SUBMISSION_MESSAGES.unavailable };
  }

  const status = data as SubmissionStatus;
  if (status === "sent") {
    return { ok: true };
  }
  return {
    ok: false,
    reason: status,
    message: SUBMISSION_MESSAGES[status],
    ...(status === "invalid" ? { field: "body" as const } : {}),
  };
}
