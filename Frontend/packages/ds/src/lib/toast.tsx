"use client";

import type { MouseEvent } from "react";
// eslint-disable-next-line no-restricted-syntax -- the one place that talks to the engine
import { toast as sonner } from "sonner";
import { useTranslations } from "next-intl";
import { AlertTriangle, Check, XIcon } from "../icons";
import { Spinner } from "../components/ui/spinner";
import { cn } from "./utils";

/**
 * Fusion's one message (B-835): a pill centred at the bottom of the page that says what your click did. One sentence,
 * one at a time, a new one replaces the last. Every app calls this and never sonner, which is only the engine under it.
 * `<Toaster />` draws it.
 */
export type ToastTone = "plain" | "done" | "notice" | "failure" | "working";

export interface ToastOptions {
  /** Names the message, so a later call with the same id changes it in place instead of adding one. */
  id?: string;
  /** Milliseconds before it leaves. `Infinity` keeps it until it is answered, closed or dismissed. */
  duration?: number;
  /** One thing to do about it: Undo, Retry, Reload. */
  action?: { label: string; onClick: () => void };
}

const SHORT_MS = 2600;
const LONG_MS = 6000;
/** Long sentences stay as long as they take to read. */
const readingMs = (text: string) => Math.min(text.length * 65, 12_000);
/** Work that ends sooner than this never says "Saving…", so a fast save doesn't flicker. */
export const WORKING_AFTER_MS = 400;

/** The sonner id each message on screen goes by. A message that is leaving is forgotten, so reusing its name starts afresh. */
const live = new Map<string, string>();
const waiting = new Map<string, ReturnType<typeof setTimeout>>();
/** The message that would leave by itself: the next one takes its place. */
let passing: string | null = null;
let count = 0;

function forget(key: string, sonnerId: string) {
  if (live.get(key) === sonnerId) live.delete(key);
  if (passing === key && !live.has(key)) passing = null;
}

function dismiss(key: string) {
  clearTimeout(waiting.get(key));
  waiting.delete(key);
  const sonnerId = live.get(key);
  if (!sonnerId) return;
  forget(key, sonnerId);
  sonner.dismiss(sonnerId);
}

const EDGE = 24;
const PILL_HEIGHT = 56;
const HALF_PILL = 272;

/** Sits above whatever already holds the bottom of the page where the pill goes (a Send bar, a panel's buttons). */
function clearTheBottom() {
  const middle = window.innerWidth / 2;
  let bottom = EDGE;
  const bars = [...document.querySelectorAll("[data-bottom-bar], [data-slot$='-footer']")]
    .map((bar) => bar.getBoundingClientRect())
    .filter((bar) => bar.height > 0 && bar.left < middle + HALF_PILL && bar.right > middle - HALF_PILL)
    .sort((a, b) => b.bottom - a.bottom);
  for (const bar of bars) {
    const below = window.innerHeight - bar.bottom;
    const above = window.innerHeight - bar.top;
    if (below < bottom + PILL_HEIGHT && above > bottom && above < window.innerHeight / 2) bottom = above + 12;
  }
  document.documentElement.style.setProperty("--toast-bottom", `${bottom}px`);
}

function show(tone: ToastTone, text: string, options: ToastOptions = {}): string {
  const key = options.id ?? `message-${++count}`;
  if (typeof window === "undefined") return key;
  clearTimeout(waiting.get(key));
  waiting.delete(key);

  const lasting = tone === "working" ? Infinity : tone === "done" || tone === "plain" ? SHORT_MS : LONG_MS;
  const duration = options.duration ?? Math.max(options.action ? LONG_MS : lasting, tone === "working" ? 0 : readingMs(text));
  if (passing && passing !== key) dismiss(passing);

  const sonnerId = live.get(key) ?? `${key}#${++count}`;
  live.set(key, sonnerId);
  passing = duration === Infinity ? null : key;
  clearTheBottom();

  const close = () => {
    if (live.get(key) !== sonnerId) return false;
    dismiss(key);
    return true;
  };
  sonner.custom(
    () => (
      <ToastMessage
        tone={tone}
        text={text}
        // Gone before it acts: what it starts may speak under the same name, and a second click does nothing.
        action={options.action && { label: options.action.label, onClick: () => void (close() && options.action?.onClick()) }}
        onClose={tone === "notice" || tone === "failure" ? close : undefined}
      />
    ),
    { id: sonnerId, duration, onAutoClose: () => forget(key, sonnerId), onDismiss: () => forget(key, sonnerId) },
  );
  return key;
}

export const toast = Object.assign((text: string, options?: ToastOptions) => show("plain", text, options), {
  success: (text: string, options?: ToastOptions) => show("done", text, options),
  /** It went through with something to know, or it couldn't be done as asked. */
  warning: (text: string, options?: ToastOptions) => show("notice", text, options),
  error: (text: string, options?: ToastOptions) => show("failure", text, options),
  /** Work under way, shown only once it takes a moment; end it with another call or `dismiss` under the same id. */
  loading: (text: string, options: { id: string }) => {
    clearTimeout(waiting.get(options.id));
    waiting.set(options.id, setTimeout(() => show("working", text, options), WORKING_AFTER_MS));
    return options.id;
  },
  dismiss,
});

const MARK = {
  done: { icon: Check, fill: "bg-success text-white" },
  notice: { icon: AlertTriangle, fill: "bg-warning text-black" },
  failure: { icon: XIcon, fill: "bg-destructive text-white" },
} as const;

function ToastMessage({ tone, text, action, onClose }: {
  tone: ToastTone;
  text: string;
  action?: { label: string; onClick: () => void };
  onClose?: () => void;
}) {
  const t = useTranslations("ds.toast");
  const mark = tone === "plain" || tone === "working" ? null : MARK[tone];
  const press = (run: () => void) => (event: MouseEvent) => {
    event.stopPropagation();
    run();
  };
  const button = "shrink-0 rounded-full outline-none transition-colors hover:bg-background/25 focus-visible:ring-2 focus-visible:ring-background/60";
  return (
    <div
      data-tone={tone}
      className={cn(
        // eslint-disable-next-line no-restricted-syntax -- a pill whose radius holds when long text wraps
        "flex min-h-10 items-center gap-2.5 rounded-[20px] bg-foreground py-1.5 ps-3 text-[13.5px] leading-5 font-medium text-background shadow-lg",
        !mark && tone === "plain" && "ps-4",
        action || onClose ? "pe-1.5" : "pe-4",
      )}
    >
      {tone === "working" ? <Spinner aria-hidden className="size-[18px] shrink-0" /> : null}
      {mark ? (
        <span className={cn("grid size-[18px] shrink-0 place-items-center rounded-full", mark.fill)}>
          <mark.icon aria-hidden className="size-3" strokeWidth={2.5} />
        </span>
      ) : null}
      <span className="min-w-0 py-0.5 text-pretty wrap-anywhere">{text}</span>
      {action || onClose ? (
        <span className="flex shrink-0 items-center gap-0.5 ps-1">
          {action ? (
            // eslint-disable-next-line no-restricted-syntax -- a tone on the inverted pill, where no surface tone exists
            <button type="button" onClick={press(action.onClick)} className={cn(button, "h-7 bg-background/15 px-3 font-semibold")}>
              {action.label}
            </button>
          ) : null}
          {onClose ? (
            <button type="button" aria-label={t("close")} onClick={press(onClose)} className={cn(button, "grid size-7 place-items-center")}>
              <XIcon aria-hidden className="size-3.5" />
            </button>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
