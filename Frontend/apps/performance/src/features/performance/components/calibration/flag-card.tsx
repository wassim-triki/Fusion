"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { CalibrationCardDto, CalibrationLevelDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Input } from "@repo/ds/components/ui/input";
import { Check, ChevronDown } from "@repo/ds/icons";
import { AsyncButton } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { reviewHref } from "@/lib/performance-routes";
import { levelTone } from "./level-tone";

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** Up to this many flagged reviews are listed; the rest open from "N more". */
const LISTED = 5;

export interface FlagActions {
  scale: CalibrationLevelDto[];
  pending: boolean;
  onKeep: (card: CalibrationCardDto) => Promise<unknown>;
  onChange: (card: CalibrationCardDto, rating: number, reason: string) => Promise<unknown>;
}

/** The words for a flag: the short reason on a row, the full one when it opens, the level names. */
export function useFlagWords(scale: CalibrationLevelDto[]) {
  const t = useTranslations("calibration.FlagCard");
  const locale = useLocale();
  const one = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const level = (value: number) => scale.find((l) => l.value === value)?.label ?? String(value);
  const short = (card: CalibrationCardDto) => {
    const flag = card.flag;
    const manager = firstName(card.reviewerName);
    return flag.kind === "goals" ? t("why.goals")
      : flag.kind === "moved" ? (flag.lastRating! > card.rating ? t("why.down", { count: flag.lastRating! - card.rating }) : t("why.up", { count: card.rating - flag.lastRating! }))
        : flag.kind === "ratesHigh" ? t("why.ratesHigh", { name: manager }) : t("why.ratesLow", { name: manager });
  };
  const full = (card: CalibrationCardDto) => {
    const flag = card.flag;
    const name = level(card.rating);
    return flag.kind === "goals" ? t("reason.goals", { level: name, grade: `${Math.round((flag.grade ?? 0) * 100)}%` })
      : flag.kind === "moved" ? t("reason.moved", { level: name, move: short(card) })
        : t("reason.average", { level: name, name: firstName(card.reviewerName), manager: one.format(card.where.managerAverage), everyone: one.format(card.where.everyoneAverage) });
  };
  /** An average as the nearest level, with a plus or minus when it sits clear of it. */
  const about = (average: number) => {
    const nearest = Math.round(average);
    const gap = average - nearest;
    return `${level(nearest)}${gap >= 0.2 ? " +" : gap <= -0.2 ? " −" : ""}`;
  };
  return { level, short, full, about };
}

/** The level a review holds, with its colour. */
export function LevelMark({ value, scale, className }: { value: number; scale: CalibrationLevelDto[]; className?: string }) {
  const at = Math.max(0, scale.findIndex((l) => l.value === value));
  return (
    <span className={cn("inline-flex items-center gap-2 type-subsection-title text-foreground", className)}>
      <i aria-hidden className={cn("block size-2.5 rounded-full", levelTone(at, scale.length).dot)} />
      {scale[at]?.label ?? value}
    </span>
  );
}

/**
 * The flagged reviews still to look at (D-186): one row each, the first open. An open row says why, gives the manager's
 * words, keeps the manager's level in one click or changes it with a reason, and shows where the person sits.
 */
