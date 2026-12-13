"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { SetupCompanyGoalInput, YearPlanDto, YearSetupCandidateDto, YearSetupDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { EntityPicker } from "@repo/ds/components/ui/entity-picker";
import { Spinner } from "@repo/ds/components/ui/spinner";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { Check, Plus, Rocket, UserMinus, UserPlus, X } from "@repo/ds/icons";
import { AvatarStack } from "@repo/performance-ui";
import { usePhotos } from "@repo/api/query";
import { divisionsOf, isGap, isIn, ruledOutBy, useRuleLabel, type Units, type WhoIsIn } from "./year-whos-in";
import { YEAR_SETUP_SPOTS } from "./year-setup-tour";
import { dayMonth } from "./year-words";

/** A company goal written at launch; `key` keeps a row's identity while its title is typed. */
export type GoalRow = SetupCompanyGoalInput & { key: number };

const MAX_GOALS = 5;
const HOLD_MS = 1200;
/** Faces shown per division on the launch pad; the rest are a +N. */
const FACES_PER_TEAM = 20;

/**
 * The launch (B-711): the company as one mosaic of the people in, a face each in their division's colour; the year's
 * dates as large facts, each going back to its step; a held button that launches; and the company's goals under it.
 * A first year writes up to five, each with an owner who takes part; a later year keeps or drops last year's.
 */
export function YearLaunch({ setup, year, people, units, who, goals, onGoals, dropped, onToggle, onChangeWho, onChangeWhen,
  canLaunch, launched, pending, onLaunch }: {
  setup: YearSetupDto;
  year: YearPlanDto;
  people: YearSetupCandidateDto[];
  units: Units;
  who: WhoIsIn;
  goals: GoalRow[];
  onGoals: (goals: GoalRow[]) => void;
  dropped: string[];
  onToggle: (id: string) => void;
  onChangeWho: () => void;
  onChangeWhen: () => void;
  canLaunch: boolean;
  launched: boolean;
  pending: boolean;
  onLaunch: () => void;
}) {
  const t = useTranslations("year.YearSetup");
  const locale = useLocale();
  const later = !!setup.lastYearName;
  const divisions = useMemo(() => divisionsOf(people, units), [people, units]);
  const kept = setup.companyGoals.filter((goal) => !dropped.includes(goal.id)).length;
  const written = goals.filter((goal) => goal.title.trim()).length;
  const blocked = setup.launchBlocker === "lastYearRunning";

  const facts = [
    { label: t("fact.year"), value: `${dayMonth(year.startDate, locale)} – ${dayMonth(year.endDate, locale)}`, change: onChangeWhen },
    { label: t("fact.goalsAgreed"), value: dayMonth(year.planningEndsOn, locale), change: onChangeWhen },
    year.midYearCheckInOn
      ? { label: t("fact.checkInAndReviews"), value: t("fact.twoDays", { a: dayMonth(year.midYearCheckInOn, locale), b: dayMonth(year.reviewOpensOn, locale) }), change: onChangeWhen }
      : { label: t("fact.reviews"), value: dayMonth(year.reviewOpensOn, locale), change: onChangeWhen },
    later
      ? { label: t("fact.keptFrom", { name: setup.lastYearName ?? "" }), value: t("fact.keptOf", { kept, total: setup.companyGoals.length }) }
      : { label: t("companyGoals"), value: t("fact.goals", { count: written }) },
  ];

  return (
    <div className="grid gap-[18px]">
      <div className="grid items-stretch gap-[18px] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Mosaic people={people} units={units} divisions={divisions} launched={launched} onChangeWho={onChangeWho}>
          <LeftOut setup={setup} startDate={year.startDate} units={units} who={who} joinersJoin={year.joinersJoin} hue={(unit) => divisions.find((d) => d.id === units.division(unit))?.hue} />
        </Mosaic>
        <section className="flex flex-col rounded-surface bg-card px-[30px] pb-7 pt-4">
          {facts.map((fact) => (
            <div key={fact.label} className="flex items-center gap-4 border-b border-border py-4 last:border-0">
              <div className="grid min-w-0 flex-1 gap-1">
                <span className="type-control-strong text-foreground/75">{fact.label}</span>
                <span className="type-display text-foreground">{fact.value}</span>
              </div>
              {fact.change ? <Button variant="link" className="px-0" onClick={fact.change} disabled={launched}>{t("change")}</Button> : null}
            </div>
          ))}
          <div className="flex flex-1 flex-col justify-center">
            <HoldToLaunch disabled={!canLaunch || launched} launched={launched} pending={pending} onLaunch={onLaunch} people={people}
            label={t("holdToLaunch", { count: people.length })}
            title={launched ? t("launchedWord") : blocked ? t("opensAfter", { name: setup.lastYearName ?? "" }) : t("holdTitle")} />
          </div>
        </section>
      </div>

      <section className="grid gap-4 rounded-surface bg-card px-[26px] pb-[26px] pt-6">
        <div className="flex items-baseline gap-3">
          <h2 className="type-page-title text-foreground">{later ? t("companyGoalsFrom", { name: setup.lastYearName ?? "" }) : t("companyGoals")}</h2>
          <span className="ms-auto type-control-strong tabular-nums text-foreground">
            {later ? t("keptCount", { count: kept }) : t("goalsOf", { count: goals.length, max: MAX_GOALS })}
          </span>
        </div>
        {later ? <LastYearsGoals setup={setup} dropped={dropped} onToggle={onToggle} disabled={launched} />
          : <FirstGoals goals={goals} onGoals={onGoals} people={people} disabled={launched} />}
        {later && setup.unfinishedGoals > 0 ? (
          <div className="flex items-center gap-3">
            <AvatarStack names={setup.unfinishedOwners.map((p) => p.name)} ids={setup.unfinishedOwners.map((p) => p.employeeId)} size="xs" max={4} />
            <span className="type-body text-foreground"><b className="font-semibold">{t("unfinished", { count: setup.unfinishedGoals })}</b>{t("intoDrafts")}</span>
          </div>
        ) : null}
      </section>
    </div>
  );
}

