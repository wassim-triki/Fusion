"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type {
  MeasurementInput,
  MeasurementMethod,
  YearSetupCandidateDto,
  YearSetupDto,
} from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { EntityPicker } from "@repo/ds/components/ui/entity-picker";
import { Input } from "@repo/ds/components/ui/input";
import { OptionCards } from "@repo/ds/choice";
import { Label } from "@repo/ds/components/ui/label";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { Plus, X } from "@repo/ds/icons";
import { usePhotos } from "@repo/api/query";
import { AvatarStack, GOAL_HUES, useGoalFigure } from "@repo/performance-ui";
import { parseNumeric } from "../../lib";
import { MeasureMark } from "../measurement/measure-mark";
import { MilestoneEditor } from "../measurement/milestone-editor";
import {
  emptyMilestone,
  milestoneWeightSum,
  spreadMilestones,
  toMilestoneInputs,
  type MilestoneRow,
} from "../measurement/milestone-editor";
import type { GoalRow } from "./year-launch";
import { YEAR_SETUP_SPOTS } from "./year-setup-tour";

export const MAX_GOALS = 5;
/** Fusion's starter ideas for a company goal, in the order offered (B-738). */
const IDEAS = ["1", "2", "3", "4", "5"] as const;
/** The first idea comes fully drafted as milestones (the safety certification the reviews later ask about): each
 * milestone's share and how many months into the year it's due. */
const IDEA_MILESTONES: Partial<Record<(typeof IDEAS)[number], { key: string; weight: number; months: number }[]>> = {
  "1": [
    { key: "1", weight: 20, months: 2 },
    { key: "2", weight: 30, months: 5 },
    { key: "3", weight: 20, months: 8 },
    { key: "4", weight: 30, months: 11 },
  ],
};
function monthsInto(start: string, months: number, end: string) {
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  const iso = d.toISOString().slice(0, 10);
  return iso > end ? end : iso;
}
/** Who each idea would fall to, read from job titles (B-738): projects to delivery, safety to QHSE, and so on. */
const IDEA_OWNERS: Record<(typeof IDEAS)[number], RegExp> = {
  "1": /qhse|hse|safety/i,
  "2": /\bIT\b|information|digital/,
  "3": /client|commercial|business development|account/i,
  "4": /quality|qhse/i,
  "5": /managing director|chief executive|\bceo\b|general manager/i,
};
const SENIOR = /head|director|chief|managing|vice president|\bvp\b|\blead\b|manager/i;

/** The most senior person whose job title fits the idea (a lead at least); null when nobody's does. */
function proposedOwner(idea: (typeof IDEAS)[number], people: YearSetupCandidateDto[]) {
  const fits = people.filter((p) => p.jobTitle && IDEA_OWNERS[idea].test(p.jobTitle));
  return fits.find((p) => /head|director|chief|managing|vice president|\bvp\b/i.test(p.jobTitle!)) ?? fits.find((p) => SENIOR.test(p.jobTitle!)) ?? null;
}
/** Each goal's colour, in the order written. */

/**
 * The year's company goals (D-165): each a card with its owner, its target large in the goal's colour, the measure and
 * where it starts, and its title; an outlined card adds one. A year on, last year's goals come first, each kept or
 * dropped. Fusion's ideas fill the row's empty places as dashed cards (B-738), so the row is always whole: four
 * places, five once five goals are written. A goal is written in a panel of its own above the cards, never a dialog:
 * title, measure, owner, with the card it becomes beside it. Under them, the teams that write their goal under these.
 */
