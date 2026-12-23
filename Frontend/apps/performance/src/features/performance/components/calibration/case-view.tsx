"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { CalibrationCardDto, CalibrationLevelDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { ArrowRight, Check } from "@repo/ds/icons";
import { AsyncButton, Said } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { reviewHref } from "@/lib/performance-routes";
import { ChangeForm, firstName, useCaseWords, type FlagActions } from "./flag-card";

/**
 * One flagged review as one comparison (B-839): is this rating fair? What the manager says on one side, what doesn't
 * fit it on the other (the goals, the manager's own average, last year), row against row, with Keep and Change beside
 * the question.
 */
export function CaseView({ card, actions, changing, preview, undoing, next, onChanging, onPreview, onUndo }: {
  card: CalibrationCardDto;
  actions: FlagActions;
  changing: boolean;
  preview: number | null;
  undoing: boolean;
  /** Where to go once this one is decided: the next to check, or the results. */
  next: { label: string; pending: boolean; go: () => void };
  onChanging: (on: boolean) => void;
  onPreview: (to: number | null) => void;
  /** None once results are out: a decision then has gone out with them. */
  onUndo?: () => void;
}) {
  const t = useTranslations("calibration.Case");
  const words = useCaseWords(actions.scale);
  const name = firstName(card.name);
  const manager = firstName(card.reviewerName);
  const decided = card.decision;
  const level = words.level(card.rating);
  return (
    <article aria-label={card.name} className="grid gap-6 rounded-surface bg-card p-surface animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <PersonInitials name={card.name} id={card.employeeId} size="xl" />
        <div className="grid min-w-64 flex-1 gap-1">
          <h2 className="type-page-title text-foreground">{t("question", { level, name })}</h2>
          <p className="type-body text-foreground">
            {card.jobTitle ? t("who", { name: card.name, role: card.jobTitle }) : card.name}
          </p>
        </div>
        {decided ? (
          <div role="status" className="flex flex-wrap items-center gap-2.5 animate-in fade-in-0 duration-300">
            <span className="me-2 flex items-center gap-2 type-section-title text-foreground">
              <Check aria-hidden className="size-5 text-success" />
              {decided.kept ? t("kept", { level }) : t("changed", { from: level, to: words.level(decided.rating) })}
            </span>
            {onUndo ? <AsyncButton size="lg" variant="outline" pending={undoing} onClick={onUndo}>{t("undo")}</AsyncButton> : null}
            <AsyncButton size="lg" writes={false} pending={next.pending} pendingLabel={next.label} onClick={next.go}>{next.label}<ArrowRight data-icon="inline-end" aria-hidden className="rtl:rotate-180" /></AsyncButton>
          </div>
        ) : changing ? null : (
          <div className="flex flex-wrap items-center gap-2.5">
            <AsyncButton size="lg" pending={actions.pending} onClick={() => void actions.onKeep(card)}>{t("keep", { level })}</AsyncButton>
            <Button size="lg" variant="outline" onClick={() => onChanging(true)}>{t("change")}</Button>
          </div>
        )}
      </header>

      {changing && !decided ? <ChangeForm card={card} actions={actions} onPick={onPreview} onCancel={() => onChanging(false)} /> : null}
      {decided?.reason ? (
        <div className="grid gap-1.5">
          <h3 className="type-label text-foreground">{t("whyChanged")}</h3>
          <Said>{decided.reason}</Said>
        </div>
      ) : null}

      {/* The two sides share their rows, so each part sits across from its answer. */}
      <div className="grid gap-4 lg:grid-cols-2 lg:grid-rows-[auto_auto_auto]">
        <Side label={t("ratingOf", { name: manager })}>
          <Rating card={card} scale={actions.scale} now={preview ?? decided?.rating ?? card.rating} />
          <Lines title={card.flag.kind === "goals" ? undefined : t("competencies")} items={card.competencies.filter((c) => c.rating !== null).map((c) => ({ key: c.name, label: c.name, value: words.level(c.rating!) }))} />
          <Words person={{ name: card.reviewerName, id: card.reviewerEmployeeId }} caption={manager} text={card.summary} />
        </Side>
        <Side label={t("against", { name })}>
          <Against card={card} scale={actions.scale} />
          <Lines title={card.flag.kind === "goals" ? undefined : t("goalsOf", { name })} items={card.goals.map((g, i) => ({ key: `${g.title}-${i}`, label: g.title, value: percent(g.grade) }))} />
          <Words person={{ name: card.name, id: card.employeeId }} text={card.selfSummary}
            caption={card.selfRating === null ? name : card.selfRating === card.rating ? t("ownSame", { name, level }) : t("own", { name, level: words.level(card.selfRating) })} />
        </Side>
      </div>

      <Link href={reviewHref(card.reviewId)} target="_blank" rel="noreferrer" className="justify-self-start type-subsection-title text-primary-ink underline-offset-4 hover:underline">
        {t("openFullReview")}
      </Link>
    </article>
  );
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

function Side({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="grid content-start gap-6 rounded-inset bg-inlay px-6 py-5 lg:row-span-3 lg:grid-rows-subgrid">
      {children}
    </section>
  );
}

/** A side's one big fact: what it is, the fact itself, and a bar that draws it. */
function Fact({ label, value, children }: { label: string; value: ReactNode; children: ReactNode }) {
  return (
    <div className="grid content-start gap-3">
      <span className="type-label text-foreground">{label}</span>
      <span className="type-display text-foreground">{value}</span>
      {children}
    </div>
  );
}

/** The company's levels as steps, filled up to the one given. */
function Steps({ scale, value, muted }: { scale: CalibrationLevelDto[]; value: number; muted?: boolean }) {
  return (
    <span aria-hidden className="grid gap-1" style={{ gridTemplateColumns: `repeat(${scale.length}, minmax(0, 1fr))` }}>
      {[...scale].sort((a, b) => a.value - b.value).map((l) => (
        <i key={l.value} title={l.label} className={cn("block h-2.5 rounded-full transition-colors duration-300", l.value > value ? "bg-card" : muted ? "bg-primary/40" : "bg-primary")} />
      ))}
    </span>
  );
}

/** The manager's rating; while another level is picked, and once changed, the old one stays struck beside the new. */
function Rating({ card, scale, now }: { card: CalibrationCardDto; scale: CalibrationLevelDto[]; now: number }) {
  const t = useTranslations("calibration.Case");
  const words = useCaseWords(scale);
  return (
    <Fact label={t("ratingOf", { name: firstName(card.reviewerName) })}
      value={now === card.rating ? words.level(now) : (
        <span className="flex flex-wrap items-baseline gap-x-3"><span className="text-primary-ink">{words.level(now)}</span><s className="type-section-title text-foreground decoration-1">{words.level(card.rating)}</s></span>
      )}>
      <Steps scale={scale} value={now} />
    </Fact>
  );
}

/** What the rating is held against: the goals reached, last year's level, or how this manager rates next to everyone. */
function Against({ card, scale }: { card: CalibrationCardDto; scale: CalibrationLevelDto[] }) {
  const t = useTranslations("calibration.Case");
  const words = useCaseWords(scale);
  const { flag, where } = card;
  if (flag.kind === "goals") {
    const grade = flag.grade ?? where.grade ?? 0;
    return (
      <Fact label={t("goalsReached")} value={percent(grade)}>
        <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-card">
          <i className={cn("block h-full rounded-full", grade < 0.5 ? "bg-warning" : "bg-success")} style={{ width: `${Math.min(100, grade * 100)}%` }} />
        </span>
      </Fact>
    );
  }
  if (flag.kind === "moved")
    return <Fact label={flag.lastCycle ?? t("lastYear")} value={words.level(flag.lastRating!)}><Steps scale={scale} value={flag.lastRating!} muted /></Fact>;
  const lowest = Math.min(...scale.map((l) => l.value));
  const along = (value: number) => `${((value - lowest + 1) / scale.length) * 100}%`;
  return (
    <Fact label={t("averageOf", { name: firstName(card.reviewerName) })}
      value={(
        <span className="flex flex-wrap items-baseline gap-x-4">{words.one.format(where.managerAverage)}
          <span className="type-section-title">{t("everyone", { average: words.one.format(where.everyoneAverage) })}</span>
        </span>
      )}>
      <span aria-hidden className="relative block h-2.5 rounded-full bg-card">
        <i className="absolute inset-y-0 start-0 block rounded-full bg-warning" style={{ width: along(where.managerAverage) }} />
        <i className="absolute -inset-y-1.5 block w-1 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-inlay rtl:translate-x-1/2" style={{ insetInlineStart: along(where.everyoneAverage) }} />
      </span>
    </Fact>
  );
}

const SHOWN = 5;

/** A side's parts, one line each: the skills behind the rating, the goals behind the figure. */
function Lines({ title, items }: { title?: string; items: { key: string; label: string; value: string }[] }) {
  const t = useTranslations("calibration.Case");
  const [all, setAll] = useState(false);
  return (
    <div className="grid content-start">
      {title && items.length ? <h3 className="pb-1 type-label text-foreground">{title}</h3> : null}
      <ul className="grid divide-y divide-border">
        {(all ? items : items.slice(0, SHOWN)).map((item) => (
          <li key={item.key} className="flex items-baseline justify-between gap-6 py-2.5">
            <span className="min-w-0 type-body text-foreground">{item.label}</span>
            <b className={"shrink-0 type-subsection-title tabular-nums text-foreground"}>{item.value}</b>
          </li>
        ))}
      </ul>
      {items.length > SHOWN ? (
        <Button variant="ghost" className="mt-1 justify-self-start" onClick={() => setAll((v) => !v)}>{all ? t("showLess") : t("showMore", { count: items.length - SHOWN })}</Button>
      ) : null}
    </div>
  );
}

const LONG = 420;

/** What this side's person wrote overall. */
function Words({ person, caption, text }: { person: { name: string; id: string }; caption: string; text: string | null }) {
  const t = useTranslations("calibration.Case");
  const [all, setAll] = useState(false);
  const long = (text?.length ?? 0) > LONG;
  return (
    <figure className="grid content-start gap-2.5">
      <figcaption className="flex items-center gap-2.5 type-label text-foreground"><PersonInitials name={person.name} id={person.id} size="sm" />{caption}</figcaption>
      {text ? <Said className={cn(!all && long && "line-clamp-6")}>{text}</Said> : null}
      {long ? (
        <button type="button" onClick={() => setAll((v) => !v)} className="justify-self-start type-label text-primary-ink hover:underline">{all ? t("readLess") : t("readAll")}</button>
      ) : null}
    </figure>
  );
}