/** Everyone in, a face each, grouped by division largest first; a division's chip lights its tiles. */
function Mosaic({ people, units, divisions, launched, onChangeWho, children }: {
  children: ReactNode;
  people: YearSetupCandidateDto[];
  units: Units;
  divisions: ReturnType<typeof divisionsOf>;
  launched: boolean;
  onChangeWho: () => void;
}) {
  const t = useTranslations("year.YearSetup");
  const [lit, setLit] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  // Faces in one flow, a division at a time, largest first: its first faces, then the rest as a deck with +N; anyone outside a division last.
  const groups = useMemo(() => [...divisions.map((d) => d.id), null]
    .map((d) => ({ d, people: people.filter((p) => units.division(p.unitId) === d) }))
    .filter((g) => g.people.length > 0), [people, units, divisions]);
  const hue = (d: string | null) => divisions.find((x) => x.id === d)?.hue ?? "var(--muted-foreground)";
  const photos = usePhotos(groups.flatMap((g) => g.people.slice(0, FACES_PER_TEAM + 3).map((p) => p.photoUrl)));

  // Launched: a wave runs through the company, row by row.
  useEffect(() => {
    if (!launched || !grid.current) return;
    const cells = [...grid.current.querySelectorAll<HTMLElement>("[data-face]")];
    // Faces wrap in rows: a face's row and place in it come from where it sits on screen.
    const top = (cell: HTMLElement) => Math.round(cell.getBoundingClientRect().top);
    const tops = [...new Set(cells.map(top))].sort((a, b) => a - b);
    const placed = new Map<number, number>();
    cells.forEach((cell) => {
      const row = tops.indexOf(top(cell));
      const column = placed.get(row) ?? 0;
      placed.set(row, column + 1);
      cell.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.45)" }, { transform: "scale(1)" }],
        { duration: 420, delay: column * 22 + row * 28, easing: "ease-out" });
    });
  }, [launched]);

  return (
    <section className="grid content-start gap-[18px] rounded-surface bg-card p-[30px]">
      <div className="flex items-baseline gap-3">
        <span className="type-moment tabular-nums text-foreground">{people.length}</span>
        <span className="type-page-title text-foreground">{launched ? t("toldWord", { count: people.length }) : t("takePartWord", { count: people.length })}</span>
        <Button variant="link" className="ms-auto px-0" onClick={onChangeWho} disabled={launched}>{t("change")}</Button>
      </div>
      <div ref={grid} aria-hidden className="flex flex-wrap gap-0.5">
        {groups.map(({ d, people: faces }) => {
          const shown = faces.slice(0, FACES_PER_TEAM);
          const more = faces.length - shown.length;
          return (
            <Fragment key={d ?? "none"}>
              {shown.map((p, i) => (
                <span key={p.employeeId} data-face title={p.name}
                  className={cn("relative rounded-full transition-opacity duration-200", i === shown.length - 1 && !more && "me-1", lit && lit !== d && "opacity-20")}>
                  <PersonAvatar name={p.name} photo={p.photoUrl ? photos.get(p.photoUrl) : null} hue={hue(d)} size="sm" />
                </span>
              ))}
              {more ? (
                // The rest as a stack going right, tightly overlapped, the last one showing the count in place of initials.
                <span className={cn("me-1 flex items-center transition-opacity duration-200", lit && lit !== d && "opacity-20")}>
                  {faces.slice(shown.length, shown.length + 3).map((p, i, stack) => (
                    <span key={p.employeeId} data-face className={cn("relative rounded-full ring-2 ring-card", i > 0 && "-ms-5")}>
                      {i === stack.length - 1 ? (
                        <span style={{ "--hue": hue(d) } as CSSProperties}
                          className="flex size-8 items-center justify-center rounded-full border-[1.5px] border-[color:color-mix(in_oklab,var(--hue)_60%,transparent)] bg-[color:color-mix(in_oklab,var(--hue)_16%,var(--card))] type-meta-strong tabular-nums text-foreground">
                          +{more}
                        </span>
                      ) : (
                        <PersonAvatar name={p.name} photo={p.photoUrl ? photos.get(p.photoUrl) : null} hue={hue(d)} size="sm" />
                      )}
                    </span>
                  ))}
                </span>
              ) : null}
            </Fragment>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {divisions.map((d) => (
          <button key={d.id} type="button" onPointerEnter={() => setLit(d.id)} onPointerLeave={() => setLit(null)}
            onFocus={() => setLit(d.id)} onBlur={() => setLit(null)}
            className="inline-flex items-center gap-2 rounded-control-sm bg-inlay px-2.5 py-1.5 type-control-strong text-foreground transition-colors hover:bg-[color-mix(in_oklab,var(--foreground)_10%,var(--inlay))]">
            <span className="size-[9px] rounded-full" style={{ background: d.hue }} />
            {d.name ?? t("noUnit")}
            <span className="tabular-nums text-foreground/60">{d.count}</span>
          </button>
        ))}
      </div>
      {children}
    </section>
  );
}

/**
 * What Who's in left out, before a launch nobody can undo (B-713): each person named, each rule with the people it
 * takes out, who can't be in yet, and whether new hires join during the year.
 */
function LeftOut({ setup, startDate, units, who, joinersJoin, hue }: {
  setup: YearSetupDto;
  startDate: string;
  units: Units;
  who: WhoIsIn;
  joinersJoin: boolean;
  hue: (unit: string | null) => string | undefined;
}) {
  const t = useTranslations("year.YearSetup");
  const all = useMemo(() => [...setup.everyone, ...setup.cannotBeIn], [setup]);
  const byId = useMemo(() => new Map(all.map((p) => [p.employeeId, p])), [all]);
  const ruleLabel = useRuleLabel(units, byId, startDate);
  const out = setup.everyone.filter((p) => !p.problem && !isIn(who, p, units));
  const named = out.filter((p) => who.exceptions.some((e) => e.employeeId === p.employeeId && !e.in));
  const rules = who.leaveOut
    .map((rule) => ({ rule, count: out.filter((p) => !named.includes(p) && ruledOutBy(who.leaveOut, p, units) === rule).length }))
    .filter((r) => r.count > 0);
  const gaps = all.filter(isGap).filter((p, i, list) => list.findIndex((x) => x.employeeId === p.employeeId) === i).length;
  const photos = usePhotos(named.map((p) => p.photoUrl));
  const chip = "inline-flex items-center gap-2 rounded-full bg-card type-control-strong text-foreground";
  const Joiners = joinersJoin ? UserPlus : UserMinus;

  return (
    <div className="rounded-control bg-inlay px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="me-1 type-control-strong text-foreground">{t("leftOutCount", { count: out.length + gaps })}</span>
        {named.map((p) => (
          <span key={p.employeeId} className={cn(chip, "py-1 pe-3 ps-1")}>
            <PersonAvatar name={p.name} photo={p.photoUrl ? photos.get(p.photoUrl) : null} hue={hue(p.unitId)} size="xs" />
            {p.name}
          </span>
        ))}
        {rules.map(({ rule, count }) => (
          <span key={rule} className={cn(chip, "px-3 py-1.5")}>
            {ruleLabel(rule)}
            <span className="tabular-nums text-foreground/60">{count}</span>
          </span>
        ))}
        {gaps > 0 ? <span className={cn(chip, "px-3 py-1.5")}>{t("cantBeInYet", { count: gaps })}</span> : null}
        <span title={joinersJoin ? t("joinersIn") : t("joinersNextYear")} aria-label={joinersJoin ? t("joinersIn") : t("joinersNextYear")}
          className={cn(chip, "ms-auto size-8 justify-center")}>
          <Joiners className="size-4" />
        </span>
      </div>
    </div>
  );
}

/** Held, not clicked: the ring fills over a second and the year launches. Let go early and nothing happens. */
function HoldToLaunch({ disabled, launched, pending, label, title, people, onLaunch }: {
  disabled: boolean;
  launched: boolean;
  pending: boolean;
  label: string;
  title: string;
  people: YearSetupCandidateDto[];
  onLaunch: () => void;
}) {
  const t = useTranslations("year.YearSetup");
  const [progress, setProgress] = useState(0);
  const frame = useRef<number | null>(null);
  const stop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    setProgress(0);
  };
  const start = () => {
    if (disabled || frame.current !== null) return;
    const from = performance.now();
    const tick = () => {
      const p = Math.min(1, (performance.now() - from) / HOLD_MS);
      setProgress(p);
      if (p >= 1) { frame.current = null; onLaunch(); return; }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  // Once it fires the ring stays full while the year is launched; a failed launch empties it.
  const shown = launched || pending ? 1 : progress;

  return (
    <div className="mt-3.5 flex items-center gap-6" data-tour={YEAR_SETUP_SPOTS.launch}>
      <button type="button" disabled={disabled} aria-label={label} title={t("holdTip")}
        onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); start(); } }}
        onKeyUp={(e) => { if (e.key === "Enter" || e.key === " ") stop(); }}
        onContextMenu={(e) => e.preventDefault()}
        style={{ "--p": `${shown * 100}%` } as CSSProperties}
        className={cn("relative grid size-[116px] shrink-0 touch-none select-none place-items-center rounded-full outline-none",
          "bg-[conic-gradient(var(--foreground)_var(--p),color-mix(in_oklab,var(--foreground)_8%,transparent)_0)]",
          "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed")}>
        {/* Held to the end, the launch is on its way: the button stays lit and spins until the year is live. */}
        <span className={cn("absolute inset-1.5 rounded-full", disabled && !launched && !pending ? "bg-[color-mix(in_oklab,var(--foreground)_10%,var(--inlay))]" : "bg-primary")} />
        {pending && !launched
          ? <Spinner aria-label={t("launching")} className="relative size-[34px] text-primary-foreground" />
          : <Rocket aria-hidden className={cn("relative size-[34px]", disabled && !launched ? "text-muted-foreground" : "text-primary-foreground")} />}
      </button>
      <div className="grid min-w-0 gap-1.5">
        <span aria-live="polite" className="type-page-title text-foreground">{pending && !launched ? t("launching") : title}</span>
        <span className="type-body text-foreground">{t(launched ? "told" : "areTold", { count: people.length })}</span>
      </div>
    </div>
  );
}