export function YearGoals({
  setup,
  people,
  goals,
  onGoals,
  dropped,
  onToggle,
  startDate,
  endDate,
  disabled,
}: {
  setup: YearSetupDto;
  people: YearSetupCandidateDto[];
  goals: GoalRow[];
  onGoals: (goals: GoalRow[]) => void;
  dropped: string[];
  onToggle: (id: string) => void;
  startDate: string;
  endDate: string;
  disabled: boolean;
}) {
  const t = useTranslations("year.YearSetup");
  const nextKey = useRef(goals.reduce((max, g) => Math.max(max, g.key), 0) + 1);
  const [editing, setEditing] = useState<GoalRow | null>(null);
  // The card just added or changed glows in its colour for a moment, then settles.
  const [glow, setGlow] = useState<number | null>(null);
  useEffect(() => {
    if (glow === null) return;
    const settle = setTimeout(() => setGlow(null), 1600);
    return () => clearTimeout(settle);
  }, [glow]);
  // Fusion's ideas (B-738): a fixed starter list for now; one used or dropped leaves the row.
  const ideas = useMemo(
    () => IDEAS.map((k) => ({ title: t(`ideas.${k}.title`), unit: t(`ideas.${k}.unit`), owner: proposedOwner(k, people), milestones: IDEA_MILESTONES[k] })),
    [t, people]
  );
  const ideaPhotos = usePhotos(ideas.map((idea) => idea.owner?.photoUrl));
  const [skipped, setSkipped] = useState<number[]>([]);
  const [fromIdea, setFromIdea] = useState<number | null>(null);
  const kept = setup.companyGoals.filter(
    (goal) => !dropped.includes(goal.id)
  ).length;
  const room = MAX_GOALS - goals.length;
  const owners = useMemo(
    () => new Map(people.map((p) => [p.employeeId, p])),
    [people]
  );
  const photos = usePhotos(
    goals.map((g) => owners.get(g.ownerEmployeeId)?.photoUrl)
  );
  const teams = useMemo(() => teamsOf(people), [people]);
  const headPhotos = usePhotos(teams.heads.slice(0, 14).map((h) => h.photoUrl));

  const open = (row: GoalRow, idea: number | null = null) => {
    setEditing(row);
    setFromIdea(idea);
  };
  const close = () => {
    setEditing(null);
    setFromIdea(null);
  };
  const save = (row: GoalRow) => {
    setGlow(row.key);
    onGoals(
      goals.some((g) => g.key === row.key)
        ? goals.map((g) => (g.key === row.key ? row : g))
        : [...goals, row]
    );
    if (fromIdea !== null) setSkipped((s) => [...s, fromIdea]);
    close();
  };
  const blank = (): GoalRow => ({
    key: nextKey.current++,
    title: "",
    ownerEmployeeId: "",
    measurement: null,
  });
  // The row is always whole: four places (five when five goals are written), goals first, then ideas, then one
  // "Write your own" card over whatever is left.
  const places = Math.max(4, goals.length);
  const shown = ideas
    .map((idea, index) => ({ ...idea, index }))
    .filter((idea) => !skipped.includes(idea.index) && idea.index !== fromIdea)
    .slice(0, room > 0 ? places - goals.length : 0);
  const rest = places - goals.length - shown.length;

  return (
    <div className="grid gap-[18px] max-sm:grid-cols-[minmax(0,1fr)]">
      {setup.lastYearName ? (
        <section className="grid rounded-surface bg-card px-[26px] pb-3 pt-5">
          <div className="flex items-baseline gap-3 pb-2">
            <h2 className="type-section-title grow text-foreground">
              {t("goalsFrom", { name: setup.lastYearName })}
            </h2>
            <span className="type-control-strong tabular-nums text-foreground">
              {t("keptCount", { count: kept })}
            </span>
          </div>
          {setup.companyGoals.length === 0 ? (
            <span className="py-3 type-body text-foreground">
              {t("noCompanyGoals", { name: setup.lastYearName })}
            </span>
          ) : (
            setup.companyGoals.map((goal) => {
              const keep = !dropped.includes(goal.id);
              return (
                <div
                  key={goal.id}
                  className={cn(
                    "flex items-center gap-4 border-t border-border py-3",
                    !keep && "opacity-50"
                  )}
                >
                  <span className="grow type-narrative text-foreground">
                    {goal.title}
                  </span>
                  {goal.ownerName ? (
                    <span className="hidden items-center gap-2 type-control-strong text-foreground md:inline-flex">
                      <PersonAvatar name={goal.ownerName} size="xs" />
                      {goal.ownerName}
                    </span>
                  ) : null}
                  <Button
                    variant={keep ? "secondary" : "outline"}
                    className="min-w-24"
                    disabled={disabled}
                    // eslint-disable-next-line no-restricted-syntax -- one keep-or-drop per row, as drawn (D-165)
                    aria-pressed={keep}
                    onClick={() => onToggle(goal.id)}
                  >
                    {keep ? t("kept") : t("keepIt")}
                  </Button>
                </div>
              );
            })
          )}
          {setup.unfinishedGoals > 0 ? (
            <div className="flex items-center gap-3 border-t border-border py-3">
              <AvatarStack
                names={setup.unfinishedOwners.map((p) => p.name)}
                ids={setup.unfinishedOwners.map((p) => p.employeeId)}
                size="xs"
                max={4}
              />
              <span className="type-body text-foreground">
                <b className="font-semibold">
                  {t("unfinished", { count: setup.unfinishedGoals })}
                </b>
                {t("intoDrafts")}
              </span>
            </div>
          ) : null}
        </section>
      ) : null}

      <Unfold>
        {editing ? (
        <GoalWriter
          key={editing.key}
          goal={editing}
          yearName={setup.year.name}
          hue={GOAL_HUES[(goals.some((g) => g.key === editing.key) ? goals.findIndex((g) => g.key === editing.key) : goals.length) % GOAL_HUES.length]!}
          people={people}
          startDate={startDate}
          endDate={endDate}
          isNew={!goals.some((g) => g.key === editing.key)}
          onSave={save}
          onClose={close}
        />
        ) : null}
      </Unfold>

      {room > 0 ? (
        <div className="flex items-center gap-3">
          <h2 className="type-section-title grow text-foreground">
            {shown.length > 0 ? t("ideasTitle") : null}
          </h2>
          <Button
            variant="outline"
            disabled={disabled || editing !== null}
            onClick={() => open(blank())}
          >
            <Plus aria-hidden className="size-4" />
            {t("writeYourOwn")}
          </Button>
        </div>
      ) : null}

      <div
        className={cn(
          "grid gap-4 sm:grid-cols-2",
          places === 5 ? "xl:grid-cols-5" : "xl:grid-cols-4"
        )}
      >
        {goals.map((goal, index) => {
          const owner = owners.get(goal.ownerEmployeeId);
          return (
            <GoalCard
              key={goal.key}
              tourAnchor={index === 0 ? YEAR_SETUP_SPOTS.goals : undefined}
              goal={goal}
              hue={GOAL_HUES[index % GOAL_HUES.length]!}
              glow={glow === goal.key}
              disabled={disabled}
              ownerName={owner?.name ?? null}
              ownerPhoto={owner?.photoUrl ? photos.get(owner.photoUrl) : null}
              onOpen={() => open(goal)}
              onRemove={() => onGoals(goals.filter((g) => g.key !== goal.key))}
            />
          );
        })}
        {shown.map((idea, i) => (
          <IdeaCard
            key={idea.index}
            tourAnchor={goals.length === 0 && i === 0 ? YEAR_SETUP_SPOTS.goals : undefined}
            title={idea.title}
            unit={idea.unit}
            ownerName={idea.owner?.name ?? null}
            ownerPhoto={idea.owner?.photoUrl ? ideaPhotos.get(idea.owner.photoUrl) : null}
            hue={GOAL_HUES[(goals.length + i) % GOAL_HUES.length]!}
            disabled={disabled || editing !== null}
            onUse={() =>
              open(
                {
                  ...blank(),
                  title: idea.title,
                  ownerEmployeeId: idea.owner?.employeeId ?? "",
                  measurement: idea.milestones
                    ? {
                        method: "WeightedMilestones",
                        milestones: idea.milestones.map((m) => ({
                          title: t(`ideas.1.milestones.${m.key}` as "ideas.1.milestones.1"),
                          weight: m.weight,
                          dueDate: monthsInto(startDate, m.months, endDate),
                        })),
                      }
                    : idea.index === 1
                      ? { method: "ManualPercentage" }
                      : { method: "NumericTarget", baseline: null, target: null, unit: idea.unit }
                },
                idea.index
              )
            }
          />
        ))}
        {rest > 0 && room > 0 ? (
          <button
            type="button"
            data-tour={goals.length === 0 && shown.length === 0 ? YEAR_SETUP_SPOTS.goals : undefined}
            disabled={disabled || editing !== null}
            onClick={() => open(blank())}
            style={{ gridColumn: `span ${rest}` }}
            className="grid min-h-[300px] place-content-center justify-items-center gap-2 rounded-surface border-2 border-dashed border-foreground/40 dark:border-border type-control-strong text-primary-ink transition-colors hover:bg-[color-mix(in_oklab,var(--primary)_8%,transparent)] disabled:opacity-50"
          >
            <Plus aria-hidden className="size-5" />
            {t("writeYourOwn")}
          </button>
        ) : null}
      </div>

      {teams.count > 0 ? (
        <section className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-surface bg-card px-[26px] py-5">
          <span className="flex items-center max-sm:flex-wrap max-sm:gap-y-1.5 max-sm:ps-2">
            {teams.heads.slice(0, 14).map((head, i) => (
              <span
                key={head.id}
                title={head.name}
                className={cn(
                  "rounded-full ring-2 ring-card",
                  i > 0 ? "-ms-2" : "max-sm:-ms-2"
                )}
              >
                <PersonAvatar
                  name={head.name}
                  photo={head.photoUrl ? headPhotos.get(head.photoUrl) : null}
                  size="sm"
                />
              </span>
            ))}
            {teams.heads.length > 14 ? (
              <span className="ms-2 type-control-strong tabular-nums text-foreground/70">
                +{teams.heads.length - 14}
              </span>
            ) : null}
          </span>
          <span className="grow type-narrative text-foreground">
            {t("teamsWrite")}
          </span>
          <span className="type-control-strong tabular-nums text-foreground">
            {t("teamsCount", { count: teams.count })}
          </span>
        </section>
      ) : null}
    </div>
  );
}

