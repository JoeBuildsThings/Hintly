"use client";

import { useEffect, useRef, useState } from "react";

import { buttonStyles } from "@/components/ui";

import type { Paper } from "../note/paper";
import { drawStory } from "../story/draw";
import { afterShareError, chooseStoryAction } from "../story/share";

const FILE_NAME = "hintly-message.png";
/** Wait this long after a change, such as a keystroke, before redrawing. */
const REDRAW_DELAY_MS = 250;
/** Drawing is heavy for a phone, so the first one waits until the page has settled. */
const FIRST_DRAW_DELAY_MS = 1200;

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
type Drawn = { key: string; file: Promise<File> };

/**
 * "Share to story": the phone's share sheet where files can be shared,
 * otherwise a download. The image is drawn ahead of the tap, because iOS only
 * opens the share sheet while the tap that asked for it is still fresh.
 *
 * The owner's answer, if any, is drawn with it on the device. Nothing here
 * talks to the server.
 */
export function ShareStory({
  id,
  body,
  link,
  username,
  paper,
  answer,
}: {
  id: string;
  body: string;
  link: string;
  username: string;
  paper: Paper;
  /** The owner's answer, or an empty string. */
  answer: string;
}) {
  const drawn = useRef<Drawn | null>(null);
  const [notice, setNotice] = useState<Notice>("none");

  // What the owner can change about the image.
  const key = `${paper} ${answer}`;

  function prepare(): Promise<File> {
    if (drawn.current?.key !== key) {
      const file = drawStory({ id, body, link, username, paper, answer }).then(
        (blob) => new File([blob], FILE_NAME, { type: "image/png" }),
      );
      file.catch(() => {
        if (drawn.current?.file === file) drawn.current = null;
      });
      drawn.current = { key, file };
    }
    return drawn.current.file;
  }

  // Redraw shortly after a change, so the image is ready before the tap.
  useEffect(() => {
    const timer = setTimeout(
      () => {
        prepare().catch(() => {});
      },
      drawn.current ? REDRAW_DELAY_MS : FIRST_DRAW_DELAY_MS,
    );
    return () => clearTimeout(timer);
    // Redrawn when the paper or the answer changes; nothing else here does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  async function share() {
    setNotice("none");
    let file: File;
    try {
      file = await prepare();
    } catch {
      drawn.current = null;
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
    <>
      <button type="button" className={buttonStyles.quiet} onClick={share}>
        Share to story
      </button>
      {notice === "failed" ? (
        <p role="alert" className="col-span-full text-[0.92rem] font-bold text-danger">
          Couldn&rsquo;t make the image. Try again.
        </p>
      ) : null}
      {notice === "tap-again" ? (
        <p role="status" className="col-span-full text-[0.92rem] font-bold text-ink">
          Image ready. Tap again to share.
        </p>
      ) : null}
    </>
  );
}