/** A first year's goals: up to five cards, each a title and an owner from the people in. */
function FirstGoals({ goals, onGoals, people, disabled }: { goals: GoalRow[]; onGoals: (goals: GoalRow[]) => void; people: YearSetupCandidateDto[]; disabled: boolean }) {
  const t = useTranslations("year.YearSetup");
  const nextKey = useRef(goals.reduce((max, g) => Math.max(max, g.key), 0) + 1);
  const edit = (key: number, patch: Partial<GoalRow>) => onGoals(goals.map((g) => (g.key === key ? { ...g, ...patch } : g)));
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
      {goals.map((goal, index) => (
        <div key={goal.key} className="grid min-h-[132px] content-between gap-3.5 rounded-control bg-inlay p-4">
          <div className="flex items-start gap-2.5">
            <span className="grid size-[34px] shrink-0 place-items-center rounded-control-sm bg-[color-mix(in_oklab,var(--identity-1)_22%,var(--inlay))] type-control-strong text-[color:var(--identity-1)]">{index + 1}</span>
            <Textarea value={goal.title} disabled={disabled} rows={2} maxLength={300} autoFocus={!goal.title && index === goals.length - 1}
              aria-label={t("goalNumber", { n: index + 1 })} placeholder={t("goalTitle")}
              onChange={(e) => edit(goal.key, { title: e.target.value })}
              className="min-h-0 resize-none border-0 bg-transparent p-1 type-narrative shadow-none [field-sizing:content] focus-visible:ring-1" />
          </div>
          <div className="flex items-center gap-1">
            <OwnerPicker people={people} ownerId={goal.ownerEmployeeId} disabled={disabled} warn={!!goal.title.trim() && !goal.ownerEmployeeId}
              onPick={(ownerEmployeeId) => edit(goal.key, { ownerEmployeeId })} />
            <Button variant="ghost" size="icon-sm" className="ms-auto" disabled={disabled} aria-label={t("removeGoal")}
              onClick={() => onGoals(goals.filter((g) => g.key !== goal.key))}>
              <X aria-hidden className="size-4" />
            </Button>
          </div>
        </div>
      ))}
      {goals.length < MAX_GOALS ? (
        <button type="button" disabled={disabled} onClick={() => onGoals([...goals, { key: nextKey.current++, title: "", ownerEmployeeId: "" }])}
          className="grid min-h-[132px] place-content-center justify-items-center gap-1.5 rounded-control bg-inlay type-control-strong text-primary-ink transition-colors hover:bg-[color-mix(in_oklab,var(--primary)_14%,var(--inlay))] disabled:opacity-50">
          <Plus aria-hidden className="size-4" />
          {t("addGoal")}
        </button>
      ) : null}
    </div>
  );
}

