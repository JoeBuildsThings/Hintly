"use client";

import { useEffect, useId, useRef, useState } from "react";

import { buttonStyles } from "@/components/ui";

import { drawStory } from "../story/draw";
import { afterShareError, chooseStoryAction } from "../story/share";

const FILE_NAME = "hintly-message.png";

function download(file: File) {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = FILE_NAME;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type Notice = "none" | "failed" | "tap-again";

/**
 * "Share to story": the phone's share sheet where files can be shared,
 * otherwise a download. The image is drawn ahead of the tap, because iOS only
 * opens the share sheet while the tap that asked for it is still fresh.
 */
export function ShareStory({
  body,
  link,
  username,
  initial,
}: {
  body: string;
  link: string;
  username: string;
  initial: string;
}) {
  const ready = useRef<Promise<File> | null>(null);
  const [notice, setNotice] = useState<Notice>("none");
  const noteId = useId();

  function prepare(): Promise<File> {
    ready.current ??= drawStory(body, link, { username, initial }).then(
      (blob) => new File([blob], FILE_NAME, { type: "image/png" }),
    );
    return ready.current;
  }

  useEffect(() => {
    prepare().catch(() => {
      ready.current = null;
    });
    // Drawn once per message; nothing it draws changes on this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function share() {
    setNotice("none");
    let file: File;
    try {
      file = await prepare();
    } catch {
      ready.current = null;
      setNotice("failed");
      return;
    }

    const action = chooseStoryAction({
      canShareFiles: navigator.canShare?.({ files: [file] }) ?? false,
      touchScreen: window.matchMedia("(pointer: coarse)").matches,
    });
    if (action === "download") {
      download(file);
      return;
    }

    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      const next = afterShareError(error instanceof DOMException ? error.name : undefined);
      if (next === "retry") setNotice("tap-again");
      if (next === "download") download(file);
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" className={buttonStyles.mark} onClick={share} aria-describedby={noteId}>
        Share to story
      </button>
      <p id={noteId} className="text-[0.88rem] text-muted">
        This posts their words publicly.
      </p>
      {notice === "failed" ? (
        <p role="alert" className="text-[0.92rem] font-bold text-danger">
          Couldn&rsquo;t make the image. Try again.
        </p>
      ) : null}
      {notice === "tap-again" ? (
        <p role="status" className="text-[0.92rem] font-bold text-ink">
          Image ready. Tap again to share.
        </p>
      ) : null}
    </div>
  );
}
