"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@repo/ds/components/ui/button";
import { useRouter } from "next/navigation";
import { toast } from "@repo/ds/toast";
import { useLocale, useTranslations } from "next-intl";
import type { YearPlanDto, YearSetupDto } from "@repo/api";
import { useCompanyWorkWeek } from "@repo/api/query";
import { PageRefusal, tourStepDone } from "@repo/auth";
import { cn } from "@repo/ds";
import { ArrowRight } from "@repo/ds/icons";
import { AsyncButton, PageContainer, useBreadcrumbLabel } from "@repo/ds/shell";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useLaunchYear, useSaveYear, useYearSetup } from "../../api/use-performance";
import { useWorkspaceContext } from "../../api/use-workspace";
import { ContentUnavailable } from "../content-unavailable";
import { addDays, YearWhen, type DaysOff, type Holiday } from "./year-when";
import { YearLaunch, type GoalRow } from "./year-launch";
import { YearGoals } from "./year-goals";
import { divisionsOf, isIn, readUnits, WhosIn, type WhoIsIn } from "./year-whos-in";
import { YearLaunched, type LaunchedFace } from "./year-launched";
import { YEAR_SETUP_SPOTS } from "./year-setup-tour";
import { daysBetween } from "./year-words";

/**
 * Setting up a year (D-91; who's in in D-104; its dates redrawn as three chapters in B-676): four steps on the year.
 * When it runs, every date proposed; who's in, everyone in Core HR less the Leave out rules and the exceptions by name;
 * the company's goals (D-165); then the launch (B-711). No stepper: each step's button names the next. Its name is edited at the top;
 * kept as a draft (nobody is told) from any step, or launched for the people counted (D-84).
 */
export function YearSetupPage() {
  const t = useTranslations("year.YearSetup");
  const context = useWorkspaceContext();
  const administers = context.data?.capabilities.administers ?? false;
  const setup = useYearSetup();
  // The step lives above the draft: keeping a first draft gives it an id, and the page stays where HR is. It is also in
  // the address (?step=goals), so a refresh opens the same step.
  const [step, setStepState] = useState<Step>(stepInAddress);
  const setStep = (to: Step) => {
    setStepState(to);
    const url = new URL(window.location.href);
    if (to === "when") url.searchParams.delete("step");
    else url.searchParams.set("step", to);
    window.history.replaceState(null, "", url);
  };
  // From the hold on, the page stays on the year being launched: saving and launching refetch the setup, which would
  // otherwise swap it for next year's (a new draft key) before the launch moment opens.
  const [frozen, setFrozen] = useState<YearSetupDto | null>(null);
  const data = frozen ?? setup.data;
  // The top bar reads Performance › Year › Set up FY2028 (D-119).
  useBreadcrumbLabel("setup", data ? t("title", { name: data.year.name }) : undefined);

  if (context.isLoading || (administers && setup.isLoading)) return <SetUpSkeleton label={t("loading")} step={step} />;
  if (!administers) return <PageContainer><PageRefusal /></PageContainer>;
  if (setup.error) return <ContentUnavailable error={setup.error} onRetry={setup.refetch} />;
  if (!data) return <SetUpSkeleton label={t("loading")} step={step} />;
  return <SetUp key={data.draftId ?? "new"} setup={data} step={step} setStep={setStep}
    onLaunching={(on) => setFrozen(on ? data : null)} />;
}