function OwnerPicker({ people, ownerId, disabled, warn, onPick }: { people: YearSetupCandidateDto[]; ownerId: string; disabled: boolean; warn: boolean; onPick: (id: string) => void }) {
  const t = useTranslations("year.YearSetup");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const owner = people.find((p) => p.employeeId === ownerId) ?? null;
  const options = useMemo(() => {
    const q = search.trim().toLowerCase();
    return people.filter((p) => !q || p.name.toLowerCase().includes(q)).slice(0, 30)
      .map((p) => ({ id: p.employeeId, title: p.name, description: p.jobTitle ?? undefined, media: <PersonAvatar name={p.name} size="xs" /> }));
  }, [people, search]);
  return (
    <EntityPicker selection={owner ? { title: owner.name, media: <PersonAvatar name={owner.name} size="xs" /> } : null}
      selectedId={owner?.employeeId ?? null} options={options} open={open} onOpenChange={setOpen} search={search} onSearchChange={setSearch}
      onSelect={(id) => { onPick(id); setOpen(false); setSearch(""); }} disabled={disabled}
      label={owner ? t("ownerIs", { name: owner.name }) : t("chooseOwner")} placeholder={t("chooseOwner")} searchPlaceholder={t("find")} emptyLabel={t("noOwner")}
      triggerClassName={cn("h-8 w-auto max-w-[190px] rounded-control-sm", warn && "ring-1 ring-warning")} />
  );
}

