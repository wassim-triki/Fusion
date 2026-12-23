"use client";

import { useLayoutEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { CalibrationCardDto, CalibrationLevelDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Spinner } from "@repo/ds/components/ui/spinner";
import { Check } from "@repo/ds/icons";
import { PersonInitials } from "@repo/performance-ui";
import { firstName, gapOf, gradeGap, useCaseWords } from "./flag-card";

export type CaseReason = "highLow" | "lowHigh" | "up" | "down" | "ratesHigh" | "ratesLow";
export interface CaseGroup { key: string; reason: CaseReason; manager: string; cards: CalibrationCardDto[] }

const ORDER: CaseReason[] = ["highLow", "lowHigh", "up", "down", "ratesHigh", "ratesLow"];

/**
 * The flagged reviews by why they stand out: a rating against the goals, a move since last year, or a manager who rates
 * unlike everyone (a group each). Decided ones keep their place, so the row never moves under the reader.
 */
export function caseGroups(flagged: CalibrationCardDto[], scale: CalibrationLevelDto[]): CaseGroup[] {
  const groups = new Map<string, CaseGroup>();
  for (const card of [...flagged].sort((a, b) => gapOf(b, scale) - gapOf(a, scale) || a.name.localeCompare(b.name))) {
    const { kind, lastRating } = card.flag;
    const reason: CaseReason = kind === "goals" ? (gradeGap(card, scale) >= 0 ? "highLow" : "lowHigh")
      : kind === "moved" ? (card.rating > (lastRating ?? card.rating) ? "up" : "down") : kind;
    const key = kind === "ratesHigh" || kind === "ratesLow" ? `${reason}:${card.reviewerEmployeeId}` : reason;
    const group = groups.get(key) ?? { key, reason, manager: card.reviewerName, cards: [] };
    group.cards.push(card);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => ORDER.indexOf(a.reason) - ORDER.indexOf(b.reason));
}

/**
 * The queue: each rating to check as a tile saying whose it is and why it stands out, then what was decided. A manager
 * who rates unlike everyone is one question, so their reviews share a frame that says it once. The open one is filled, and the fill slides to the next. Its card shares its edges with the review below.
 */
export function CaseStrip({ groups, scale, selected, saving, onSelect, onKeepAll }: {
  groups: CaseGroup[]; scale: CalibrationLevelDto[]; selected: string | null; saving: ReadonlySet<string>; onSelect: (reviewId: string) => void;
  /** A manager who rates unlike everyone is one question: their reviews can be kept in one go. */
  onKeepAll: (cards: CalibrationCardDto[]) => void;
}) {
  const t = useTranslations("calibration.Strip");
  const words = useCaseWords(scale);
  const cards = groups.flatMap((group) => group.cards);
  const waiting = (card: CalibrationCardDto) => !card.decision && !saving.has(card.reviewId);
  const left = cards.filter(waiting).length;
  const { track, fill } = useSlidingFill(selected);
  const says = (card: CalibrationCardDto, why: string) => !card.decision ? why
    : t(card.decision.kept ? "kept" : "changed", { level: words.level(card.decision.rating) });
  const tile = { selected, saving, onSelect };
  return (
    <nav aria-labelledby="calibration-queue" className="grid gap-4 rounded-surface bg-card p-surface">
      <h2 id="calibration-queue" aria-live="polite" className="type-section-title text-foreground">
        {left === cards.length ? t("title", { count: left }) : left ? t("left", { left, total: cards.length }) : t("done", { count: cards.length })}
      </h2>
      <div className="-m-1 overflow-x-auto p-1">
        <div ref={track} className="relative flex gap-3">
          <span ref={fill} aria-hidden className="pointer-events-none absolute start-0 top-0 z-[1] rounded-control bg-primary-tint opacity-0" />
          {groups.map((group) => {
            if (group.reason !== "ratesHigh" && group.reason !== "ratesLow")
              return group.cards.map((card) => <Tile key={card.reviewId} card={card} framed={false} says={says(card, words.fact(card))} {...tile} />);
            const open = group.cards.filter(waiting);
            const { managerAverage, everyoneAverage } = group.cards[0]!.where;
            return (
              <section key={group.key} aria-labelledby={`why-${group.key}`} className="grid content-between gap-1 rounded-control bg-inlay p-2"
                style={{ flex: `${group.cards.length} 1 ${Math.max(2, group.cards.length) * 157}px` }}>
                <div className="flex min-h-control-sm items-center gap-2.5 ps-2">
                  <span aria-hidden className="contents"><PersonInitials name={group.manager} id={group.cards[0]!.reviewerEmployeeId} size="xs" /></span>
                  <h3 id={`why-${group.key}`} className="min-w-0 flex-1 type-label text-foreground">
                    {t(group.reason, { name: firstName(group.manager), average: words.one.format(managerAverage), everyone: words.one.format(everyoneAverage) })}
                  </h3>
                  {open.length > 1 ? <Button size="sm" variant="outline" onClick={() => onKeepAll(open)}>{t("keepAll", { count: open.length })}</Button> : null}
                </div>
                <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${group.cards.length}, minmax(140px, 1fr))` }}>
                  {group.cards.map((card) => <Tile key={card.reviewId} card={card} framed says={says(card, words.level(card.rating))} {...tile} />)}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

/** One person in the queue: on its own, or `framed` inside their manager's group, which already has the fill. */
function Tile({ card, says, framed, selected, saving, onSelect }: {
  card: CalibrationCardDto; says: string; framed: boolean; selected: string | null; saving: ReadonlySet<string>; onSelect: (reviewId: string) => void;
}) {
  return (
    <button type="button" data-review={card.reviewId} title={card.name} aria-current={card.reviewId === selected ? "true" : undefined} onClick={() => onSelect(card.reviewId)}
      className={cn("grid content-start rounded-control text-start outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
        framed ? "gap-1.5 p-2" : "max-w-72 min-w-44 flex-[1_1_188px] gap-2.5 bg-inlay p-3")}>
      <span className="relative z-[2] flex min-w-0 items-center gap-2.5">
        <span aria-hidden className="contents"><PersonInitials name={card.name} id={card.employeeId} size={framed ? "sm" : "md"} /></span>
        <span className="min-w-0 flex-1 truncate type-subsection-title text-foreground">{firstName(card.name)}</span>
        {saving.has(card.reviewId) && !card.decision ? <Spinner className="size-4 shrink-0" /> : card.decision ? <Check aria-hidden className="size-5 shrink-0 text-success animate-in zoom-in-50 duration-300" /> : null}
      </span>
      <span className="relative z-[2] type-control text-foreground">{says}</span>
    </button>
  );
}

/** One fill behind the open tile: it slides when another opens, fades when none is, and follows the row's size. */
function useSlidingFill(selected: string | null) {
  const track = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const shown = useRef(false);
  useLayoutEffect(() => {
    const row = track.current;
    const mark = fill.current;
    if (!row || !mark) return;
    const tile = selected ? row.querySelector<HTMLElement>(`[data-review="${selected}"]`) : null;
    const place = (slide: boolean) => {
      if (!tile) { mark.style.opacity = "0"; shown.current = false; return; }
      const from = row.getBoundingClientRect();
      const to = tile.getBoundingClientRect();
      // `start-0` is the right edge in a right-to-left page.
      const x = getComputedStyle(row).direction === "rtl" ? to.right - from.right : to.left - from.left;
      mark.style.transition = slide && shown.current ? "transform 300ms cubic-bezier(0.2, 0, 0, 1), width 300ms, opacity 200ms" : "opacity 200ms";
      mark.style.transform = `translate(${x}px, ${to.top - from.top}px)`;
      mark.style.width = `${to.width}px`;
      mark.style.height = `${to.height}px`;
      mark.style.opacity = "1";
      shown.current = true;
    };
    place(true);
    tile?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    let first = true;
    const observer = new ResizeObserver(() => { if (first) first = false; else place(false); });
    observer.observe(row);
    return () => observer.disconnect();
  }, [selected]);
  return { track, fill };
}