/** Teams in the year and the people who lead them: a team is a unit, its head whoever most of its people report to. */
function teamsOf(people: YearSetupCandidateDto[]) {
  const byId = new Map(people.map((p) => [p.employeeId, p]));
  const units = new Map<string, Map<string, number>>();
  for (const p of people) {
    if (!p.unitId || !p.managerId || p.managerId === p.employeeId) continue;
    const managers = units.get(p.unitId) ?? new Map<string, number>();
    managers.set(p.managerId, (managers.get(p.managerId) ?? 0) + 1);
    units.set(p.unitId, managers);
  }
  const heads = new Map<
    string,
    { id: string; name: string; photoUrl: string | null }
  >();
  for (const managers of units.values()) {
    const [id] = [...managers.entries()].sort((a, b) => b[1] - a[1])[0]!;
    const head = byId.get(id);
    if (head && !heads.has(id))
      heads.set(id, { id, name: head.name, photoUrl: head.photoUrl ?? null });
  }
  return { count: units.size, heads: [...heads.values()] };
}


function GoalCard({
  tourAnchor,
  goal,
  hue,
  ownerName,
  ownerPhoto,
  glow,
  disabled,
  onOpen,
  onRemove,
}: {
  tourAnchor?: string;
  goal: GoalRow;
  hue: string;
  glow: boolean;
  ownerName: string | null;
  ownerPhoto: string | null | undefined;
  disabled: boolean;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations("year.YearSetup");
  return (
    <section
      data-tour={tourAnchor}
      className="group relative flex flex-col gap-3 rounded-surface bg-card px-6 py-[22px] transition-shadow duration-1000 ease-out"
      style={{ boxShadow: glow ? `0 0 0 2px ${hue}, 0 0 32px color-mix(in oklab, ${hue} 45%, transparent)` : `0 0 0 0 transparent` }}
    >
      <div className="flex items-center gap-2.5">
        <GoalOwner name={ownerName} photo={ownerPhoto} />
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative z-10 ms-auto opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
          disabled={disabled}
          aria-label={t("removeGoal")}
          onClick={onRemove}
        >
          <X aria-hidden className="size-4" />
        </Button>
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={onOpen}
        className="flex grow flex-col gap-3 text-start outline-none after:absolute after:inset-0 after:rounded-surface focus-visible:after:ring-2 focus-visible:after:ring-primary"
      >
        <GoalFace goal={goal} hue={hue} />
      </button>
    </section>
  );
}

export function GoalOwner({ name, photo }: { name: string | null; photo: string | null | undefined }) {
  const t = useTranslations("year.YearSetup");
  return (
    <span className="flex items-center gap-2.5">
      {name ? <PersonAvatar name={name} photo={photo} size="sm" /> : null}
      <span className={cn("type-control-strong", name ? "text-foreground" : "text-warning")}>
        {name ?? t("noOwnerYet")}
      </span>
    </span>
  );
}

/** A goal as its card reads: the target large in its colour, the measure, a bar from where it starts, the title. */
export function GoalFace({ goal, hue }: { goal: GoalRow; hue: string }) {
  const { figure, line, progress } = useGoalFigure(goal.measurement);
  const locale = useLocale();
  const t = useTranslations("year.YearSetup");
  const m = goal.measurement;
  const steps = m?.method === "WeightedMilestones" ? (m.milestones ?? []) : [];
  const last = steps.map((x) => x.dueDate).filter(Boolean).sort().at(-1);
  const by = last
    ? new Date(`${last}T00:00:00Z`).toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" })
    : null;
  return (
    <>
      <span className="mt-1 type-moment leading-none tabular-nums" style={{ color: hue }}>
        {/* Like every card, the figure is where it's going: 100%, from 0%. */}
        {figure}
      </span>
      <span className="-mt-1 type-control-strong text-foreground">
        {steps.length > 0 && by
          ? t("figureMilestonesBy", { count: steps.length, date: by })
          : m?.method === "ManualPercentage"
            ? t("figurePercentStart")
            : line}
      </span>
      {steps.length > 0 ? (
        // One segment per milestone, as wide as its share; none done yet.
        <span className="flex h-1.5 gap-1">
          {steps.map((step, i) => (
            <span key={i} className="rounded-full" style={{ flexGrow: Math.max(step.weight, 1), background: `color-mix(in oklab, ${hue} 35%, transparent)` }} />
          ))}
        </span>
      ) : m?.method === "ManualPercentage" ? (
        // A gauge in quarters, empty until the owner moves it.
        <span className="flex h-1.5 gap-1">
          {[0, 1, 2, 3].map((q) => (
            <span key={q} className="flex-1 rounded-full bg-foreground/10" />
          ))}
        </span>
      ) : (
        <span className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
          <span
            className="block h-full rounded-full"
            style={{ width: progress > 0 ? `${Math.max(progress * 100, 3)}%` : 0, background: hue }}
          />
        </span>
      )}
      <span className="pt-1 type-section-title text-foreground">{goal.title}</span>
    </>
  );
}

/** One of Fusion's ideas, in the place a goal would take: its title and what it would count, to use or drop. */
function IdeaCard({
  tourAnchor,
  title,
  unit,
  ownerName,
  ownerPhoto,
  hue,
  disabled,
  onUse,
}: {
  tourAnchor?: string;
  title: string;
  unit: string;
  ownerName: string | null;
  ownerPhoto: string | null | undefined;
  hue: string;
  disabled: boolean;
  onUse: () => void;
}) {
  const t = useTranslations("year.YearSetup");
  return (
    <section data-tour={tourAnchor} className="flex flex-col gap-3 rounded-surface border-2 border-dashed border-foreground/40 dark:border-border bg-card px-6 py-[22px] dark:bg-transparent">
      <span className="flex items-center gap-2.5">
        {ownerName ? (
          <PersonAvatar name={ownerName} photo={ownerPhoto} size="sm" />
        ) : (
          <span aria-hidden className="size-8 rounded-full border-2 border-dashed border-foreground/40 dark:border-border" />
        )}
        <span className="type-control-strong text-foreground dark:text-foreground/80">
          {ownerName ? t("proposedOwner", { name: ownerName }) : t("ownerToChoose")}
        </span>
      </span>
      <span aria-hidden className="mt-4 h-1 w-12 rounded-full dark:opacity-50" style={{ background: hue }} />
      {/* Two lines kept for each, so every idea card is the same height and nothing floats. */}
      <span className="mt-1 min-h-[2lh] type-control-strong text-foreground dark:text-foreground/80">{unit}</span>
      <span className="min-h-[2lh] type-section-title text-foreground dark:text-foreground/85">{title}</span>
      <span className="mt-auto flex flex-wrap gap-1.5 pt-3">
        <Button size="lg" disabled={disabled} onClick={onUse}>
          {t("useIdea")}
        </Button>
      </span>
    </section>
  );
}

/** The writer slides in, pushing the cards down, and slides out pulling them back up. While it leaves, the last
 * writer stays drawn (hidden from assistive tech) until the motion ends. */
function Unfold({ children }: { children: ReactNode }) {
  const [last, setLast] = useState<ReactNode>(children);
  const [open, setOpen] = useState(false);
  const showing = children != null && children !== false;
  if (showing && last !== children) setLast(children);
  useEffect(() => {
    if (showing) {
      const frame = requestAnimationFrame(() => setOpen(true));
      return () => cancelAnimationFrame(frame);
    }
    setOpen(false);
    const done = setTimeout(() => setLast(null), 320);
    return () => clearTimeout(done);
  }, [showing]);
  if (!showing && last == null) return null;
  return (
    <div
      aria-hidden={!showing || undefined}
      inert={!showing || undefined}
      className={cn(
        "grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out",
        open ? "mb-0 grid-rows-[1fr] opacity-100" : "-mb-[18px] grid-rows-[0fr] opacity-0"
      )}
    >
      <div className="min-h-0 overflow-hidden">{showing ? children : last}</div>
    </div>
  );
}

/** One company goal written or changed, in the page above the cards (B-738): its title, how it's measured, who owns
 * it, and beside them the card it becomes. Escape or Cancel closes it. */
function GoalWriter({
  goal,
  yearName,
  hue,
  people,
  startDate,
  endDate,
  isNew,
  onSave,
  onClose,
}: {
  goal: GoalRow;
  yearName: string;
  hue: string;
  people: YearSetupCandidateDto[];
  startDate: string;
  endDate: string;
  isNew: boolean;
  onSave: (goal: GoalRow) => void;
  onClose: () => void;
}) {
  const t = useTranslations("year.YearSetup");
  const [title, setTitle] = useState(goal.title);
  const [ownerId, setOwner] = useState(goal.ownerEmployeeId);
  const measure = useMeasureFields(goal.measurement, startDate, endDate);
  const ready = title.trim() !== "" && ownerId !== "" && measure.measured;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);
  const owner = people.find((p) => p.employeeId === ownerId);
  const ownerPhotos = usePhotos([owner?.photoUrl]);
  // The card as it will read; a figure not typed yet shows as a dash, not 0.
  const live: GoalRow = { ...goal, title: title.trim() || t("goalTitle"), measurement: measure.preview };

  const save = () =>
    onSave({ ...goal, title: title.trim(), ownerEmployeeId: ownerId, measurement: measure.measurement() });

  return (
    <section
      ref={ref}
      aria-label={t("theGoal")}
      onKeyDown={(e) => {
        // Escape in the owner list or a date picker closes only that; it reaches here through the portal.
        if (e.key === "Escape" && e.currentTarget.contains(e.target as Node)) onClose();
      }}
      className="scroll-mt-6 rounded-surface bg-card p-surface lg:p-7"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="me-auto type-section-title text-foreground">
          {isNew ? t("newGoal") : t("changeGoal")}
        </h2>
        <Button variant="ghost" size="icon" aria-label={t("cancel")} title={t("cancel")} onClick={onClose}>
          <X />
        </Button>
      </div>
      <div className="mt-5 grid gap-7 max-sm:grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid content-start gap-5 max-sm:grid-cols-[minmax(0,1fr)]">
          <div className="grid gap-2">
            <Label htmlFor="company-goal-title">{t("theGoal")}</Label>
            <Textarea
              id="company-goal-title"
              value={title}
              rows={1}
              maxLength={300}
              autoFocus
              placeholder={t("goalTitle")}
              onChange={(e) => setTitle(e.target.value)}
              voice="title"
              className="min-h-0 resize-none"
            />
          </div>
          <div className="grid gap-2">
            <span className="type-label text-foreground">{t("measuredBy")}</span>
            {measure.fields}
          </div>
          <div className="grid max-w-sm gap-2">
            <Label>{t("owner")}</Label>
            <OwnerPicker people={people} ownerId={ownerId} disabled={false} warn={false} onPick={setOwner} />
          </div>
        </div>
        {/* The preview on top, Add at the foot, level with the owner. */}
        <div className="flex flex-col gap-2">
          <span className="type-label text-foreground">{t("howItShows")}</span>
          <div aria-hidden className="flex flex-col gap-3 rounded-surface bg-inlay px-6 py-[22px]">
            <GoalOwner name={owner?.name ?? null} photo={owner?.photoUrl ? ownerPhotos.get(owner.photoUrl) : null} />
            <GoalFace goal={live} hue={hue} />
          </div>
          <Button size="lg" disabled={!ready} onClick={save} className="mt-auto self-end">
            {isNew ? t("addTo", { name: yearName }) : t("saveGoal")}
          </Button>
        </div>
      </div>
    </section>
  );
}

