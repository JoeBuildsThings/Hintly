"use client";

import { useDeferredValue, useEffect, useLayoutEffect, useRef, useState } from "react";

import { BackIcon, CloseIcon, HeartIcon, MoreIcon, SendIcon, UpIcon } from "@/components/icons";
import { Swap, buttonStyles, cx, iconButton, largeButton } from "@/components/ui";
import { CopyLinkButton } from "@/features/profiles/components/copy-link";
import { Monogram } from "@/features/profiles/components/monogram";

import { ANSWER_MAX_LENGTH, answerText } from "../story/answer";
import { exportStory, loadStoryFonts, paintStory } from "../story/draw";
import { STORY_THEMES, type StoryTheme } from "../story/layout";
import { afterShareError, chooseStoryAction } from "../story/share";

const FILE_NAME = "hintly-message.png";
/** Wait this long after a change, such as a keystroke, before drawing the file. */
const DRAW_DELAY_MS = 250;
/** Preview pixels: enough for a phone screen, at under half the work. */
const PREVIEW_SCALE = 2 / 3;

const themeNames: Record<StoryTheme, string> = {
  midnight: "Midnight",
  morning: "Morning",
  amber: "Amber",
};

const APPS = ["Instagram", "WhatsApp"] as const;
type App = (typeof APPS)[number];

type Status = "idle" | "busy" | "done" | "retry" | "failed";

/** Shares where the phone's share sheet takes images; elsewhere saves the file. */
function storyAction() {
  const probe = new File([new Uint8Array(1)], FILE_NAME, { type: "image/png" });
  return chooseStoryAction({
    canShareFiles: navigator.canShare?.({ files: [probe] }) ?? false,
    touchScreen: window.matchMedia("(pointer: coarse)").matches,
  });
}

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

/**
 * Turns a message into a story: pick a card, add a reply, see it as Instagram
 * or WhatsApp will show it, and share it. The app's only dialog; everything
 * in it is on one screen.
 *
 * The reply lives only here. Its field has no name and no form, so it is
 * never submitted, and nothing in this component talks to the server.
 */
