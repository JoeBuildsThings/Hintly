export type AuthAction = "sign_in" | "sign_up" | "password_reset";

export type AuthRateLimitRpc = (args: {
  p_action: AuthAction;
  p_client_key: string;
}) => Promise<{ data: boolean | null; error: { code?: string } | null }>;

/**
 * Returns true when the action is allowed. Fails closed: if the limiter
 * cannot be reached the request is refused rather than sent unthrottled.
 */
export async function isAuthActionAllowed(
  action: AuthAction,
  deps: { clientKey: string; rpc: AuthRateLimitRpc },
): Promise<boolean> {
  const { data, error } = await deps.rpc({ p_action: action, p_client_key: deps.clientKey });
  if (error || typeof data !== "boolean") {
    console.error("check_auth_rate_limit failed", { action, code: error?.code ?? "unexpected" });
    return false;
  }
  return data;
}

export const RATE_LIMITED_MESSAGE = "Too many attempts. Please wait a few minutes and try again.";
