import { countCharacters } from "./schemas";

export type MessageSize = "xl" | "lg" | "md" | "sm";

/**
 * How large to set a message on its card: a one-liner fills the card, a long
 * note stays comfortable to read. Counted in characters, as the limit is.
 */
export function messageSize(body: string): MessageSize {
  const length = countCharacters(body);
  if (length <= 60) return "xl";
  if (length <= 160) return "lg";
  if (length <= 420) return "md";
  return "sm";
}

/** What a sealed note shows of itself before it is opened: only its length. */
export const sealedHint: Record<MessageSize, string> = {
  xl: "A few words",
  lg: "A few lines",
  md: "A paragraph",
  sm: "A long one",
};