export function StoryComposer({
  id,
  body,
  username,
  displayName,
  shareUrl,
  onClose,
}: {
  id: string;
  body: string;
  username: string;
  displayName: string | null;
  shareUrl: string;
  onClose: () => void;
}) {
  const [theme, setTheme] = useState<StoryTheme>("midnight");
  const [app, setApp] = useState<App>("Instagram");
  const [reply, setReply] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [fontsReady, setFontsReady] = useState(false);
  const [action] = useState(storyAction);
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawn = useRef<Promise<File> | null>(null);

  const link = shareUrl.replace(/^https?:\/\//, "");
  // Typing stays smooth on a slow phone: the picture catches up.
  const drawnReply = answerText(useDeferredValue(reply));
  const share = action === "share";

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    let live = true;
    void loadStoryFonts().then(() => {
      if (live) setFontsReady(true);
    });
    return () => {
      live = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (canvas.current) {
      paintStory(canvas.current, PREVIEW_SCALE, { id, body, reply: drawnReply, link, theme });
    }
  }, [id, body, drawnReply, link, theme, fontsReady]);

  function draw(): Promise<File> {
    drawn.current ??= exportStory({ id, body, reply: answerText(reply), link, theme }).then(
      (blob) => new File([blob], FILE_NAME, { type: "image/png" }),
    );
    return drawn.current;
  }

  // The file is drawn ahead of the tap: iOS only opens the share sheet while
  // the tap that asked for it is still fresh.
  useEffect(() => {
    drawn.current = null;
    const timer = setTimeout(() => {
      draw().catch(() => {
        drawn.current = null;
      });
    }, DRAW_DELAY_MS);
    return () => clearTimeout(timer);
    // Only these change what is drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, reply]);

  async function send() {
    if (status === "busy") return;
    setStatus("busy");
    let file: File;
    try {
      file = await draw();
    } catch {
      drawn.current = null;
      setStatus("failed");
      return;
    }
    if (share) {
      try {
        await navigator.share({ files: [file] });
        setStatus("done");
        return;
      } catch (error) {
        const next = afterShareError(error instanceof DOMException ? error.name : undefined);
        if (next !== "download") {
          setStatus(next === "retry" ? "retry" : "idle");
          return;
        }
      }
    }
    download(file);
    setStatus("done");
  }

  return (
    <dialog ref={dialog} aria-labelledby="composer-title" className="composer" onClose={onClose}>
      <div className="composer-body">
        <header className="flex items-center justify-between">
          <h2 id="composer-title" className="font-display text-[1.25rem] font-bold tracking-tight">
            Reply and share
          </h2>
          <button
            type="button"
            aria-label="Close"
            className={cx(iconButton, "-mr-3")}
            onClick={() => dialog.current?.close()}
          >
            <CloseIcon />
          </button>
        </header>

        <div className="stage-room">
          <div className="stage">
            <canvas
              ref={canvas}
              role="img"
              aria-label={`Story card. ${body}${drawnReply ? ` Your reply: ${drawnReply}` : ""}`}
            />
            <StoryChrome app={app} username={username} displayName={displayName} />
          </div>
        </div>

        <div className="mt-3 flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <fieldset className="-ml-2 flex">
              <legend className="sr-only">Card</legend>
              {STORY_THEMES.map((option) => (
                <label key={option} className="press grid h-13 w-11 place-items-center">
                  <input
                    type="radio"
                    name="card"
                    className="sr-only"
                    checked={theme === option}
                    onChange={() => {
                      setTheme(option);
                      setStatus("idle");
                    }}
                  />
                  <span aria-hidden="true" className="swatch" data-theme-card={option} />
                  <span className="sr-only">{themeNames[option]}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="flex">
              <legend className="sr-only">Preview on</legend>
              {APPS.map((option) => (
                <label
                  key={option}
                  className="grid min-h-11 place-items-center rounded-control px-3 text-[0.875rem] max-[350px]:px-1.5 max-[350px]:text-[0.8125rem] font-semibold text-muted has-checked:bg-raised has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-mark-ink"
                >
                  <input
                    type="radio"
                    name="app"
                    className="sr-only"
                    checked={app === option}
                    onChange={() => setApp(option)}
                  />
                  {option}
                </label>
              ))}
            </fieldset>
          </div>

          <textarea
            aria-label="Your reply"
            value={reply}
            maxLength={ANSWER_MAX_LENGTH * 2}
            placeholder="Add your reply to the card"
            onChange={(event) => {
              setReply(event.target.value);
              setStatus("idle");
            }}
            className="block h-[4.5rem] w-full resize-none rounded-cta border border-edge bg-raised px-3.5 py-2.5 text-[1rem] leading-normal caret-mark-ink placeholder:text-muted focus:border-mark-ink focus-visible:outline-none min-[900px]:h-auto min-[900px]:flex-1 min-[900px]:text-[1.2rem]"
          />

          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5">
            <CopyLinkButton url={shareUrl} className="min-h-14 rounded-cta" />
            <button
              type="button"
              onClick={() => void send()}
              aria-disabled={status === "busy"}
              className={cx(buttonStyles.primary, largeButton)}
            >
              <Swap
                show={status}
                labels={{
                  idle: share ? "Share to story" : "Save image",
                  busy: share ? "Opening" : "Saving",
                  done: share ? "Shared" : "Saved",
                  retry: "Tap again",
                  failed: "Try again",
                }}
              />
            </button>
          </div>
          <p role="status" className="sr-only">
            {status === "done" ? (share ? "Shared" : "Image saved") : null}
            {status === "retry" ? "The image is ready. Tap again to share it." : null}
            {status === "failed" ? "The image could not be made. Try again." : null}
          </p>
        </div>
      </div>
    </dialog>
  );
}

/** What the app draws over a story. Shown for placement, never exported. */
function StoryChrome({
  app,
  username,
  displayName,
}: {
  app: App;
  username: string;
  displayName: string | null;
}) {
  const instagram = app === "Instagram";
  return (
    <div className="story-chrome" aria-hidden="true">
      <div className="story-chrome-top">
        <div className="story-chrome-bar" />
        <div className="story-chrome-row">
          {instagram ? null : <BackIcon className="shrink-0" />}
          <Monogram displayName={displayName} username={username} className="story-chrome-avatar" />
          <b className="truncate">{instagram ? username : (displayName ?? username)}</b>
          <span className="shrink-0">Just now</span>
          {instagram ? (
            <>
              <MoreIcon className="ml-auto shrink-0" />
              <CloseIcon className="shrink-0" />
            </>
          ) : null}
        </div>
      </div>
      {instagram ? (
        <div className="story-chrome-bottom story-chrome-row">
          <span className="story-chrome-field">Send message</span>
          <HeartIcon className="shrink-0" />
          <SendIcon className="shrink-0" />
        </div>
      ) : (
        <div className="story-chrome-bottom grid justify-items-center">
          <UpIcon />
          Reply
        </div>
      )}
    </div>
  );
}
