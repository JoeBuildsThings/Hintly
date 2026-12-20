export type StoryAction = "share" | "download";

/**
 * Phones get the share sheet; everything else downloads. Desktop Chrome, Edge
 * and Safari can share files too, but their share dialogs may offer no way to
 * save the image, so a desktop always downloads.
 */
export function chooseStoryAction({
  canShareFiles,
  touchScreen,
}: {
  canShareFiles: boolean;
  touchScreen: boolean;
}): StoryAction {
  return canShareFiles && touchScreen ? "share" : "download";
}

/**
 * What to do when the share sheet fails. Closing it, or tapping while one is
 * open, is not an error. A stale tap (iOS) asks for another tap rather than
 * starting a download nobody asked for.
 */
export function afterShareError(name: string | undefined): "ignore" | "retry" | "download" {
  if (name === "AbortError" || name === "InvalidStateError") return "ignore";
  if (name === "NotAllowedError") return "retry";
  return "download";
}