/** The shape of the step that's loading (the step lives in the address, so a refresh can land on any). */
function SetUpSkeleton({ label, step }: { label: string; step: Step }) {
  if (step === "goals") return <GoalsSkeleton label={label} />;
  return (
    <PageContainer>
      <div role="status" aria-label={label} className="mx-auto grid w-full max-w-[1200px] gap-[18px]">
        <div className="flex items-center gap-3">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="ms-auto h-8 w-28" />
          <Skeleton className="h-10 w-36 rounded-control" />
        </div>
        <div className="flex items-end gap-3.5">
          <Skeleton className="h-14 w-[30rem] max-w-full" />
          <Skeleton className="mb-1.5 h-5 w-48" />
        </div>
        <div className="grid gap-3 rounded-surface bg-card p-surface">
          <Skeleton className="ms-40 h-4 w-[calc(100%-10rem)]" />
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex h-12 items-center gap-6">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-8 w-20 rounded-control" style={{ marginInlineStart: `${[2, 40, 72][row]}%` }} />
            </div>
          ))}
        </div>
        <div className="grid items-start gap-[18px] md:grid-cols-3">
          {[2, 1, 5].map((rows, card) => (
            <div key={card} className="grid gap-3.5 rounded-surface bg-card p-surface">
              <Skeleton className="h-[116px] rounded-inset bg-inlay" />
              <Skeleton className="h-8 w-32" />
              {Array.from({ length: rows }, (_, row) => <Skeleton key={row} className="h-8" />)}
            </div>
          ))}
        </div>
      </div>
    </PageContainer>
  );
}

/** The Company goals step while it loads: the year over its title with the actions beside, the ideas heading, four
 * idea cards (owner, colour dash, measure, title, Use it) and the teams band. */
function GoalsSkeleton({ label }: { label: string }) {
  return (
    <PageContainer>
      <div role="status" aria-label={label} className="mx-auto grid w-full max-w-[1200px] gap-[18px]">
        <div className="flex items-end gap-3">
          <div className="grid gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-12 w-[30rem] max-w-full" />
          </div>
          <Skeleton className="ms-auto mb-1 h-8 w-28" />
          <Skeleton className="mb-1 h-8 w-16" />
          <Skeleton className="h-10 w-56 rounded-control" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="ms-auto h-9 w-36 rounded-control" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((card) => (
            <div key={card} className="flex flex-col gap-3 rounded-surface border-2 border-dashed border-foreground/40 dark:border-border bg-card px-6 py-[22px] dark:bg-transparent">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-4 w-28" />
              </div>
              <Skeleton className="mt-4 h-1 w-12 rounded-full" />
              <Skeleton className="mt-1 h-4 w-4/5" />
              <Skeleton className="mt-2 h-6 w-full" />
              <Skeleton className="h-6 w-3/5" />
              <Skeleton className="mt-3 h-10 w-20 rounded-control" />
            </div>
          ))}
        </div>
        <div className="flex h-[72px] items-center gap-4 rounded-surface bg-card px-[26px]">
          <div className="flex -space-x-2">
            {Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="size-8 rounded-full ring-2 ring-card" />)}
          </div>
          <Skeleton className="h-5 w-80" />
          <Skeleton className="ms-auto h-4 w-16" />
        </div>
      </div>
    </PageContainer>
  );
}

const STEPS = ["when", "who", "goals", "launch"] as const;
type Step = (typeof STEPS)[number];

function stepInAddress(): Step {
  if (typeof window === "undefined") return "when";
  const named = new URLSearchParams(window.location.search).get("step");
  return STEPS.find((s) => s === named) ?? "when";
}