/**
 * A goal's measure as one set of fields (B-735, B-747): A number (from, to, % and what it counts), A percentage or
 * Milestones; with what it sends and how the card reads while it's typed. Company goals in setup and a team's goal.
 */
export function useMeasureFields(
  m: MeasurementInput | null | undefined,
  startDate: string,
  endDate: string,
  /** The measure is an idea, not a saved goal: its undated milestones get their dates too. */
  isIdea = false
) {
  const t = useTranslations("year.YearSetup");
  const [method, setMethod] = useState<MeasurementMethod | null>(
    m?.method ?? "NumericTarget"
  );
  const [baseline, setBaseline] = useState(
    m?.baseline != null ? String(m.baseline) : ""
  );
  const [target, setTarget] = useState(
    m?.target != null ? String(m.target) : ""
  );
  // "% of projects delivered on time" is kept as a % switch and the words after it, so the card reads 90%, from 72%.
  // Off until the unit says so, the switch is pressed or a % is typed.
  const [percent, setPercent] = useState(/^\s*%/.test(m?.unit ?? ""));
  const [what, setWhat] = useState((m?.unit ?? "").replace(/^\s*%\s*/, ""));
  const unit = percent ? `% ${what.trim()}`.trim() : what;
  // Typing "90%" in either number turns the % on.
  const typed = (value: string) => {
    if (!value.includes("%")) return value;
    setPercent(true);
    return value.replace(/%/g, "").trim();
  };
  const [milestones, setMilestones] = useState<MilestoneRow[]>(() =>
    spreadMilestones(m?.milestones?.length
      ? m.milestones.map((x) => ({
          id: crypto.randomUUID(),
          title: x.title,
          weight: String(x.weight),
          dueDate: x.dueDate ?? "",
          autoDue: isIdea && !x.dueDate,
        }))
      : [emptyMilestone(), emptyMilestone(), emptyMilestone()], startDate, endDate)
  );
  const base = parseNumeric(baseline);
  const tgt = parseNumeric(target);
  const numericInvalid = base.invalid || tgt.invalid;
  const sameValue =
    base.num !== null && tgt.num !== null && base.num === tgt.num;
  const weights = milestoneWeightSum(milestones);
  const measured =
    method === "NumericTarget"
      ? base.num !== null && tgt.num !== null && !numericInvalid && !sameValue
      : method === "WeightedMilestones"
        ? weights === 100 && milestones.every((row) => row.title.trim())
        : method !== null;

  const measurement = (): MeasurementInput =>
    method === "NumericTarget"
      ? {
          method,
          baseline: base.num ?? 0,
          target: tgt.num ?? 0,
          unit: unit.trim(),
        }
      : method === "WeightedMilestones"
        ? { method, milestones: toMilestoneInputs(milestones) }
        : { method: "ManualPercentage" };

  const numberField = "h-8 w-20 px-2 text-center font-semibold tabular-nums";
  // The card as it will read; a figure not typed yet shows as a dash, not 0.
  const preview: MeasurementInput =
    method === "NumericTarget"
      ? ({ method, baseline: base.num, target: tgt.num, unit: unit.trim() } as unknown as MeasurementInput)
      : method === "WeightedMilestones"
        ? // every row counts in the preview, named yet or not
          { method, milestones: milestones.map((row) => ({ title: row.title, weight: Number(row.weight) || 0, dueDate: row.dueDate || null })) }
        : measurement();
  const fields = (
    <>
            <OptionCards<MeasurementMethod>
              label={t("measuredBy")}
              columns={3}
              value={method}
              onChange={setMethod}
              options={(["NumericTarget", "ManualPercentage", "WeightedMilestones"] as const).map((value) => ({
                value,
                label: t(value === "NumericTarget" ? "kindNumber" : value === "ManualPercentage" ? "kindPercent" : "kindMilestones"),
                icon: <MeasureMark method={value} />,
              }))}
            />
            {method === "NumericTarget" ? (
              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-2 type-body text-foreground">
                  <span>{t("numberFrom")}</span>
                  <span className="relative">
                    <Input aria-label={t("today")} inputMode="decimal" value={baseline} aria-invalid={base.invalid || sameValue}
                      onChange={(e) => setBaseline(typed(e.target.value))} className={cn(numberField, percent && "pe-6")} />
                    {percent ? <span aria-hidden className="pointer-events-none absolute inset-y-0 end-2.5 flex items-center font-semibold text-primary">%</span> : null}
                  </span>
                  <span>{t("numberTo")}</span>
                  <span className="relative">
                    <Input aria-label={t("target")} inputMode="decimal" value={target} aria-invalid={tgt.invalid || sameValue}
                      onChange={(e) => setTarget(typed(e.target.value))} className={cn(numberField, percent && "pe-6")} />
                    {percent ? <span aria-hidden className="pointer-events-none absolute inset-y-0 end-2.5 flex items-center font-semibold text-primary">%</span> : null}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    // eslint-disable-next-line no-restricted-syntax -- one-off on/off: the % sign itself, inline in the sentence
                    aria-pressed={percent}
                    aria-label={t("inPercent")}
                    title={t("inPercent")}
                    onClick={() => setPercent((on) => !on)}
                    className={cn("h-8 w-9 font-semibold", percent && "border-primary bg-primary/10 text-primary")}
                  >
                    %
                  </Button>
                  <Input aria-label={t("of")} value={what} maxLength={58} onChange={(e) => setWhat(e.target.value)}
                    className="h-8 min-w-48 flex-1" />
                </div>
                {numericInvalid || sameValue ? (
                  <p className="type-meta text-destructive">{numericInvalid ? t("numbersOnly") : t("sameNumbers")}</p>
                ) : null}
              </div>
            ) : method === "WeightedMilestones" ? (
              <MilestoneEditor
                milestones={milestones}
                weightSum={weights}
                onChange={setMilestones}
                minDate={startDate}
                maxDate={endDate}
              />
            ) : null}
    </>
  );
  return { fields, measured, measurement, preview };
}

