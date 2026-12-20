"use client";

import { useEffect, useRef, useState } from "react";

import { buttonStyles } from "@/components/ui";

import { drawStory } from "../story/draw";

const FILE_NAME = "hintly-message.png";

function download(file: File) {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = FILE_NAME;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * "Share to story": the phone's share sheet where files can be shared,
 * otherwise a download. The image is drawn ahead of the tap, because iOS only
 * opens the share sheet while the tap that asked for it is still fresh.
 */
export function ShareStory({ body, link }: { body: string; link: string }) {
  const ready = useRef<Promise<File> | null>(null);
  const [failed, setFailed] = useState(false);

  function prepare(): Promise<File> {
    ready.current ??= drawStory(body, link).then(
      (blob) => new File([blob], FILE_NAME, { type: "image/png" }),
    );
    return ready.current;
  }

  useEffect(() => {
    prepare().catch(() => {
      ready.current = null;
    });
    // Drawn once per message; body and link do not change on this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function share() {
    setFailed(false);
    try {
      const file = await prepare();
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
        } catch (error) {
          // Closing the share sheet is not an error.
          if (error instanceof DOMException && error.name === "AbortError") return;
          download(file);
        }
        return;
      }
      download(file);
    } catch {
      ready.current = null;
      setFailed(true);
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" className={buttonStyles.mark} onClick={share}>
        Share to story
      </button>
      <p className="text-[0.88rem] text-muted">This posts their words publicly.</p>
      {failed ? (
        <p role="alert" className="text-[0.92rem] font-bold text-danger">
          Could not make the image. Try again.
        </p>
      ) : null}
    </div>
  );
}