function SetUp({ setup, step, setStep, onLaunching }: {
  setup: YearSetupDto; step: Step; setStep: (step: Step) => void; onLaunching: (on: boolean) => void;
}) {
  const t = useTranslations("year.YearSetup");
  const router = useRouter();
  const save = useSaveYear();
  const launch = useLaunchYear();
  const fromServer = useMemo(() => withMoments(setup.year), [setup.year]);
  const [year, setYear] = useState<YearPlanDto>(fromServer);
  const [who, setWho] = useState<WhoIsIn>(() => ({ leaveOut: setup.leaveOut, exceptions: setup.exceptions }));
  const [busy, setBusy] = useState<"draft" | "launch" | null>(null);
  const [launched, setLaunched] = useState(false);
  const [done, setDone] = useState(false);
  const [told, setTold] = useState(0);
  const [goals, setGoals] = useState<GoalRow[]>(() => setup.newCompanyGoals.map((goal, i) => ({ ...goal, key: i + 1 })));
  const days = useDaysOff(year.startDate, year.endDate);
  // Fusion's proposal lands on working days (B-687); public holidays are only known here, so a new year's dates step
  // off them once they load, while HR hasn't touched the year.
  const fresh = setup.draftId ? fromServer : offHolidays(fromServer, days);
  const [proposed, setProposed] = useState(fresh);
  if (JSON.stringify(fresh) !== JSON.stringify(proposed)) {
    setProposed(fresh);
    if (year === proposed) setYear(fresh);
  }
  const units = useMemo(() => readUnits(setup.units, [...setup.everyone, ...setup.cannotBeIn]), [setup]);
  const people = useMemo(() => setup.everyone.filter((p) => isIn(who, p, units)), [setup.everyone, who, units]);
  const count = people.length;
  // A goal with a title needs an owner who takes part; an empty card is left out.
  const written = goals.filter((g) => g.title.trim());
  const ownerless = written.some((g) => !people.some((p) => p.employeeId === g.ownerEmployeeId));
  const pair = setup.everyone.length >= 2 ? ([setup.everyone[0]!.name, setup.everyone[1]!.name] as [string, string]) : null;

  const set = (patch: Partial<YearPlanDto>) => setYear((current) => ({ ...current, ...patch }));

  const persist = () =>
    save.mutateAsync({
      draftId: setup.draftId,
      version: setup.draftVersion,
      request: {
        name: year.name.trim(),
        startDate: year.startDate,
        endDate: year.endDate,
        planningDeadline: year.planningEndsOn,
        plan: {
          reviewOpensOn: year.reviewOpensOn,
          resultsOutOn: year.resultsOutOn,
          midYearCheckInOn: year.midYearCheckInOn,
          selfReviewsDueOn: year.selfReviewsDueOn,
          managerReviewsDueOn: year.managerReviewsDueOn,
          calibrationOn: year.calibrationOn,
          joinersJoin: year.joinersJoin,
          droppedCompanyGoalIds: year.droppedCompanyGoalIds,
          whoIsIn: who,
          newCompanyGoals: written.map((g) => ({ id: g.id ?? null, title: g.title.trim(), ownerEmployeeId: g.ownerEmployeeId, measurement: g.measurement ?? null })),
        },
      },
    });

  const keepDraft = async () => {
    setBusy("draft");
    try {
      await persist();
      toast.success(t("keptToast"));
    } catch (error) {
      reportPerformanceFailure(error, t("saveFailed"));
    } finally {
      setBusy(null);
    }
  };

  const launchYear = async () => {
    setBusy("launch");
    onLaunching(true);
    try {
      const saved = await persist();
      const launched = await launch.mutateAsync({ cycleId: saved.id, version: saved.version });
      setLaunched(true);
      tourStepDone(YEAR_SETUP_SPOTS.launch);
      // Once the wave has run, the moment opens and HR leaves from it.
      setTold(launched.people);
      window.setTimeout(() => setDone(true), 700);
    } catch (error) {
      reportPerformanceFailure(error, t("launchFailed"));
      onLaunching(false);
      setBusy(null);
    }
  };

  const blocked = setup.launchBlocker === "lastYearRunning";
  const canLaunch = busy === null && !launched && !blocked && count > 0 && !ownerless;
  const go = (to: Step) => { setStep(to); window.scrollTo?.({ top: 0 }); };
  const next = (to: Step) => (
    <Button size="lg" className="px-4" onClick={() => go(to)}>
      {to === "launch" ? t("nextLaunch", { count }) : t("nextTo", { step: t(`step.${to}`) })}
      <ArrowRight aria-hidden className="size-4" />
    </Button>
  );
  const back = (to: Step) => <Button variant="ghost" size="lg" onClick={() => go(to)}>{t("back")}</Button>;

  return (
    <PageContainer>
      <div data-tour-controls={step === "when" ? "" : undefined}
        className={cn("mx-auto grid w-full gap-[18px]", step === "who" ? "max-w-[1680px]" : "max-w-[1200px]")}>
        <div className={cn("flex gap-3", step !== "when" ? "items-end" : "items-center")}>
          {step !== "when" ? (
            <div className="grid gap-0.5">
              <span className="type-control-strong text-foreground/70">
                <YearName name={year.name} fallback={setup.year.name} onName={(name) => set({ name })} />
              </span>
              <h1 className="type-moment text-foreground">
                {step === "who" ? t("whoHeading") : step === "goals" ? t("goalsHeading", { name: year.name })
                  : t(launched ? "liveHeading" : "launchHeading", { name: year.name })}
              </h1>
            </div>
          ) : (
            <span className="type-section-title text-foreground">
              <YearName name={year.name} fallback={setup.year.name} onName={(name) => set({ name })} />
            </span>
          )}
          <AsyncButton variant="ghost" size="lg" className="ms-auto" pending={busy === "draft"} disabled={busy !== null || launched || ownerless} onClick={() => void keepDraft()}>
            {t("keepDraft")}
          </AsyncButton>
          {step === "when" ? next("who") : step === "who" ? <>{back("when")}{next("goals")}</>
            : step === "goals" ? <>{back("who")}{next("launch")}</> : back("goals")}
        </div>

        {step === "when" ? (
          <div>
            <YearWhen year={year} proposed={proposed} days={days} pair={pair} onYear={setYear} />
          </div>
        ) : step === "who" ? (
          <div>
            <WhosIn setup={setup} startDate={year.startDate} who={who} onWho={setWho}
              joinersJoin={year.joinersJoin} onJoiners={(joinersJoin) => set({ joinersJoin })} />
          </div>
        ) : step === "goals" ? (
          <YearGoals setup={setup} people={people} goals={goals} onGoals={setGoals} dropped={year.droppedCompanyGoalIds}
            startDate={year.startDate} endDate={year.endDate} disabled={launched}
            onToggle={(id) => set({ droppedCompanyGoalIds: year.droppedCompanyGoalIds.includes(id)
              ? year.droppedCompanyGoalIds.filter((d) => d !== id) : [...year.droppedCompanyGoalIds, id] })} />
        ) : (
          <YearLaunch setup={setup} year={year} people={people} units={units} who={who} goals={goals}
            dropped={year.droppedCompanyGoalIds} launched={launched} pending={busy === "launch"} canLaunch={canLaunch} onLaunch={() => void launchYear()}
            onChangeWho={() => go("who")} onChangeWhen={() => go("when")} onChangeGoals={() => go("goals")} />
        )}
        <YearLaunched open={done} name={year.name.trim()} people={told} planningEndsOn={year.planningEndsOn} reviewOpensOn={year.reviewOpensOn}
          hues={divisionsOf(people, units).map((d) => d.hue)} faces={launchFaces(people, units)} onOpenYear={() => router.push("/")} onClose={() => setDone(false)} />
      </div>
    </PageContainer>
  );
}