export function OwnerPicker({
  people,
  ownerId,
  disabled,
  warn,
  onPick,
}: {
  people: YearSetupCandidateDto[];
  ownerId: string;
  disabled: boolean;
  warn: boolean;
  onPick: (id: string) => void;
}) {
  const t = useTranslations("year.YearSetup");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const owner = people.find((p) => p.employeeId === ownerId) ?? null;
  const options = useMemo(() => {
    const q = search.trim().toLowerCase();
    return people
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .slice(0, 30)
      .map((p) => ({
        id: p.employeeId,
        title: p.name,
        description: p.jobTitle ?? undefined,
        media: <PersonAvatar name={p.name} size="xs" />,
      }));
  }, [people, search]);
  return (
    <EntityPicker
      selection={
        owner
          ? {
              title: owner.name,
              media: <PersonAvatar name={owner.name} size="xs" />,
            }
          : null
      }
      selectedId={owner?.employeeId ?? null}
      options={options}
      open={open}
      onOpenChange={setOpen}
      search={search}
      onSearchChange={setSearch}
      onSelect={(id) => {
        onPick(id);
        setOpen(false);
        setSearch("");
      }}
      disabled={disabled}
      label={owner ? t("ownerIs", { name: owner.name }) : t("chooseOwner")}
      placeholder={t("chooseOwner")}
      searchPlaceholder={t("find")}
      emptyLabel={t("noOwner")}
      triggerClassName={cn(
        "h-10 w-full max-w-[320px] rounded-control-sm",
        warn && "ring-1 ring-warning"
      )}
    />
  );
}
