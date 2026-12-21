"use client";

import { useEffect, useId, useRef, useState } from "react";

import { textareaStyles } from "@/components/form-fields";
import { buttonStyles, cx } from "@/components/ui";

import { ANSWER_MAX_LENGTH, answerText } from "../story/answer";
import { drawStory } from "../story/draw";
import { afterShareError, chooseStoryAction } from "../story/share";

const FILE_NAME = "hintly-message.png";
/** Wait this long after typing stops before redrawing the image. */
const REDRAW_DELAY_MS = 250;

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
type Drawn = { answer: string; file: Promise<File> };

/**
 * "Share to story": the phone's share sheet where files can be shared,
 * otherwise a download. The image is drawn ahead of the tap, because iOS only
 * opens the share sheet while the tap that asked for it is still fresh.
 *
 * The owner may add an answer, drawn under the card. It lives only in this
 * component and the image: the field has no name and no form, so it is never
 * submitted, and nothing here talks to the server.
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
  const drawn = useRef<Drawn | null>(null);
  const [answer, setAnswer] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>("none");
  const noteId = useId();
  const answerId = useId();
  const answerHintId = useId();

  function prepare(rawAnswer: string): Promise<File> {
    const key = answerText(rawAnswer) ?? "";
    if (drawn.current?.answer !== key) {
      const file = drawStory(body, link, { username, initial }, key).then(
        (blob) => new File([blob], FILE_NAME, { type: "image/png" }),
      );
      file.catch(() => {
        if (drawn.current?.file === file) drawn.current = null;
      });
      drawn.current = { answer: key, file };
    }
    return drawn.current.file;
  }

  // Redraw shortly after typing stops, so the image is ready before the tap,
  // and show it as a preview once there is an answer.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(
      () => {
        prepare(answer)
          .then((file) => {
            if (cancelled || !answerText(answer)) return;
            setPreview(URL.createObjectURL(file));
          })
          .catch(() => {});
      },
      drawn.current ? REDRAW_DELAY_MS : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // Redrawn only when the answer changes; nothing else on this page does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer]);

  // Each preview is released once the next one is showing, or on leaving.
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  async function share() {
    setNotice("none");
    let file: File;
    try {
      file = await prepare(answer);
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
    <div className="w-full max-w-md space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={answerId} className="block text-[0.98rem] font-bold">
          Your answer
        </label>
        <p id={answerHintId} className="text-[0.92rem] text-muted">
          Only on the image. Never saved.
        </p>
        <textarea
          id={answerId}
          rows={2}
          maxLength={ANSWER_MAX_LENGTH}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          aria-describedby={answerHintId}
          className={cx(textareaStyles, "text-[1rem]")}
        />
      </div>
      {preview && answerText(answer) ? (
        // A blob URL drawn on this device; next/image cannot optimise it.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={preview}
          alt="Story preview"
          width={1080}
          height={1920}
          className="enter h-auto w-32 rounded-xl border border-line shadow-lip"
        />
      ) : null}
      <div className="space-y-2">
        <button
          type="button"
          className={buttonStyles.mark}
          onClick={share}
          aria-describedby={noteId}
        >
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
    </div>
  );
}
