import type { SenderKeys } from "@/lib/security/client-key";

export type AuthAction = "sign_in" | "sign_up" | "password_reset";

export type AuthRateLimitRpc = (args: {
  p_action: AuthAction;
  p_client_key: string;
  p_network_key: string;
  p_account_key: string;
  p_device_key?: string;
}) => Promise<{ data: boolean | null; error: { code?: string } | null }>;

export type FailedSignInRpc = (args: {
  p_account_key: string;
  p_device_key?: string;
}) => Promise<{ error: { code?: string } | null }>;

export type SuccessfulSignInRpc = (args: {
  p_account_key: string;
}) => Promise<{ error: { code?: string } | null }>;

/**
 * Returns true when the action is allowed. Fails closed: if the limiter
 * cannot be reached the request is refused rather than sent unthrottled.
 */
export async function isAuthActionAllowed(
  action: AuthAction,
  deps: {
    senderKeys: SenderKeys;
    accountKey: string;
    /** From a valid known-device cookie for this account; sign-in only. */
    deviceKey?: string | null;
    rpc: AuthRateLimitRpc;
  },
): Promise<boolean> {
  const { data, error } = await deps.rpc({
    p_action: action,
    p_client_key: deps.senderKeys.clientKey,
    p_network_key: deps.senderKeys.networkKey,
    p_account_key: deps.accountKey,
    ...(deps.deviceKey ? { p_device_key: deps.deviceKey } : {}),
  });
  if (error || typeof data !== "boolean") {
    console.error("check_auth_rate_limit failed", { action, code: error?.code ?? "unexpected" });
    return false;
  }
  return data;
}

/**
 * Counts a rejected password against the account. Never throws: failing to
 * record must not turn a wrong password into a server error, and the per
 * address limit still applies.
 */
export async function recordFailedSignIn(deps: {
  accountKey: string;
  deviceKey?: string | null;
  rpc: FailedSignInRpc;
}): Promise<void> {
  try {
    const { error } = await deps.rpc({
      p_account_key: deps.accountKey,
      ...(deps.deviceKey ? { p_device_key: deps.deviceKey } : {}),
    });
    if (error) {
      console.error("record_failed_sign_in failed", { code: error.code ?? "unknown" });
    }
  } catch {
    console.error("record_failed_sign_in failed", { code: "exception" });
  }
}

/**
 * Clears the account's failed-password count after a successful sign-in or
 * password reset. Never throws, for the same reason as recordFailedSignIn.
 */
export async function recordSuccessfulSignIn(deps: {
  accountKey: string;
  rpc: SuccessfulSignInRpc;
}): Promise<void> {
  try {
    const { error } = await deps.rpc({ p_account_key: deps.accountKey });
    if (error) {
      console.error("record_successful_sign_in failed", { code: error.code ?? "unknown" });
    }
  } catch {
    console.error("record_successful_sign_in failed", { code: "exception" });
  }
}

export const RATE_LIMITED_MESSAGE = "Too many attempts. Please wait a few minutes and try again.";
