"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { CalibrationCardDto, CalibrationLevelDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Kbd } from "@repo/ds/components/ui/kbd";
import { Check, ChevronDown, ChevronLeft, Gauge, Target, TrendingDown, TrendingUp } from "@repo/ds/icons";
import { AsyncButton, Said } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { reviewHref } from "@/lib/performance-routes";
import { ProgressRing } from "../reviews/review-parts";
import { averageIf, ChangeForm, firstName, gapOf, useCaseWords, type FlagActions } from "./flag-card";

/** The open flagged reviews in queue order: grouped by manager, the group with the widest gap first, the widest first within it. */
export function queueOrder(open: CalibrationCardDto[], scale: CalibrationLevelDto[]) {
  const groups = new Map<string, CalibrationCardDto[]>();
  for (const card of [...open].sort((a, b) => gapOf(b, scale) - gapOf(a, scale))) {
    const list = groups.get(card.reviewerEmployeeId) ?? [];
    list.push(card);
    groups.set(card.reviewerEmployeeId, list);
  }
  return [...groups.values()].sort((a, b) => gapOf(b[0]!, scale) - gapOf(a[0]!, scale) || b.length - a.length);
}

/** A goal's grade as a ring's tone: under half reads as a warning. */
const tone = (grade: number) => (grade < 0.5 ? "warning" : "success");

/**
 * The flagged reviews as a queue (D-70): a manager with more than one sits as a group that opens them together; the
 * reviews looked at fold under them with what was decided and Undo. The queue scrolls on its own beside the desk, so a
 * long round keeps the open review in view.
 */
