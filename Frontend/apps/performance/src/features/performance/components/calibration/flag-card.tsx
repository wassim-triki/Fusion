"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { CalibrationCardDto, CalibrationLevelDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { AsyncButton } from "@repo/ds/shell";

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export interface FlagActions {
  scale: CalibrationLevelDto[];
  pending: boolean;
  onKeep: (card: CalibrationCardDto) => Promise<unknown>;
  onChange: (card: CalibrationCardDto, rating: number, reason: string) => Promise<unknown>;
}

/** The words for a flagged review: its level, and the one fact that put it here. */
export function useCaseWords(scale: CalibrationLevelDto[]) {
  const t = useTranslations("calibration.Case");
  const locale = useLocale();
  const one = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const level = (value: number) => scale.find((l) => l.value === value)?.label ?? String(value);
  const grade = (card: CalibrationCardDto) => `${Math.round((card.flag.grade ?? card.where.grade ?? 0) * 100)}%`;
  const fact = (card: CalibrationCardDto) => {
    const f = card.flag;
    const args = { level: level(card.rating), name: firstName(card.reviewerName) };
    if (f.kind === "goals") return t(gradeGap(card, scale) >= 0 ? "fact.highLow" : "fact.lowHigh", { ...args, grade: grade(card) });
    if (f.kind === "moved") return t(f.lastRating! > card.rating ? "fact.down" : "fact.up", { ...args, last: level(f.lastRating!) });
    return t(f.kind === "ratesHigh" ? "fact.ratesHigh" : "fact.ratesLow", args);
  };
  return { level, fact, one };
}

/** How far a rating's place on the scale sits above the goals' grade; below it, negative. */
export function gradeGap(card: CalibrationCardDto, scale: CalibrationLevelDto[]) {
  const place = Math.max(0, scale.findIndex((l) => l.value === card.rating)) / Math.max(1, scale.length - 1);
  return place - (card.flag.grade ?? card.where.grade ?? 0);
}

/**
 * How far a flag sits from what the record says, 0 to 1, so the widest gaps come first: the rating's place on the
 * scale against the goals' grade, the move in levels, or the manager's average against everyone's.
 */
export function gapOf(card: CalibrationCardDto, scale: CalibrationLevelDto[]) {
  const span = Math.max(1, scale.length - 1);
  const at = (value: number) => Math.max(0, scale.findIndex((l) => l.value === value)) / span;
  const f = card.flag;
  if (f.kind === "goals") return Math.abs(gradeGap(card, scale));
  if (f.kind === "moved") return Math.abs(at(card.rating) - at(f.lastRating ?? card.rating));
  return Math.abs(card.where.managerAverage - card.where.everyoneAverage) / span;
}

/**
 * Another level and why: picking a level previews it on the page (the manager's rating) before
 * anything is saved; the manager reads the reason.
 */
export function ChangeForm({ card, actions, onPick, onCancel }: {
  card: CalibrationCardDto;
  actions: FlagActions;
  onPick: (to: number | null) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("calibration.Change");
  const words = useCaseWords(actions.scale);
  const [pick, setPick] = useState(card.rating);
  const [why, setWhy] = useState("");
  const manager = firstName(card.reviewerName);
  const moved = pick !== card.rating;
  const choose = (value: number) => {
    setPick(value);
    onPick(value === card.rating ? null : value);
  };
  const submit = () => {
    if (moved && why.trim()) void actions.onChange(card, pick, why.trim());
  };
  return (
    <div className="grid gap-4 animate-in fade-in-0 duration-200">
      <div role="group" aria-label={t("ratingFor", { name: card.name })} className="grid gap-1.5 max-sm:grid-cols-1!" style={{ gridTemplateColumns: `repeat(${actions.scale.length}, minmax(0, 1fr))` }}>
        {actions.scale.map((l) => (
          // eslint-disable-next-line no-restricted-syntax -- the manager's level stays marked while another is picked, which Segmented can't show
          <button key={l.value} type="button" aria-pressed={pick === l.value} onClick={() => choose(l.value)}
            className={cn("min-h-11 rounded-control px-2 py-2 text-center leading-tight transition-colors",
              pick === l.value ? "type-control-strong bg-primary text-primary-foreground" : "type-control bg-inlay text-foreground hover:bg-inlay/70",
              moved && l.value === card.rating && "text-muted-foreground line-through decoration-1")}>
            {l.label}
          </button>
        ))}
      </div>
      <form className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <Textarea voice="narrative" value={why} onChange={(event) => setWhy(event.target.value)} maxLength={2000} rows={2}
          onKeyDown={(event) => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); submit(); } }}
          placeholder={t("whyPlaceholder", { name: manager })} aria-label={t("why")} />
        <div className="flex flex-wrap items-center gap-2.5">
          <AsyncButton type="submit" pending={actions.pending} disabled={!moved || !why.trim()}>
            {moved ? t("changeTo", { level: words.level(pick) }) : t("pickALevel")}
          </AsyncButton>
          <Button type="button" variant="outline" onClick={() => { onPick(null); onCancel(); }}>{t("cancel")}</Button>
        </div>
      </form>
    </div>
  );
}
