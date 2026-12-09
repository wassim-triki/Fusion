"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@repo/ds/components/ui/button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import type { YearPlanDto, YearSetupDto } from "@repo/api";
import { useCompanyWorkWeek } from "@repo/api/query";
import { PageRefusal, tourStepDone } from "@repo/auth";
import { cn } from "@repo/ds";
import { ArrowRight, Check, Rocket, Settings } from "@repo/ds/icons";
import { AsyncButton, PageContainer, PageSkeleton, useBreadcrumbLabel } from "@repo/ds/shell";
import { AvatarStack } from "@repo/performance-ui";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useLaunchYear, useSaveYear, useYearSetup } from "../../api/use-performance";
import { useWorkspaceContext } from "../../api/use-workspace";
import { ContentUnavailable } from "../content-unavailable";
import { addDays, YearWhen, type DaysOff, type Holiday } from "./year-when";
import { isIn, WhosIn, type WhoIsIn } from "./year-whos-in";
import { daysBetween } from "./year-words";
import { YEAR_SETUP_SPOTS } from "./year-setup-tour";

/**
 * Setting up a year (D-91; who's in in D-104; its dates redrawn as three chapters in B-676): three steps on the year.
 * When it runs, every date proposed; who's in, everyone in Core HR less the Leave out rules and the exceptions by name;
 * then what comes along and the launch. No stepper: each step's button names the next. Its name is edited at the top;
 * kept as a draft (nobody is told) from any step, or launched for the people counted (D-84).
 */
export function YearSetupPage() {
  const t = useTranslations("year.YearSetup");
  const context = useWorkspaceContext();
  const administers = context.data?.capabilities.administers ?? false;
  const setup = useYearSetup();
  // The top bar reads Performance › Year › Set up FY2028 (D-119).
  useBreadcrumbLabel("setup", setup.data ? t("title", { name: setup.data.year.name }) : undefined);

  if (context.isLoading || (administers && setup.isLoading)) return <PageSkeleton rows={5} width="wide" label={t("loading")} />;
  if (!administers) return <PageContainer><PageRefusal /></PageContainer>;
  if (setup.error) return <ContentUnavailable error={setup.error} onRetry={setup.refetch} />;
  if (!setup.data) return <PageSkeleton rows={5} width="wide" label={t("loading")} />;
  return <SetUp key={setup.data.draftId ?? "new"} setup={setup.data} />;
}

type Step = "when" | "who" | "launch";

function SetUp({ setup }: { setup: YearSetupDto }) {
  const t = useTranslations("year.YearSetup");
  const router = useRouter();
  const save = useSaveYear();
  const launch = useLaunchYear();
  const fromServer = useMemo(() => withMoments(setup.year), [setup.year]);
  const [year, setYear] = useState<YearPlanDto>(fromServer);
  const [who, setWho] = useState<WhoIsIn>(() => ({ leaveOut: setup.leaveOut, exceptions: setup.exceptions }));
  const [step, setStep] = useState<Step>("when");
  const [busy, setBusy] = useState<"draft" | "launch" | null>(null);
  const days = useDaysOff(year.startDate, year.endDate);
  // Fusion's proposal lands on working days (B-687); public holidays are only known here, so a new year's dates step
  // off them once they load, while HR hasn't touched the year.
  const fresh = setup.draftId ? fromServer : offHolidays(fromServer, days);
  const [proposed, setProposed] = useState(fresh);
  if (JSON.stringify(fresh) !== JSON.stringify(proposed)) {
    setProposed(fresh);
    if (year === proposed) setYear(fresh);
  }
  const count = setup.everyone.filter((person) => isIn(who, person)).length;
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
    try {
      const saved = await persist();
      const launched = await launch.mutateAsync({ cycleId: saved.id, version: saved.version });
      toast.success(t("launchedToast", { name: year.name.trim(), count: launched.people }));
      // The setup guide's last step is done (B-514); the tour ends as the page leaves.
      tourStepDone(YEAR_SETUP_SPOTS.launch);
      router.push("/");
    } catch (error) {
      reportPerformanceFailure(error, t("launchFailed"));
      setBusy(null);
    }
  };

  const blocked = setup.launchBlocker === "lastYearRunning";
  const go = (to: Step) => { setStep(to); window.scrollTo?.({ top: 0 }); };
  const next = (to: Step) => (
    <Button size="lg" className="px-4" onClick={() => go(to)}>
      {t("nextTo", { step: t(`step.${to}`) })}
      <ArrowRight aria-hidden className="size-4" />
    </Button>
  );
  const back = (to: Step) => <Button variant="ghost" size="lg" onClick={() => go(to)}>{t("back")}</Button>;

  return (
    <PageContainer>
      <div className="mx-auto grid w-full max-w-[1200px] gap-[18px]">
        <div className="flex items-center gap-3">
          <span className="type-section-title text-foreground">
            <YearName name={year.name} fallback={setup.year.name} onName={(name) => set({ name })} />
          </span>
          {step === "launch" && blocked ? <span className="ms-auto type-control text-muted-foreground">{t("lastYearRunning", { name: setup.lastYearName ?? "" })}</span> : null}
          <AsyncButton variant="ghost" size="lg" className={step === "launch" && blocked ? undefined : "ms-auto"} pending={busy === "draft"} disabled={busy !== null} onClick={() => void keepDraft()}>
            {t("keepDraft")}
          </AsyncButton>
          {step === "when" ? next("who") : step === "who" ? <>{back("when")}{next("launch")}</> : (
            <>
              {back("who")}
              <AsyncButton writes size="lg" className="px-4" data-tour={YEAR_SETUP_SPOTS.launch} pending={busy === "launch"} disabled={busy !== null || blocked || count === 0}
                onClick={() => void launchYear()} title={t("launchTitle", { count, name: year.name })}>
                <Rocket aria-hidden className="size-4" />
                {t("launchFor", { count })}
              </AsyncButton>
            </>
          )}
        </div>

        {step === "when" ? (
          <div data-tour={YEAR_SETUP_SPOTS.when}>
            <YearWhen year={year} proposed={proposed} days={days} pair={pair} onYear={setYear} />
          </div>
        ) : step === "who" ? (
          <Section title={t("whosIn")} tour={YEAR_SETUP_SPOTS.who}>
            <WhosIn setup={setup} startDate={year.startDate} who={who} onWho={setWho}
              joinersJoin={year.joinersJoin} onJoiners={(joinersJoin) => set({ joinersJoin })} />
          </Section>
        ) : (
          <WhatComesAlong setup={setup} dropped={year.droppedCompanyGoalIds}
            onToggle={(id) => set({ droppedCompanyGoalIds: year.droppedCompanyGoalIds.includes(id)
              ? year.droppedCompanyGoalIds.filter((d) => d !== id) : [...year.droppedCompanyGoalIds, id] })} />
        )}
      </div>
    </PageContainer>
  );
}