export function CaseQueue({ groups, decided, selected, group, scale, onSelect, onGroup, onUndo, onFold }: {
  groups: CalibrationCardDto[][];
  decided: CalibrationCardDto[];
  selected: string | null;
  group: string | null;
  scale: CalibrationLevelDto[];
  onSelect: (reviewId: string) => void;
  onGroup: (managerId: string) => void;
  /** None once results are out: a decision then has gone out with them. */
  onUndo?: (card: CalibrationCardDto) => void;
  /** Everything looked at: the list folds back to its rail. */
  onFold?: () => void;
}) {
  const t = useTranslations("calibration.Case");
  const words = useCaseWords(scale);
  const open = groups.reduce((n, g) => n + g.length, 0);
  const [showDecided, setShowDecided] = useState(open === 0);
  const row = (card: CalibrationCardDto) => (
    <QueueRow key={card.reviewId} card={card} on={card.reviewId === selected} onClick={() => onSelect(card.reviewId)}>
      <span className="truncate type-body text-foreground">{card.flag.kind === "goals" ? words.level(card.rating) : words.fact(card)}</span>
    </QueueRow>
  );
  return (
    <nav aria-label={t("queue")} className="grid content-start gap-5 rounded-surface bg-card p-3 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
      {onFold ? (
        <button type="button" onClick={onFold} className="flex items-center gap-2 rounded-control px-2.5 py-2 type-label text-foreground hover:bg-inlay/60">
          <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />{t("fold")}
        </button>
      ) : null}
      {groups.map((cards) => {
        const manager = cards[0]!;
        const together = group === manager.reviewerEmployeeId;
        return (
          <section key={manager.reviewerEmployeeId} aria-label={t("from", { name: manager.reviewerName })} className="grid gap-0.5">
            <div className="flex min-h-7 items-center gap-2.5 px-2.5 pb-1">
              <span className="min-w-0 flex-1 truncate type-label text-foreground" title={t("from", { name: manager.reviewerName })}>{manager.reviewerName}</span>
              {cards.length > 1 ? (
                <button type="button" onClick={() => onGroup(manager.reviewerEmployeeId)} aria-current={together ? "true" : undefined}
                  aria-label={t("together", { count: cards.length, name: firstName(manager.reviewerName) })}
                  className={cn("shrink-0 rounded-full px-2.5 py-0.5 type-meta-strong transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    together ? "bg-primary text-primary-foreground" : "bg-primary-tint text-primary-ink hover:bg-primary/20")}>
                  {t("allCount", { count: cards.length })}
                </button>
              ) : null}
            </div>
            <div className={cn("grid gap-0.5 rounded-control", together && "bg-inlay/60")}>
              {cards.map(row)}
            </div>
          </section>
        );
      })}
      {decided.length ? (
        <div className={cn("grid gap-0.5", open > 0 && "border-t border-border pt-3")}>
          <button type="button" aria-expanded={showDecided} onClick={() => setShowDecided((v) => !v)}
            className="flex items-center justify-between rounded-control px-2.5 py-2 type-label text-foreground hover:bg-inlay/60">
            {t("lookedAt", { count: decided.length })}
            <ChevronDown aria-hidden className={cn("size-4 transition-transform", showDecided && "rotate-180")} />
          </button>
          {showDecided ? decided.map((card) => {
            const d = card.decision!;
            return (
              <QueueRow key={card.reviewId} card={card} on={card.reviewId === selected} onClick={() => onSelect(card.reviewId)}
                after={onUndo ? <button type="button" onClick={() => onUndo(card)} className="shrink-0 type-label text-primary-ink hover:underline">{t("undo")}</button> : <span />}>
                <span className={cn("flex items-center gap-1.5 truncate type-body", d.kept ? "text-foreground" : "text-primary-ink")}>
                  {d.kept ? <Check aria-hidden className="size-3.5 shrink-0 text-success" /> : null}
                  {d.kept ? t("kept", { level: words.level(card.rating) }) : t("changed", { from: words.level(card.rating), to: words.level(d.rating) })}
                </span>
              </QueueRow>
            );
          }) : null}
        </div>
      ) : null}
    </nav>
  );
}

/**
 * What raised the flag, at the row's end so it scans down the queue against the rating: the goals' grade for a goals
 * flag, an arrow for a move since last year, a gauge for how the manager rates.
 */
function FlagMark({ card }: { card: CalibrationCardDto }) {
  const f = card.flag;
  if (f.kind === "goals") {
    const grade = f.grade ?? card.where.grade ?? 0;
    return (
      <span className="flex shrink-0 items-center gap-1.5 text-foreground">
        <Target aria-hidden className="size-3.5" />
        <b className={cn("type-subsection-title tabular-nums", grade < 0.5 && "text-warning")}>{Math.round(grade * 100)}%</b>
      </span>
    );
  }
  const Icon = f.kind === "moved" ? (f.lastRating! > card.rating ? TrendingDown : TrendingUp) : Gauge;
  return <Icon aria-hidden className="size-4 shrink-0 text-foreground" />;
}

function QueueRow({ card, on, onClick, after, children }: {
  card: CalibrationCardDto; on: boolean; onClick: () => void; after?: ReactNode; children: ReactNode;
}) {
  return (
    <div className={cn("relative flex items-center gap-3 rounded-control px-2.5 py-2 transition-colors", on ? "bg-inlay" : "hover:bg-inlay/60")}>
      <button type="button" aria-current={on ? "true" : undefined} onClick={onClick}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-control text-start outline-none after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring">
        <PersonInitials name={card.name} id={card.employeeId} size="sm" />
        <span className="grid min-w-0 gap-0.5">
          <b className="truncate type-label text-foreground">{card.name}</b>
          {children}
        </span>
      </button>
      {after ? <span className="relative">{after}</span> : <FlagMark card={card} />}
    </div>
  );
}

/**
 * One flagged review, laid out for the call (D-70, D-186): the case in one sentence with whether the person agrees;
 * both sides' ratings, overall and per competency, on the scale's levels with the manager's and everyone's averages;
 * the goals behind the grade; both overall summaries; then Keep or another level, previewed before it's confirmed.
 */
export function CaseDesk({ card, actions, changing, preview, onChanging, onPreview }: {
  card: CalibrationCardDto;
  actions: FlagActions;
  changing: boolean;
  preview: number | null;
  onChanging: (on: boolean) => void;
  onPreview: (to: number | null) => void;
}) {
  const t = useTranslations("calibration.Case");
  const words = useCaseWords(actions.scale);
  const manager = firstName(card.reviewerName);
  const grade = card.where.grade;
  const decided = card.decision;
  const own = words.own(card);
  return (
    <article aria-label={card.name} className="grid min-w-0 gap-7 rounded-surface bg-card p-surface animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
      <header className="flex flex-wrap items-center gap-4">
        <PersonInitials name={card.name} id={card.employeeId} size="xl" />
        <div className="grid min-w-0 flex-1 gap-1">
          <h2 className="type-page-title text-foreground">{card.name}</h2>
          <p className="type-body text-foreground">
            {card.jobTitle ? t("roleReviewedBy", { role: card.jobTitle, name: card.reviewerName }) : t("reviewedBy", { name: card.reviewerName })}
          </p>
        </div>
        <Link href={reviewHref(card.reviewId)} target="_blank" rel="noreferrer" className="shrink-0 type-subsection-title text-primary-ink underline-offset-4 hover:underline">
          {t("openFullReview")}
        </Link>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-6 rounded-inset bg-inlay px-6 py-5">
        <div className="grid max-w-[52ch] gap-2">
          <p className="type-section-title text-foreground">{words.headline(card)}</p>
          {own ? <p className="type-section-title text-foreground">{own}</p> : null}
        </div>
        {grade !== null ? <ProgressRing value={Math.round(grade * 100)} size={72} tone={tone(grade)} /> : null}
      </div>

      <Ratings card={card} scale={actions.scale} preview={preview} />

      {card.goals.length ? <Goals card={card} /> : null}

      {card.summary || card.selfSummary ? (
        <div className={cn("grid gap-3", card.summary && card.selfSummary && "md:grid-cols-2")}>
          {card.summary ? <Summary name={card.reviewerName} id={card.reviewerEmployeeId} text={card.summary} /> : null}
          {card.selfSummary ? <Summary name={card.name} id={card.employeeId} text={card.selfSummary} /> : null}
        </div>
      ) : null}

      <div className="border-t border-border pt-6">
        {decided ? (
          <p className="type-body text-foreground">
            {decided.kept ? t("keptLong", { level: words.level(card.rating), manager }) : t("changedLong", { to: words.level(decided.rating), manager })}
            {decided.reason ? <> <q className="font-serif">{decided.reason}</q></> : null}
          </p>
        ) : changing ? (
          <ChangeForm card={card} actions={actions} onPick={onPreview} onCancel={() => onChanging(false)} />
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <AsyncButton pending={actions.pending} onClick={() => void actions.onKeep(card)}>
              <Check data-icon="inline-start" aria-hidden />{t("keep", { level: words.level(card.rating) })}
              <Kbd aria-hidden className="ms-1 bg-primary-foreground/20 text-primary-foreground">K</Kbd>
            </AsyncButton>
            <Button variant="outline" onClick={() => onChanging(true)}>
              {t("change")}<Kbd aria-hidden className="ms-1">C</Kbd>
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

/**
 * Both sides' ratings on the scale's levels: a row for the overall level and one per competency the round asked
 * about, the manager's face and the person's own in their level's column; then the manager's average and everyone's
 * on the same axis. A level being previewed shows on the overall row and moves the manager's average.
 */
function Ratings({ card, scale, preview }: { card: CalibrationCardDto; scale: CalibrationLevelDto[]; preview: number | null }) {
  const t = useTranslations("calibration.Case");
  const words = useCaseWords(scale);
  const levels = [...scale].sort((a, b) => a.value - b.value);
  const lowest = levels[0]?.value ?? 1;
  const manager = firstName(card.reviewerName);
  const name = firstName(card.name);
  const now = preview ?? card.decision?.rating ?? null;
  const average = preview ? averageIf(card, preview) : card.where.managerAverage;
  const at = (value: number) => `${((value - lowest + 0.5) / levels.length) * 100}%`;
  const columns = { gridTemplateColumns: `minmax(112px, 168px) repeat(${levels.length}, minmax(52px, 1fr))` };
  const last = card.flag.kind === "moved" ? card.flag.lastRating : null;
  const rows = [
    { key: "overall", label: t("overall"), rating: card.rating as number | null, self: card.selfRating, strong: true },
    ...card.competencies.map((c) => ({ key: c.name, label: c.name, rating: c.rating, self: c.selfRating, strong: false })),
  ];
  const managerFace = (big: boolean) => <PersonInitials name={card.reviewerName} id={card.reviewerEmployeeId} size={big ? "sm" : "xs"} className="ring-2 ring-primary" />;
  const ownFace = (big: boolean) => <PersonInitials name={card.name} id={card.employeeId} size={big ? "sm" : "xs"} />;
  const anyOwn = rows.some((r) => r.self !== null);
  return (
    <section aria-label={t("ratings")} className="-mx-1 overflow-x-auto px-1 pb-1">
      <div className="grid min-w-[560px] items-center gap-1.5" style={columns}>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 self-end pb-1 type-label text-foreground">
          <span className="flex items-center gap-1.5">{managerFace(false)}{manager}</span>
          {anyOwn ? <span className="flex items-center gap-1.5">{ownFace(false)}{name}</span> : null}
        </span>
        {levels.map((l) => <span key={l.value} className="self-end pb-1 text-center type-meta leading-tight text-foreground">{l.label}</span>)}

        {rows.map((row) => {
          const target = row.strong && now !== null ? now : row.rating;
          return (
            <div key={row.key} className="contents">
              <span className={cn("truncate pe-2 text-foreground", row.strong ? "type-subsection-title" : "type-body")} title={row.label}>{row.label}</span>
              {levels.map((l) => {
                const ghost = row.strong && now !== null && now !== row.rating && l.value === now;
                return (
                  <div key={l.value} aria-hidden className={cn("flex items-center justify-center gap-1 rounded-nested transition-colors duration-300",
                    row.strong ? "h-11" : "h-9", l.value === target ? "bg-primary/15" : "bg-inlay/60")}>
                    {l.value === row.rating ? managerFace(row.strong) : null}
                    {ghost ? <i className="block size-7 rounded-full border-2 border-dashed border-primary animate-in fade-in-0 zoom-in-90" /> : null}
                    {l.value === row.self ? ownFace(row.strong) : null}
                  </div>
                );
              })}
            </div>
          );
        })}
        {last ? (
          <div className="contents">
            <span className="truncate pe-2 type-body text-foreground">{card.flag.lastCycle ?? t("lastYear")}</span>
            {levels.map((l) => (
              <div key={l.value} aria-hidden className="flex h-9 items-center justify-center rounded-nested bg-inlay/60">
                {l.value === last ? <i className="block size-4 rounded-full border-2 border-primary bg-card" /> : null}
              </div>
            ))}
          </div>
        ) : null}

        <span className="mt-3 truncate pe-2 type-body text-foreground" title={t("managerPeople", { count: card.where.managerPeople })}>{t("managerAverage", { name: manager })}</span>
        <AverageTrack at={at(average)} value={words.one.format(average)} span={levels.length} first
          tone={card.flag.kind === "ratesHigh" || card.flag.kind === "ratesLow" ? "warning" : "primary"} />
        <span className="truncate pe-2 type-body text-foreground">{t("everyoneAverage")}</span>
        <AverageTrack at={at(card.where.everyoneAverage)} value={words.one.format(card.where.everyoneAverage)} span={levels.length} tone="muted" />
      </div>
    </section>
  );
}

function AverageTrack({ at, value, span, tone: kind, first }: { at: string; value: string; span: number; tone: "primary" | "warning" | "muted"; first?: boolean }) {
  return (
    <div className={cn("relative h-9", first && "mt-3")} style={{ gridColumn: `2 / span ${span}` }}>
      <i aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-border" />
      <span className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 transition-[inset-inline-start] duration-500 rtl:translate-x-1/2" style={{ insetInlineStart: at }}>
        <i aria-hidden className={cn("block size-3.5 rounded-full ring-4 ring-card", kind === "muted" ? "bg-muted-foreground/60" : kind === "warning" ? "bg-warning" : "bg-primary")} />
      </span>
      <b className="absolute top-1/2 ms-4 -translate-y-1/2 type-label tabular-nums text-foreground transition-[inset-inline-start] duration-500" style={{ insetInlineStart: at }}>{value}</b>
    </div>
  );
}

const GOALS_SHOWN = 5;

/** The goals behind the grade, heaviest first: each with its own grade, so the one that pulled it down is plain. */
function Goals({ card }: { card: CalibrationCardDto }) {
  const t = useTranslations("calibration.Case");
  const [all, setAll] = useState(false);
  const shown = all ? card.goals : card.goals.slice(0, GOALS_SHOWN);
  return (
    <section aria-label={t("goalsOf", { name: firstName(card.name) })} className="grid">
      <h3 className="pb-3 type-section-title text-foreground">{t("goalsOf", { name: firstName(card.name) })}</h3>
      {shown.map((goal, i) => (
        <div key={`${goal.title}-${i}`} className="flex items-center gap-4 border-t border-border py-3"
          title={goal.weight !== null ? t("weighs", { weight: Math.round(goal.weight) }) : undefined}>
          <span className="min-w-0 flex-1 type-body text-foreground">{goal.title}</span>
          <span aria-hidden className="h-1.5 w-28 shrink-0 overflow-hidden rounded-full bg-inlay">
            <i className={cn("block h-full rounded-full", tone(goal.grade) === "warning" ? "bg-warning" : "bg-success")} style={{ width: `${Math.min(100, goal.grade * 100)}%` }} />
          </span>
          <b className="w-12 shrink-0 text-end type-subsection-title tabular-nums text-foreground">{Math.round(goal.grade * 100)}%</b>
        </div>
      ))}
      {card.goals.length > GOALS_SHOWN ? (
        <Button variant="ghost" className="justify-self-start" onClick={() => setAll((v) => !v)}>
          {all ? t("fewerGoals") : t("moreGoals", { count: card.goals.length - GOALS_SHOWN })}
        </Button>
      ) : null}
    </section>
  );
}

const LONG = 420;

function Summary({ name, id, text }: { name: string; id: string; text: string }) {
  const t = useTranslations("calibration.Case");
  const [all, setAll] = useState(false);
  const long = text.length > LONG;
  return (
    <figure className="grid content-start gap-3 rounded-inset bg-inlay px-5 py-4">
      <figcaption className="flex items-center gap-2 type-label text-foreground">
        <PersonInitials name={name} id={id} size="xs" />{t("overallOf", { name: firstName(name) })}
      </figcaption>
      <Said className={cn(!all && long && "line-clamp-6")}>{text}</Said>
      {long ? (
        <button type="button" onClick={() => setAll((v) => !v)} className="justify-self-start type-label text-primary-ink hover:underline">
          {all ? t("readLess") : t("readAll")}
        </button>
      ) : null}
    </figure>
  );
}

/**
 * One manager's flagged reviews together: when the same manager is behind several, the pattern is the question, so
 * their average against everyone's comes first, then each review in a line, and Keep all answers it once.
 */
export function GroupDesk({ cards, actions, onKeepAll, onOpen }: {
  cards: CalibrationCardDto[];
  actions: FlagActions;
  onKeepAll: (cards: CalibrationCardDto[]) => Promise<unknown>;
  onOpen: (reviewId: string) => void;
}) {
  const t = useTranslations("calibration.Group");
  const words = useCaseWords(actions.scale);
  const first = cards[0]!;
  const manager = firstName(first.reviewerName);
  const alike = cards.every((c) => c.rating === first.rating && c.flag.kind === first.flag.kind);
  return (
    <article aria-label={first.reviewerName} className="grid min-w-0 gap-6 rounded-surface bg-card p-surface animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
      <header className="flex items-center gap-4">
        <PersonInitials name={first.reviewerName} id={first.reviewerEmployeeId} size="xl" />
        <div className="grid min-w-0 gap-1">
          <h2 className="type-page-title text-foreground">{t("title", { name: first.reviewerName, count: cards.length })}</h2>
          <p className="type-body text-foreground">
            {t("average", { name: manager, average: words.one.format(first.where.managerAverage), count: first.where.managerPeople, everyone: words.one.format(first.where.everyoneAverage) })}
          </p>
        </div>
      </header>
      {alike ? <p className="rounded-inset bg-inlay px-6 py-5 type-section-title text-foreground">{t(`alike.${first.flag.kind}`, { level: words.level(first.rating), count: cards.length })}</p> : null}
      <div className="grid gap-1">
        {cards.map((card) => (
          <button key={card.reviewId} type="button" onClick={() => onOpen(card.reviewId)}
            className="flex items-center gap-3 rounded-control px-3 py-2.5 text-start transition-colors outline-none hover:bg-inlay/60 focus-visible:ring-2 focus-visible:ring-ring">
            <PersonInitials name={card.name} id={card.employeeId} size="md" />
            <span className="grid min-w-0 flex-1">
              <b className="truncate type-label text-foreground">{card.name}</b>
              <span className="truncate type-body text-foreground">{words.fact(card)}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 border-t border-border pt-6">
        <AsyncButton pending={actions.pending} onClick={() => void onKeepAll(cards)}>
          <Check data-icon="inline-start" aria-hidden />{t("keepAll", { count: cards.length, name: manager })}
        </AsyncButton>
        <Button variant="outline" onClick={() => onOpen(first.reviewId)}>{t("lookAtEach")}</Button>
      </div>
    </article>
  );
}