/** The year's name, edited where it reads: in the title. Enter or leaving it keeps it; emptied, it goes back. */
function YearName({ name, fallback, onName }: { name: string; fallback: string; onName: (name: string) => void }) {
  const t = useTranslations("year.YearSetup");
  const ref = useRef<HTMLSpanElement>(null);
  // The text is written here, not rendered, so React never fights the caret over it.
  useLayoutEffect(() => {
    if (ref.current && ref.current.textContent !== name) ref.current.textContent = name;
  }, [name]);
  const commit = () => {
    const typed = (ref.current?.textContent ?? "").trim().slice(0, 200);
    const next = typed || name || fallback;
    if (ref.current) ref.current.textContent = next;
    if (next !== name) onName(next);
  };
  return (
    <span ref={ref} role="textbox" aria-label={t("yearName")} tabIndex={0} contentEditable="plaintext-only" spellCheck={false}
      suppressContentEditableWarning onBlur={commit}
      onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }}
      className="-mx-1 cursor-text rounded-detail px-1 outline-none hover:shadow-[inset_0_-2px_0_color-mix(in_oklab,var(--muted-foreground)_45%,transparent)] focus:shadow-[inset_0_0_0_1.5px_var(--primary)]" />
  );
}

/** The year's dates inside it moved forward off days off, each still after the one before. */
function offHolidays(year: YearPlanDto, days: DaysOff): YearPlanDto {
  const keys = ["planningEndsOn", "midYearCheckInOn", "reviewOpensOn", "selfReviewsDueOn", "managerReviewsDueOn", "calibrationOn", "resultsOutOn"] as const;
  const next = { ...year };
  let after = year.startDate;
  for (const key of keys) {
    const on = next[key];
    if (!on) continue;
    after = days.nextWorkingDay(on > after ? on : addDays(after, 1));
    next[key] = after;
  }
  return keys.every((k) => next[k] === year[k]) ? year : next;
}

