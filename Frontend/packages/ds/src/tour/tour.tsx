"use client";

import { forwardRef, useId, type CSSProperties, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "../components/ui/button";
import { ChartColumn, Check, CircleCheck, MousePointer, X } from "../icons";
import { cn } from "../lib/utils";
import type { Box } from "./placement";

/** Above the page and Ask Fusion, under dialogs: a step that waits on a dialog lets the dialog cover it. */
const LAYER = "z-[45]";

/**
 * The spot (B-512): a ring around what the step is about, with the rest of the page softly dimmed. It never takes a
 * click, so the page stays usable under it.
 */
export function TourSpot({
  box,
  round = false,
  dim = true,
}: {
  box: Box;
  round?: boolean;
  dim?: boolean;
}) {
  return (
    <div
      aria-hidden
      data-slot="tour-spot"
      className={cn(
        "pointer-events-none fixed rounded-control transition-[top,left,width,height] duration-(--duration-reveal) ease-emphasized animate-in fade-in-0 zoom-in-[1.035]",
        LAYER,
        round && "rounded-full"
      )}
      style={{
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
        boxShadow: "0 0 0 2px var(--primary), 0 0 0 7px var(--primary-ring)" +
          (dim ? ", 0 0 0 200vmax oklch(0.12 0.004 286 / 0.55)" : ""),
      }}
    />
  );
}

/** How far the tour is: a small mark per step, the current one long, the ones done lit. */
export function TourSegments({ step, total }: { step: number; total: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden>
      {Array.from({ length: total }, (_, index) => (
        <i
          key={index}
          className={cn(
            "block h-1.5 rounded-full transition-[width,background-color] duration-200",
            index === step - 1 ? "w-4 bg-primary" : index < step ? "w-1.5 bg-primary/60" : "w-1.5 bg-foreground/20"
          )}
        />
      ))}
    </span>
  );
}

/** What a done step changed, shown in the card: the thing, its signal, and a figure. */
export interface TourDid {
  /** "Saved". */
  title: string;
  /** Who sees it, or what follows ("Hela sees it on her Home"). */
  note?: string;
  /** The thing that changed ("Close the year's audit findings"). */
  item?: string;
  /** Its signal ("On track"). */
  signal?: string;
  /** Its figure ("7 of 12 findings"). */
  meta?: string;
}

export type TourCardMode =
  /** Points at something; Next moves on. */
  | "point"
  /** Waits for the person to do the real thing; Skip moves on. */
  | "wait"
  /** The real thing was done; the card says what changed. */
  | "did";

export interface TourCardProps {
  /** 1-based. */
  step: number;
  total: number;
  title: string;
  body: string;
  mode: TourCardMode;
  /** The next step's title, said on the button; none on the last step. */
  nextTitle?: string;
  /** What to do, on a waiting step ("Use Update progress"). */
  waitLabel?: string;
  did?: TourDid;
  /** Where the tour came from, in place of the count ("Your first week"). */
  from?: ReactNode;
  style?: CSSProperties;
  onNext: () => void;
  onBack?: () => void;
  /** Back in place of Skip while the card waits: for a step whose Skip would only close the tour. */
  onWaitBack?: () => void;
  /** Left out: no Skip while the card waits. */
  onSkip?: () => void;
  onClose: () => void;
}

/**
 * The step card (B-512): which step of how many, what the spot is, and the one way on: Next with the next step's name,
 * Finish the tour on the last, Skip while it waits on the real click, and the confirmation in the card once it's done.
 * Not modal: the page stays usable and Esc closes the tour.
 */
export const TourCard = forwardRef<HTMLDivElement, TourCardProps>(
  function TourCard(
    {
      step,
      total,
      title,
      body,
      mode,
      nextTitle,
      waitLabel,
      did,
      from,
      style,
      onNext,
      onBack,
      onWaitBack,
      onSkip,
      onClose,
    },
    ref
  ) {
    const t = useTranslations("ds.tour");
    const countId = useId();
    const forward = nextTitle ? t("next") : t("done");
    const forwardLabel = nextTitle ? t("nextTo", { step: nextTitle }) : t("finish");
    const done = mode === "did" && did;

    return (
      <div
        ref={ref}
        role="dialog"
        aria-modal="false"
        aria-label={done ? did.title : title}
        aria-describedby={total > 1 ? countId : undefined}
        data-slot="tour-card"
        tabIndex={-1}
        className={cn(
          "fixed grid w-80 max-w-[calc(100vw-2rem)] gap-1 rounded-surface border border-border bg-popover p-4 ps-5 text-popover-foreground shadow-overlay outline-none animate-in fade-in-0 slide-in-from-bottom-1 duration-200 ease-emphasized [animation-delay:60ms] [animation-fill-mode:backwards]",
          LAYER
        )}
        style={style}
      >
        {from ? (
          <span className="flex items-center gap-1.5 text-xs font-medium text-primary-ink [&_svg]:size-3.5">{from}</span>
        ) : null}
        <div className="flex items-start gap-3">
          {done ? (
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-success-subtle text-success">
              <Check className="size-3.5" aria-hidden />
            </span>
          ) : null}
          <h3 className="min-w-0 flex-1 pt-0.5 text-[15px] leading-snug font-semibold">{done ? did.title : title}</h3>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="-me-2 -mt-1 text-muted-foreground"
            aria-label={t("close")}
            onClick={onClose}
          >
            <X className="size-4" aria-hidden />
          </Button>
        </div>
        {done ? (
          <>
            {did.note ? <p className="text-[13.5px] leading-snug text-muted-foreground">{did.note}</p> : null}
            {did.item ? (
              <div className="mt-2 grid gap-1 rounded-inset bg-inlay px-3 py-2.5">
                <span className="text-[13.5px] font-medium">{did.item}</span>
                {did.signal || did.meta ? (
                  <span className="flex items-center gap-2.5">
                    {did.signal ? (
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-success">
                        <ChartColumn className="size-[13px]" aria-hidden />
                        {did.signal}
                      </span>
                    ) : null}
                    {did.meta ? <span className="type-meta text-muted-foreground">{did.meta}</span> : null}
                  </span>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-[13.5px] leading-[1.45] text-pretty text-muted-foreground">{body}</p>
        )}

        <div className="mt-3 flex min-h-8 items-center gap-1.5">
          {total > 1 ? (
            <>
              <TourSegments step={step} total={total} />
              <span id={countId} className="sr-only">{t("count", { step, total })}</span>
            </>
          ) : null}
          <span className="flex-1" />
          {mode === "wait" ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
                <MousePointer className="size-4 text-primary-ink" aria-hidden />
                {waitLabel}
              </span>
              {onWaitBack || onSkip ? (
                <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={onWaitBack ?? onSkip}>
                  {t(onWaitBack ? "back" : "skip")}
                </Button>
              ) : null}
            </>
          ) : (
            <>
              {mode === "point" && step > 1 && onBack ? (
                <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={onBack}>
                  {t("back")}
                </Button>
              ) : null}
              <Button type="button" size="sm" onClick={onNext} aria-label={forwardLabel} data-tour-primary="">
                {forward}
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }
);

/** Said once a tour ends, in the corner, until closed or a few seconds pass. */
export function TourFinished({
  title,
  note,
  onClose,
}: {
  title: string;
  note?: string;
  onClose: () => void;
}) {
  const t = useTranslations("ds.tour");
  return (
    <div
      role="status"
      data-slot="tour-finished"
      data-bottom-bar
      className={cn(
        "fixed end-6 bottom-6 flex w-92 max-w-[calc(100vw-2rem)] items-center gap-3 rounded-surface border border-border bg-popover py-3 ps-4 pe-3 text-sm text-popover-foreground shadow-overlay animate-in fade-in-0 slide-in-from-bottom-1 duration-200 ease-emphasized",
        LAYER
      )}
    >
      <CircleCheck className="size-[18px] shrink-0 text-success" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        {note ? (
          <p className="type-meta text-muted-foreground">{note}</p>
        ) : null}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground"
        aria-label={t("closeNotice")}
        onClick={onClose}
      >
        <X className="size-4" aria-hidden />
      </Button>
    </div>
  );
}