/** A section of the page: its serif heading large over what it holds (B-467). */
function Section({ title, aside, tour, children }: { title: string; aside?: ReactNode; tour?: string; children: ReactNode }) {
  return (
    <section data-tour={tour} className="grid gap-5 rounded-surface bg-card px-7 pb-6 pt-[26px]">
      <div className="flex items-baseline gap-3.5">
        <h2 className="type-page-title text-foreground">{title}</h2>
        {aside ? <span className="ms-auto type-meta text-muted-foreground">{aside}</span> : null}
      </div>
      {children}
    </section>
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

function WhatComesAlong({ setup, dropped, onToggle }: { setup: YearSetupDto; dropped: string[]; onToggle: (id: string) => void }) {
  const t = useTranslations("year.YearSetup");
  if (!setup.lastYearName) {
    return (
      <Section title={t("whatComesAlong")}>
        <span className="type-body text-muted-foreground">{t("firstYear")}</span>
        <SettingsLine />
      </Section>
    );
  }
  return (
    <Section title={t("whatComesAlong")} aside={t("fromYear", { name: setup.lastYearName })}>
      <div className="grid items-start gap-8 md:grid-cols-2">
        <div className="grid gap-0.5">
          <span className="px-2.5 pb-1 type-meta text-muted-foreground">{t("companyGoals")}</span>
          {setup.companyGoals.length > 0 ? setup.companyGoals.map((goal) => {
            const kept = !dropped.includes(goal.id);
            return (
              <button key={goal.id} type="button" role="checkbox" aria-checked={kept} onClick={() => onToggle(goal.id)}
                className="flex items-center gap-2.5 rounded-inset px-2.5 py-[9px] text-start transition-colors hover:bg-inlay">
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-detail", kept ? "bg-primary text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]")}>
                  {kept ? <Check aria-hidden className="size-3.5" /> : null}
                </span>
                <span className={cn("flex-1 type-narrative", kept ? "text-foreground" : "text-muted-foreground line-through")}>{goal.title}</span>
                {goal.ownerName ? <span className="type-meta text-muted-foreground">{goal.ownerName}</span> : null}
              </button>
            );
          }) : <span className="px-2.5 type-body text-muted-foreground">{t("noCompanyGoals", { name: setup.lastYearName })}</span>}
        </div>
        <div className="grid content-start gap-3.5">
          {setup.unfinishedGoals > 0 ? (
            <div className="flex items-center gap-3 rounded-inset bg-inlay px-3.5 py-3">
              <AvatarStack names={setup.unfinishedOwners.map((p) => p.name)} ids={setup.unfinishedOwners.map((p) => p.employeeId)} size="xs" max={4} />
              <span className="type-body">
                <b className="font-semibold">{t("unfinished", { count: setup.unfinishedGoals })}</b>
                <span className="text-muted-foreground">{t("intoDrafts")}</span>
              </span>
            </div>
          ) : null}
          <SettingsLine />
        </div>
      </div>
    </Section>
  );
}

function SettingsLine() {
  const t = useTranslations("year.YearSetup");
  return (
    <span className="flex items-center gap-2 type-meta text-muted-foreground">
      <Settings aria-hidden className="size-[15px] shrink-0" />
      <span>
        {t("settingsAsTheyAre")}{" "}
        <Link href="/settings" className="font-semibold text-primary-ink underline-offset-4 hover:underline">{t("settings")}</Link>
      </span>
    </span>
  );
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