/** Every review moment needs a date: one missing is proposed inside its step. No check-in date is a year without one. */
function withMoments(year: YearPlanDto): YearPlanDto {
  const within = (from: string, to: string, share: number) => addDays(from, Math.round(daysBetween(from, to) * share));
  return {
    ...year,
    selfReviewsDueOn: year.selfReviewsDueOn ?? within(year.reviewOpensOn, year.resultsOutOn, 0.35),
    managerReviewsDueOn: year.managerReviewsDueOn ?? within(year.reviewOpensOn, year.resultsOutOn, 0.55),
    calibrationOn: year.calibrationOn ?? within(year.reviewOpensOn, year.resultsOutOn, 0.7),
  };
}

// ── Days off: the company's work week (Core HR) and public holidays (D-92) ───────────────────────

function useDaysOff(start: string, end: string): DaysOff {
  const locale = useLocale();
  const week = useCompanyWorkWeek();
  const [all, setAll] = useState<Holiday[]>([]);
  const fromYear = Number(start.slice(0, 4));
  const toYear = Number(end.slice(0, 4));
  const country = week.data?.country;
  useEffect(() => {
    if (!country) return;
    let live = true;
    // Public holidays follow the company's country, set in Core HR's Settings › Details (B-441).
    void import("date-holidays").then(({ default: Holidays }) => {
      const calendar = new Holidays(country, { languages: [locale.slice(0, 2), "en"] });
      const found: Holiday[] = [];
      for (let y = fromYear; y <= toYear; y++)
        for (const h of calendar.getHolidays(y)) if (h.type === "public") found.push({ date: h.date.slice(0, 10), name: h.name });
      if (live) setAll(found);
    }).catch(() => undefined);
    return () => { live = false; };
  }, [fromYear, toYear, locale, country]);

  return useMemo(() => {
    const holidays = all.filter((h) => h.date >= addDays(start, -40) && h.date <= addDays(end, 40));
    const byDate = new Set(holidays.map((h) => h.date));
    const working = new Set(week.data?.workingDays?.length ? week.data.workingDays : [1, 2, 3, 4, 5]);
    const isoWeekday = (iso: string) => ((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
    const isRestDay = (iso: string) => !working.has(isoWeekday(iso));
    const isOff = (iso: string) => isRestDay(iso) || byDate.has(iso);
    const nextWorkingDay = (iso: string) => {
      let next = iso;
      for (let i = 0; i < 14 && isOff(next); i++) next = addDays(next, 1);
      return next;
    };
    return { holidays, isRestDay, isOff, nextWorkingDay };
  }, [all, start, end, week.data]);
}

/** A face from each division in turn, so the launch moment shows the whole company, not its largest team. */
function launchFaces(people: YearSetupDto["everyone"], units: ReturnType<typeof readUnits>): LaunchedFace[] {
  const divisions = divisionsOf(people, units);
  const queues = divisions.map((d) => people.filter((p) => units.division(p.unitId) === d.id));
  const faces: LaunchedFace[] = [];
  for (let i = 0; faces.length < 18 && queues.some((q) => q.length > i); i++)
    queues.forEach((q, n) => { const p = q[i]; if (p && faces.length < 18) faces.push({ id: p.employeeId, name: p.name, photoUrl: p.photoUrl ?? null, hue: divisions[n]!.hue }); });
  return faces;
}