/** A later year's goals: last year's company goals, each kept or dropped. */
function LastYearsGoals({ setup, dropped, onToggle, disabled }: { setup: YearSetupDto; dropped: string[]; onToggle: (id: string) => void; disabled: boolean }) {
  const t = useTranslations("year.YearSetup");
  if (setup.companyGoals.length === 0) return <span className="type-body text-foreground">{t("noCompanyGoals", { name: setup.lastYearName ?? "" })}</span>;
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
      {setup.companyGoals.map((goal) => {
        const kept = !dropped.includes(goal.id);
        return (
          <button key={goal.id} type="button" role="checkbox" aria-checked={kept} disabled={disabled} onClick={() => onToggle(goal.id)}
            className={cn("grid min-h-[132px] content-between gap-3.5 rounded-control bg-inlay p-4 text-start transition-opacity", !kept && "opacity-45")}>
            <span className="flex items-start gap-2.5">
              <span className={cn("mt-0.5 grid size-[22px] shrink-0 place-items-center rounded-detail",
                kept ? "bg-primary text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]")}>
                {kept ? <Check aria-hidden className="size-3.5" /> : null}
              </span>
              <span className={cn("type-narrative text-foreground", !kept && "line-through")}>{goal.title}</span>
            </span>
            {goal.ownerName ? (
              <span className="inline-flex items-center gap-2 justify-self-start rounded-control-sm bg-[color-mix(in_oklab,var(--foreground)_10%,var(--inlay))] py-1 pe-2.5 ps-1 type-control-strong text-foreground">
                <PersonAvatar name={goal.ownerName} size="xs" />{goal.ownerName}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
