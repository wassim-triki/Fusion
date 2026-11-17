"use client";

import { forwardRef, type CSSProperties, type ReactNode } from "react";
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
}: {
  box: Box;
  round?: boolean;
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
        boxShadow:
          "0 0 0 2px var(--primary), 0 0 0 7px var(--primary-ring), 0 0 0 200vmax oklch(0.12 0.004 286 / 0.55)",
      }}
    />
  );
}

/** How far the tour is: one segment per step, lit up to this one. */
export function TourSegments({ step, total }: { step: number; total: number }) {
  return (
    <span className="inline-flex items-center gap-[3px]" aria-hidden>
      {Array.from({ length: total }, (_, index) => (
        <i
          key={index}
          className={cn(
            "block h-1 w-[18px] rounded-full",
            index < step ? "bg-primary" : "bg-muted"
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
  onSkip: () => void;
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
      onSkip,
      onClose,
    },
    ref
  ) {
    const t = useTranslations("ds.tour");
    const count =
      total > 1 ? (
        <>
          <TourSegments step={step} total={total} />
          <span className="text-xs text-muted-foreground tabular-nums">
            {t("count", { step, total })}
          </span>
        </>
      ) : null;
    const forward = nextTitle ? t("nextTo", { step: nextTitle }) : t("finish");

    return (
      <div
        ref={ref}
        role="dialog"
        aria-modal="false"
        aria-label={mode === "did" && did ? did.title : title}
        data-slot="tour-card"
        tabIndex={-1}
        className={cn(
          "fixed grid w-84 max-w-[calc(100vw-2rem)] gap-1.5 rounded-surface border border-border bg-popover py-3.5 ps-[18px] pe-4 pb-3 text-popover-foreground shadow-overlay outline-none animate-in fade-in-0 slide-in-from-bottom-1 duration-200 ease-emphasized [animation-delay:60ms] [animation-fill-mode:backwards]",
          mode === "did" && "gap-3",
          LAYER
        )}
        style={style}
      >
        <div className="-me-1.5 flex min-h-7 items-center gap-2.5">
          {from ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5">
              {from}
            </span>
          ) : (
            count
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="ms-auto text-muted-foreground"
            aria-label={t("close")}
            onClick={onClose}
          >
            <X className="size-4" aria-hidden />
          </Button>
        </div>
        {from && count ? (
          <div className="flex items-center gap-2.5">{count}</div>
        ) : null}

        {mode === "did" && did ? (
          <>
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success-subtle text-success">
                <Check className="size-[22px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="text-[15.5px] leading-snug font-semibold">
                  {did.title}
                </h3>
                {did.note ? (
                  <p className="text-[13.5px] leading-snug text-muted-foreground">
                    {did.note}
                  </p>
                ) : null}
              </div>
            </div>
            {did.item ? (
              <div className="grid gap-1 rounded-inset bg-inlay px-3 py-2.5">
                <span className="text-[13.5px] font-medium">{did.item}</span>
                {did.signal || did.meta ? (
                  <span className="flex items-center gap-2.5">
                    {did.signal ? (
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-success">
                        <ChartColumn className="size-[13px]" aria-hidden />
                        {did.signal}
                      </span>
                    ) : null}
                    {did.meta ? (
                      <span className="type-meta text-muted-foreground">
                        {did.meta}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <>
            <h3 className="mt-0.5 text-[15.5px] leading-snug font-semibold">
              {title}
            </h3>
            <p className="text-[13.5px] leading-[1.45] text-pretty text-muted-foreground">
              {body}
            </p>
          </>
        )}

        <div
          className={cn("flex items-center gap-1.5", mode !== "did" && "mt-2")}
        >
          {mode === "wait" ? (
            <>
              <span className="inline-flex items-center gap-2 text-[13px] font-medium">
                <MousePointer className="size-4 text-primary-ink" aria-hidden />
                {waitLabel}
              </span>
              <span className="flex-1" />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={onSkip}
              >
                {t("skip")}
              </Button>
            </>
          ) : (
            <>
              {mode === "point" && step > 1 && onBack ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                  onClick={onBack}
                >
                  {t("back")}
                </Button>
              ) : null}
              <span className="flex-1" />
              <Button
                type="button"
                size="sm"
                onClick={onNext}
                data-tour-primary=""
              >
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