export function FlagList({ cards, actions }: { cards: CalibrationCardDto[]; actions: FlagActions }) {
  const t = useTranslations("calibration.FlagCard");
  const words = useFlagWords(actions.scale);
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const [all, setAll] = useState(false);
  const open = chosen === null ? null : chosen && cards.some((c) => c.reviewId === chosen) ? chosen : cards[0]?.reviewId ?? null;
  const shown = all ? cards : cards.slice(0, LISTED);
  return (
    <section className="overflow-hidden rounded-surface bg-card">
      {shown.map((card) => {
        const isOpen = open === card.reviewId;
        return (
          <div key={card.reviewId} className="border-b border-border last:border-b-0">
            <button type="button" aria-expanded={isOpen} onClick={() => setChosen(isOpen ? null : card.reviewId)}
              className="grid w-full grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,0.8fr)_auto] items-center gap-4 px-6 py-3.5 text-start transition-colors hover:bg-inlay/50">
              <span className="flex min-w-0 items-center gap-3">
                <PersonInitials name={card.name} id={card.employeeId} size="md" />
                <span className="grid min-w-0">
                  <b className="truncate type-subsection-title text-foreground">{card.name}</b>
                  <span className="truncate type-body text-muted-foreground">{t("reviewedBy", { name: card.reviewerName })}</span>
                </span>
              </span>
              <span className="truncate type-subsection-title text-foreground">{words.short(card)}</span>
              <LevelMark value={card.rating} scale={actions.scale} className="justify-self-end" />
              <ChevronDown aria-hidden className={cn("size-4 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
            </button>
            {isOpen ? <OpenFlag card={card} actions={actions} words={words} /> : null}
          </div>
        );
      })}
      {!all && cards.length > LISTED ? (
        <button type="button" onClick={() => setAll(true)} className="w-full px-6 py-3.5 text-start type-label text-primary-ink hover:underline">
          {t("more", { count: cards.length - LISTED })}
        </button>
      ) : null}
    </section>
  );
}

function OpenFlag({ card, actions, words }: { card: CalibrationCardDto; actions: FlagActions; words: ReturnType<typeof useFlagWords> }) {
  const t = useTranslations("calibration.FlagCard");
  const [changing, setChanging] = useState(false);
  const manager = firstName(card.reviewerName);
  return (
    <div className="grid gap-6 px-6 pb-6 pt-2 animate-in fade-in-0 duration-200 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid content-start gap-4">
        <p className="type-body text-foreground"><b className="me-2 font-semibold">{t("why.label")}</b>{words.full(card)}</p>
        {card.words ? (
          <div className="grid gap-1.5">
            <b className="type-subsection-title text-foreground">{t("words", { name: manager })}</b>
            <q className="type-narrative text-foreground">{card.words}</q>
          </div>
        ) : null}
        {changing ? (
          <ChangeForm card={card} actions={actions} onCancel={() => setChanging(false)} />
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <AsyncButton variant="outline" pending={actions.pending} onClick={() => void actions.onKeep(card)}>
              <Check aria-hidden className="size-4" />{t("keep", { level: words.level(card.rating) })}
            </AsyncButton>
            <Button variant="outline" onClick={() => setChanging(true)}>{t("change")}</Button>
            <Link href={reviewHref(card.reviewId)} className="ms-auto type-label text-primary-ink hover:underline">{t("readTheReview")}</Link>
          </div>
        )}
      </div>
      <WhereSits card={card} scale={actions.scale} words={words} />
    </div>
  );
}

/** Another level and why: the manager reads the reason. */
export function ChangeForm({ card, actions, onCancel }: { card: CalibrationCardDto; actions: FlagActions; onCancel: () => void }) {
  const t = useTranslations("calibration.FlagCard");
  const [pick, setPick] = useState(card.rating);
  const [why, setWhy] = useState("");
  const level = (value: number) => actions.scale.find((l) => l.value === value)?.label ?? String(value);
  const manager = firstName(card.reviewerName);
  return (
    <div className="grid gap-3 animate-in fade-in-0 duration-200">
      <div role="group" aria-label={t("ratingFor", { name: card.name })} className="inline-flex flex-wrap justify-self-start rounded-control bg-inlay p-[3px]">
        {actions.scale.map((l) => (
          // eslint-disable-next-line no-restricted-syntax -- the rating it had keeps a ring while it changes, which Segmented can't show
          <button key={l.value} type="button" aria-pressed={pick === l.value} onClick={() => setPick(l.value)}
            className={cn("rounded-nested px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground",
              pick === l.value ? "type-control-strong bg-card text-foreground shadow-sm" : "type-control",
              pick !== card.rating && l.value === card.rating && "ring-[1.5px] ring-inset ring-muted-foreground/60")}>
            {l.label}
          </button>
        ))}
      </div>
      <form className="flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); if (pick !== card.rating && why.trim()) void actions.onChange(card, pick, why.trim()); }}>
        <Input autoFocus value={why} onChange={(event) => setWhy(event.target.value)} maxLength={2000}
          placeholder={t("whyPlaceholder", { name: manager })} aria-label={t("why.label")} className="h-9 flex-1" />
        <Button type="button" variant="ghost" onClick={onCancel}>{t("cancel")}</Button>
        <AsyncButton type="submit" pending={actions.pending} disabled={pick === card.rating || !why.trim()}>{t("changeTo", { level: level(pick) })}</AsyncButton>
      </form>
    </div>
  );
}

/** Where the person sits: the manager's rating, the goals' grade, the manager's average and everyone's. */
function WhereSits({ card, scale, words }: { card: CalibrationCardDto; scale: CalibrationLevelDto[]; words: ReturnType<typeof useFlagWords> }) {
  const t = useTranslations("calibration.FlagCard");
  const manager = firstName(card.reviewerName);
  const lowest = scale[0]?.value ?? 1;
  const along = (value: number) => Math.max(0, Math.min(1, (value - lowest + 1) / Math.max(1, scale.length)));
  const w = card.where;
  const rows = [
    { key: "rating", label: t("where.rating", { name: manager }), value: words.level(card.rating), fill: along(card.rating) },
    ...(w.grade === null ? [] : [{ key: "goals", label: t("where.goals"), value: `${Math.round(w.grade * 100)}%`, fill: w.grade }]),
    { key: "manager", label: t("where.manager", { name: manager, count: w.managerPeople }), value: words.about(w.managerAverage), fill: along(w.managerAverage) },
    { key: "everyone", label: t("where.everyone", { count: w.everyoneReviews }), value: words.about(w.everyoneAverage), fill: along(w.everyoneAverage) },
  ];
  return (
    <div className="grid content-start gap-3.5 rounded-inset bg-inlay p-[18px]">
      <b className="type-subsection-title text-foreground">{t("where.title", { name: firstName(card.name) })}</b>
      {rows.map((row) => (
        <div key={row.key} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3 type-body text-foreground">
            <span>{row.label}</span>
            <b className="font-semibold">{row.value}</b>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-card" aria-hidden>
            <i className="block h-full rounded-full bg-primary" style={{ width: `${row.fill * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
