"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@repo/ds/components/ui/alert-dialog";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "@repo/ds/toast";
import { useLocale, useTranslations } from "next-intl";
import { YEAR_NOT_UPDATED, type CyclePhase, type FusionWorkItem, type ObjectiveStatus, type YearCompanyGoalDto, type YearDto, type YearGoalStatesDto, type YearPersonDto, type YearReleaseDto, type YearReviewerDto, type YearStanding, type YearStepDto } from "@repo/api";
import { useFusionWork, useTenantSummary } from "@repo/api/query";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { dateFormatter } from "@repo/ds/lib/dates";
import { Bell, Check, Clock, FastForward, Target } from "@repo/ds/icons";
import { AsyncButton, InPlacePreview, PageContainer, PreviewRow } from "@repo/ds/shell";
import { YearPageSkeleton } from "@/shell/workspace-skeletons";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useWorkspaceContext, useYear, useYearCommands } from "../../api/use-workspace";
import { ContentUnavailable } from "../content-unavailable";
import { movedSteps, YearTimeline, yearPosition } from "./year-timeline";
import { appHref, day, dayMonth, daysBetween, firstName } from "./year-words";
import { YearYou } from "./year-you";
import { NoYear } from "./no-year";
import { YearPicker } from "./year-picker";
import { FlowSection, StepFlow, type FlowColumn, type FlowTone } from "./step-flow";
import { em, NextCard, type NextColumn } from "./year-next";
import { ExportResults } from "../reviews/export-results";
import { YearPeoplePanel, type PeopleOpen } from "./year-people";
import { ReleaseMoment, useReleaseRun } from "./year-release";
import { ReviewersToSettle } from "./year-reviewers";
import { ManagersBehind, RoundSeen } from "./year-round";
import { calibrationHref, roundHref, withCycle } from "@/lib/performance-routes";
import { buildShellUrl } from "@/lib/shell-url";
import { DraftRoundButton } from "../reviews/draft-round-button";
import { MoveDueDates } from "../reviews/move-due-dates";
import { useReviewRound, useReviewRounds } from "../../api/use-reviews";

const PERFORMANCE: ["performance"] = ["performance"];

/**
 * The Year page (D-33, D-44): the year as one page for everyone. Its name and dates, the timeline with today, the
 * viewer's next step hanging from today, then the phase's steps with the people in each at the viewer's reach (D-55).
 * HR moves the year on from here, previewed in place (D-58).
 */
export function YearPage() {
  const t = useTranslations("year.YearPage");
  const context = useWorkspaceContext();
  const selected = context.data?.selected ?? null;
  const administers = context.data?.capabilities.administers ?? false;
  const cycleId = selected && selected.state !== "Draft" ? selected.id : null;
  const year = useYear(cycleId);
  const chosen = useInsightsLanding(year.data, administers);
  // The Year page is HR's (D-159): a manager's or an employee's Performance opens on Goals, their year on Home.
  const router = useRouter();
  const params = useSearchParams();
  const elsewhere = !!context.data && !administers;
  useEffect(() => {
    if (!elsewhere) return;
    const cycle = params.get("cycle");
    router.replace(cycle ? `/goals?cycle=${encodeURIComponent(cycle)}` : "/goals");
  }, [elsewhere, params, router]);

  if (context.isLoading || elsewhere || (cycleId && year.isLoading)) return <YearPageSkeleton label={t("loading")} />;
  if (context.error) return <ContentUnavailable error={context.error} onRetry={context.refetch} />;
  if (!selected || selected.state === "Draft") return <NoYear draftName={selected?.name ?? null} administers={administers} />;
  if (year.error) return <ContentUnavailable error={year.error} onRetry={year.refetch} />;
  if (!year.data || (!chosen && landsOnInsights(year.data, administers))) return <YearPageSkeleton label={t("loading")} />;
  return <TheYear year={year.data} refetch={year.refetch} />;
}

/**
 * D-89: once a year has ended with its results out, its administrator lands on Insights › Performance (how it ended,
 * with setting up the next on top) instead of the Year page, unless they picked a year to look at or a release that
 * stopped midway still has results to send.
 */
function landsOnInsights(year: YearDto, administers: boolean): boolean {
  return administers && year.phase === "ResultsOut" && year.today > year.endDate && !year.nextMove;
}

function useInsightsLanding(year: YearDto | undefined, administers: boolean) {
  const params = useSearchParams();
  const chosen = params.has("cycle");
  useEffect(() => {
    if (year && !chosen && landsOnInsights(year, administers)) window.location.replace("/core/insights/performance");
  }, [year, administers, chosen]);
  return chosen;
}

/** Who has acknowledged their result so far: the people standing at "acknowledged" in the results step. */
function acknowledgedIn(year: YearDto) {
  const group = year.steps.find((s) => s.phase === "ResultsOut")?.groups.find((g) => g.standing === "acknowledged");
  return { count: group?.count ?? 0, faces: group?.people ?? [] };
}

function TheYear({ year, refetch }: { year: YearDto; refetch: () => Promise<unknown> }) {
  const t = useTranslations("year.YearPage");
  const locale = useLocale();
  const params = useSearchParams();
  const move = year.nextMove;
  // The Calibration page's Release opens the preview here (D-72).
  const [previewing, setPreviewing] = useState(() => params.get("release") === "1" && move?.kind === "release" && move.canMove);
  const current = year.phase;
  // On results day the release moment is the next step itself (D-105), with nothing to cancel; so is the rest of a
  // release that stopped midway, the year already at its last step (B-869).
  const resuming = current === "ResultsOut";
  const resultsDay = year.scope === "Company" && move?.kind === "release" && move.canMove && !!move.release
    && (resuming || year.today >= (year.steps.find((s) => s.phase === "ResultsOut")?.start ?? year.endDate));
  const moving = previewing || resultsDay;
  const steps = moving && move && current && !resuming ? movedSteps(year.steps, current, year.today) : year.steps;
  const long = dateFormatter({ day: "numeric", month: "long", year: "numeric" }, locale);
  const longDay = (iso: string) => long.format(new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))));
  const caretAt = yearPosition(year.startDate, year.endDate, year.today);
  // Closing planning the week the year starts would end it before anyone could plan: the move waits.
  const settling = current === "Planning" && daysBetween(year.startDate, year.today) < SETTLING_DAYS;
  // Once released, the moment stays on screen as the year moves on, until it's closed (B-433).
  const [released, setReleased] = useState<{ count: number; release: YearReleaseDto; roundId: string | null; when: string } | null>(null);
  // A step's count opens its people (B-465).
  const [people, setPeople] = useState<PeopleOpen | null>(null);

  const openPreview = async () => {
    await refetch();
    setPreviewing(true);
  };

  return (
    <PageContainer>
      <div className="grid max-w-[1120px] gap-[22px]">
        <div className="flex items-end gap-4 pt-2 max-sm:flex-wrap">
          <div className="grid gap-1">
            <span className="flex items-center gap-1.5">
              <h1 className="type-display text-foreground">{year.name}</h1>
              <YearPicker selectedId={year.cycleId} />
            </span>
            <span className="type-body text-muted-foreground">{t("dates", { start: longDay(year.startDate), end: longDay(year.endDate) })}</span>
          </div>
          {/* A round coming up opens from its own card ("Open it today"), not from the header. */}
          <div className="ms-auto flex items-center gap-2.5 max-sm:ms-0 max-sm:flex-wrap">
            {year.scope === "Company" ? <RoundActions cycleId={year.cycleId} yearName={year.name} /> : null}
            {move && !moving && !settling && !(move.kind === "launchRound" && move.canMove && move.opensOn) ? (
              <Button variant="outline" onClick={() => void openPreview()}>
                <FastForward aria-hidden className="size-4" />
                {t(`move.${move.kind}`)}
              </Button>
            ) : null}
          </div>
        </div>
        <div className="-mt-2">
          <YearTimeline start={year.startDate} end={year.endDate} today={year.today} steps={steps} current={moving && move ? move.to : current} />
        </div>
        {released ? (
          <ReleaseMoment release={released.release} yearName={year.name} affected={released.count} roundId={released.roundId} insteadOf={null} run={null}
            released={{ count: released.count, when: released.when }} justOut today={dayMonth(year.today, locale)}
            acknowledged={acknowledgedIn(year)} pending={false} caret={<Caret at={caretAt} />} onRelease={() => undefined} />
        ) : moving && move ? (
          <MovePreview year={year} caretAt={caretAt} cancellable={!resultsDay} onDone={() => setPreviewing(false)}
            onReleased={(count, release, roundId) => {
              const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date());
              setReleased({ count, release, roundId, when: `${dayMonth(year.today, locale)}, ${time}` });
              setPreviewing(false);
            }} />
        ) : (
          <NextStep year={year} caretAt={caretAt} onPreview={() => void openPreview()} onPeople={setPeople} />
        )}
        <YearPeoplePanel cycleId={year.cycleId} open={people} onClose={() => setPeople(null)} />
        {year.scope === "Team" && current ? <PhaseSteps year={year} phase={current} /> : null}
        {year.scope === "You" && current && year.me ? <YearYou cycleId={year.cycleId} phase={current} employeeId={year.me.employeeId} /> : null}
      </div>
    </PageContainer>
  );
}

/**
 * What HR does with the year's reviews from the Year page (D-183, B-838): sets them up before they open, moves their due
 * dates and exports the results so far while they run, and opens the final results once they're closed.
 */
function RoundActions({ cycleId, yearName }: { cycleId: string; yearName: string }) {
  const t = useTranslations("year.YearPage");
  const rounds = useReviewRounds(cycleId).data ?? [];
  const running = rounds.find((r) => r.state === "Active");
  const round = useReviewRound(running?.id ?? null);
  if (running)
    return (
      <>
        {round.data ? <MoveDueDates round={round.data} /> : null}
        <ExportResults roundId={running.id} name={yearName} />
      </>
    );
  const waiting = rounds.find((r) => r.state === "Draft");
  const shown = waiting ?? rounds.filter((r) => r.state === "Closed").at(-1);
  return shown ? (
    <Button asChild variant="outline"><Link href={withCycle(roundHref(shown.id), cycleId)}>{waiting ? t("setUpReviews") : t("finalResults")}</Link></Button>
  ) : null;
}

/// ── The next step, hanging from today (D-105, D-106) ──────────────────────────────────────────────

interface Next {
  eyebrow: string;
  when?: string;
  headline: ReactNode;
  sub?: ReactNode;
  action?: ReactNode;
  columns?: NextColumn[];
  body?: ReactNode;
  /** Sections under the card, on their own surfaces. */
  below?: ReactNode;
}

function Caret({ at, preview = false }: { at: number; preview?: boolean }) {
  return (
    <span
      aria-hidden
      className="absolute -top-[9px] size-[18px] -translate-x-1/2 rotate-45 rounded-detail bg-card transition-[inset-inline-start] duration-700"
      style={{ insetInlineStart: `clamp(34px, ${at * 100}%, calc(100% - 34px))`, boxShadow: preview ? "-1.5px -1.5px 0 0 var(--primary)" : undefined }}
    />
  );
}

function NextStep({ year, caretAt, onPreview, onPeople }: { year: YearDto; caretAt: number; onPreview: () => void; onPeople: (open: PeopleOpen) => void }) {
  const { body, below, ...next } = useNext(year, onPreview, onPeople);
  return (
    <>
      <NextCard caret={<Caret at={caretAt} />} {...next}>{body}</NextCard>
      {year.phase === "Review" && year.reviewersToSettle ? <ReviewersToSettle cycleId={year.cycleId} settle={year.reviewersToSettle} opened /> : null}
      {below}
    </>
  );
}

const BIG = "h-12 px-[22px] type-label";
/** The year's first days: people were just told, so neither closing planning nor nudging plans makes sense yet. */
const SETTLING_DAYS = 7;
/** An empty part of a bar or track: visible on a card in both themes. */
const TRACK = "bg-foreground/10";

/** What the viewer does next: HR's move through the year, else their own work, else who it waits on (D-49), else nothing. */
/** The year's plans as one bar (D-176): approved of everyone, then where the rest stand; each part opens its people. */
function PlansBar({ total, parts, onPeople, action }: {
  total: number;
  action?: ReactNode;
  parts: { key: string; count: number; label: string; standings: YearStanding[] }[];
  onPeople: (open: PeopleOpen) => void;
}) {
  const t = useTranslations("year.NextStep");
  const [approved, ...rest] = parts;
  return (
    <StateLine headline={t("plansBar.approvedOf", { count: approved!.count, total })} action={action}
      onHeadline={approved!.count > 0 ? () => onPeople({ label: approved!.label, standings: approved!.standings }) : undefined}
      rest={rest.map((part) => ({ ...part, onOpen: () => onPeople({ label: part.label, standings: part.standings }) }))} />
  );
}

/** Where things stand, said in one line: what's good as the sentence, the rest as counts beside it, each opening its people. */
function StateLine({ headline, onHeadline, rest, action }: {
  headline: string;
  onHeadline?: () => void;
  rest: { key: string; count: number; label: string; className?: string; onOpen?: () => void }[];
  action?: ReactNode;
}) {
  const open = "rounded-detail text-start outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
      {onHeadline
        ? <button type="button" onClick={onHeadline} className={cn("grow type-page-title text-foreground", open)}>{headline}</button>
        : <span className="grow type-page-title text-foreground">{headline}</span>}
      {rest.filter((part) => part.count > 0).map((part) => {
        const words = <><b className={cn("type-label tabular-nums", part.className)}>{part.count}</b> {part.label}</>;
        return part.onOpen
          ? <button key={part.key} type="button" onClick={part.onOpen} className={cn("type-body text-foreground", open)}>{words}</button>
          : <span key={part.key} className="type-body text-foreground">{words}</span>;
      })}
      {action}
    </div>
  );
}

/** The company's goals with their measure, owner and the teams under each (D-168, D-176), opening Goals; while goals run, against the pace. */
function CompanyGoalsList({ goals, pace = false }: { goals: YearCompanyGoalDto[]; pace?: boolean }) {
  const t = useTranslations("year.NextStep");
  if (goals.length === 0) return null;
  return (
    <div className="grid">
      <div className="flex items-baseline pb-2">
        <span className="type-control-strong grow text-foreground">{t("companyGoals.title")}</span>
        <Link href="/goals?tab=company" className="type-control-strong text-primary-ink hover:underline">{t("companyGoals.open")}</Link>
      </div>
      {goals.map((goal) => pace ? (
        <div key={goal.id} className="flex items-center gap-3 border-t border-border py-2.5 max-sm:flex-wrap">
          {goal.ownerName ? <PersonInitials name={goal.ownerName} id={goal.ownerEmployeeId} size="sm" /> : <Target aria-hidden className="size-[17px] shrink-0 text-muted-foreground" />}
          <span className="type-narrative min-w-0 grow truncate text-foreground max-sm:flex-1 max-sm:whitespace-normal">{goal.title}</span>
          <AgainstPace progress={goal.progress ?? null} pace={goal.pace ?? 0} />
          <span className="w-[120px] shrink-0 text-end type-control-strong text-foreground max-sm:hidden">{t("companyGoals.teams", { count: goal.teams })}</span>
        </div>
      ) : (
        <div key={goal.id} className="grid grid-cols-[minmax(0,1fr)_200px_minmax(0,280px)] items-center gap-5 border-t border-border py-3 max-sm:grid-cols-1 max-sm:gap-2.5">
          <div className="grid min-w-0 gap-0.5">
            <span className="type-narrative truncate text-foreground max-sm:whitespace-normal">{goal.title}</span>
            <span className="type-control-strong truncate text-foreground/75">{goal.measure}</span>
          </div>
          <span className="flex min-w-0 items-center gap-2">
            {goal.ownerName ? <PersonInitials name={goal.ownerName} id={goal.ownerEmployeeId} size="sm" /> : null}
            <span className="truncate type-control text-foreground">{goal.ownerName}</span>
          </span>
          <TeamsUnder names={goal.teamNames ?? []} count={goal.teams} />
        </div>
      ))}
    </div>
  );
}

/** The teams that wrote their goal under a company goal; an empty dashed slot until the first one does. */
function TeamsUnder({ names, count }: { names: string[]; count: number }) {
  const t = useTranslations("year.NextStep");
  const shown = names.slice(0, 2);
  const more = Math.max(count, names.length) - shown.length;
  if (count === 0)
    return <span className="justify-self-start rounded-full border border-dashed border-foreground/25 px-3 py-1 type-control text-foreground/70">{t("companyGoals.noTeam")}</span>;
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
      {shown.map((name) => (
        <span key={name} className="max-w-[160px] truncate rounded-full bg-primary/10 px-3 py-1 type-control-strong text-primary-ink">{name}</span>
      ))}
      {more > 0 ? <span className="type-control-strong text-foreground">{t("companyGoals.moreTeams", { count: more })}</span> : null}
    </span>
  );
}

/** A goal's figure against the straight line from its start to its end: the fill is where it is, the tick where it should be. */
function AgainstPace({ progress, pace }: { progress: number | null; pace: number }) {
  const t = useTranslations("year.NextStep");
  return (
    <div className="grid w-[300px] shrink-0 gap-1.5 max-sm:w-full">
      <div className={cn("relative h-2 rounded-full", TRACK)}>
        <i className="absolute inset-y-0 start-0 block rounded-full bg-primary" style={{ width: `${Math.min(100, progress ?? 0)}%` }} />
        <b className="absolute -inset-y-1 w-0.5 rounded-full bg-foreground/55" style={{ insetInlineStart: `${pace}%` }} />
      </div>
      <span className="type-meta text-muted-foreground">
        {progress === null ? t("companyGoals.noUpdate") : t("companyGoals.againstPace", { now: Math.round(progress), pace: Math.round(pace) })}
      </span>
    </div>
  );
}

/** "11 Jan", for a step that's a date where the others are counts. */
const shortDay = (iso: string, locale: string) => dateFormatter({ day: "numeric", month: "short" }, locale).format(new Date(`${iso.slice(0, 10)}T00:00:00`));

/** What's left of the running year once reviews are about to open: a line per ask with its nudge, then the goals by state. */
function StillRunning({ asks, goals }: { asks: NextColumn[]; goals: YearGoalStatesDto | null }) {
  return (
    <section className="grid gap-6 rounded-surface bg-card px-[34px] py-[26px] empty:hidden max-sm:px-5 max-sm:py-5">
      {goals ? <GoalsState states={goals} /> : null}
      {asks.length ? (
        <ul className="-mb-3 grid divide-y divide-border border-t border-border">
          {asks.map((ask) => (
            <li key={ask.key} className="flex items-center gap-4 py-3">
              {ask.onOpen ? (
                <button type="button" onClick={ask.onOpen} className="grow rounded-detail text-start type-body text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                  <b className="type-label tabular-nums">{ask.number}</b> {ask.label}
                </button>
              ) : (
                <span className="grow type-body text-foreground"><b className="type-label tabular-nums">{ask.number}</b> {ask.label}</span>
              )}
              {ask.action}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** The company's approved goals by state while goals run (D-181), with the numbers' detail in Insights (D-88). */
function GoalsState({ states }: { states: YearGoalStatesDto }) {
  const t = useTranslations("year.NextStep");
  const total = states.onTrack + states.atRisk + states.offTrack + states.noUpdate;
  if (total === 0) return null;
  return (
    <StateLine headline={t("goalsBar.onTrackOf", { count: states.onTrack, total })}
      rest={[
        { key: "atRisk", count: states.atRisk, label: t("goalsBar.atRisk"), className: "text-warning" },
        { key: "offTrack", count: states.offTrack, label: t("goalsBar.offTrack"), className: "text-destructive" },
        { key: "noUpdate", count: states.noUpdate, label: t("goalsBar.noUpdate") },
      ]}
      action={<a href={buildShellUrl("/core/insights/performance").toString()} className="type-control-strong text-primary-ink hover:underline">{t("goalsBar.insights")}</a>} />
  );
}

function useNext(year: YearDto, onPreview: () => void, onPeople: (open: PeopleOpen) => void): Next {
  const t = useTranslations("year.NextStep");
  const locale = useLocale();
  const commands = useYearCommands(year.cycleId);
  const work = useFusionWork(PERFORMANCE);
  const tenant = useTenantSummary();
  const [nudged, setNudged] = useState<ReadonlySet<string>>(new Set());
  const [opening, setOpening] = useState(false);
  const [nudgedManagers, setNudgedManagers] = useState<ReadonlySet<string>>(new Set());
  /** Which nudge was pressed: only its button shows the spinner. */
  const [sending, setSending] = useState<string | null>(null);
  const phase = year.phase;
  const flow = useColumns(year, phase ?? "Planning");
  const step = (p: CyclePhase) => year.steps.find((s) => s.phase === p)!;
  const count = (p: CyclePhase, ...standings: YearStanding[]) =>
    step(p).groups.filter((g) => standings.includes(g.standing)).reduce((sum, g) => sum + g.count, 0);
  const inDays = (iso: string) => Math.max(0, daysBetween(year.today, iso));
  /** A due date with how far it is, or how late. */
  const due = (iso: string) => ({ day: day(iso, locale), days: inDays(iso), late: Math.max(0, daysBetween(iso, year.today)) });
  const planningEnd = step("Planning").end;
  const reviewStart = step("Review").start;
  const resultsStart = step("ResultsOut").start;
  const upcoming =
    phase === "Planning" ? t("plansDue", due(planningEnd))
      : phase === "Execution" ? t("reviewsOpen", { day: day(reviewStart, locale) })
        : phase === "Review" ? t("resultsFrom", { day: day(resultsStart, locale) })
          : t("yearEnds", { name: year.name, day: day(year.endDate, locale) });

  // The phase's people as the card's columns; the steps section below gives way to them for a company (D-105).
  const col = (key: string, over: Partial<NextColumn> = {}): NextColumn | null => {
    const c = flow.find((f) => f.key === key);
    return c ? {
      key: c.key, number: c.count, label: c.label, faces: c.people, count: c.count,
      onOpen: () => onPeople({ label: c.label, standings: c.standings }), ...over,
    } : null;
  };
  const cols = (...list: (NextColumn | null)[]) => list.filter((c): c is NextColumn => c !== null);
  const byKey = (...keys: string[]) => cols(...keys.map((key) => col(key)));
  const lit = (...keys: string[]) => phaseColumns.map((c) => (keys.includes(c.key) ? { ...c, here: true } : c));
  const phaseColumns = phase === "Planning" ? cols(col("notStarted"), col("writing"), col("withManager"), col("approved"))
    : phase === "Execution" ? byKey("stillPlanning", "updated", "lastMonth", "earlier", "never")
      : phase === "Review" ? byKey("notInRound", "selfReview", "withManager", "reviewed", "flagged")
        : cols(...flow.map((c) => col(c.key)));

  // Nothing is the administrator's to do (D-106): what's next for the company, with its date and that day's columns.
  const milestoneOn = phase === "Planning" ? planningEnd : phase === "Execution" ? reviewStart : phase === "Review" ? resultsStart : year.endDate;
  const milestone = phase === "Planning" ? t("milestone.plansDue", { day: day(planningEnd, locale) })
    : phase === "Execution" ? t("milestone.reviewsOpen", { day: day(reviewStart, locale) })
      : phase === "Review" ? t("milestone.resultsOut", { day: day(resultsStart, locale) })
        : t("milestone.yearEnds", { name: year.name, day: day(year.endDate, locale) });
  const quiet = (over: Partial<Next> = {}): Next => ({
    eyebrow: tenant.data?.name ? t("nextFor", { company: tenant.data.name }) : t("nextForEveryone"),
    when: t("inDays", { count: inDays(milestoneOn) }),
    headline: milestone,
    sub: t("nothingWaiting"),
    columns: phaseColumns,
    ...over,
  });

  const nudgedButton = (size?: "sm") => (
    <Button variant="outline" size={size} className={size ? undefined : BIG} disabled>
      <Check aria-hidden className="size-4" />{t("nudgedToday")}
    </Button>
  );
  const nudgeButton = (key: string, label: string, reminder: string, run: () => Promise<unknown>, size?: "sm") => nudged.has(key) ? nudgedButton(size) : (
    <AsyncButton variant={size ? "outline" : "default"} size={size} className={size ? undefined : BIG} title={reminder} pending={commands.nudge.isLoading && sending === key} disabled={commands.nudge.isLoading}
      onClick={() => { setSending(key); void run().then(() => setNudged((before) => new Set([...before, key]))).catch((error) => reportPerformanceFailure(error, t("nudgeFailed"))); }}>
      <Bell aria-hidden className="size-4" />{label}
    </AsyncButton>
  );
  const nudge = (key: string, standings: YearStanding[], label: string, reminder: string, size?: "sm") => nudgeButton(key, label, reminder,
    () => commands.nudge.mutateAsync({ standings }).then((result) => { toast.success(t("nudgedToast", { count: result.nudged })); }), size);

  // While goals run (D-181): the asks as the card's columns, each with its own nudge, then the goals by state and the
  // company's goals against the pace. Once the round is drafted it leads, and the asks wait under it.
  const quietPeople = count("Execution", ...YEAR_NOT_UPDATED);
  const quietFaces = flow.filter((f) => YEAR_NOT_UPDATED.includes(f.key as YearStanding)).flatMap((f) => f.people);
  const lapsed = year.execution?.managersWithoutOneOnOne ?? [];
  const lateStandings: YearStanding[] = ["notStarted", "drafting", "returned", "submitted"];
  const latePlans = count("Planning", ...lateStandings);
  const lateFaces = step("Planning").groups.flatMap((g) => g.people);
  const lateSince = lateFaces.map((p) => p.since).filter((since): since is string => Boolean(since)).sort()[0];
  const nudgeOneOnOnes = (size?: "sm") => nudgeButton("Execution:oneOnOnes", t("nudgeTheManagers"), t("reminder.oneOnOne"),
    () => commands.nudgeManagers.mutateAsync(undefined).then((result) => { toast.success(t("nudgedManagers", { count: result.nudged })); }), size);
  const asks = [
    { column: { key: "quiet", number: quietPeople, label: t("quietAsk", { count: quietPeople }), count: quietFaces.length, faces: quietFaces,
        onOpen: () => onPeople({ label: t("quietAsk", { count: quietPeople }), standings: YEAR_NOT_UPDATED }),
        action: nudge("Execution:quiet", YEAR_NOT_UPDATED, t("nudgeTheCount", { count: quietPeople }), t("reminder.goal"), "sm") } satisfies NextColumn,
      headline: t.rich("notUpdated", { count: quietPeople, em }),
      action: nudge("Execution:quiet", YEAR_NOT_UPDATED, t("nudgeTheCount", { count: quietPeople }), t("reminder.goal")) },
    { column: { key: "oneOnOnes", number: lapsed.length, label: t("oneOnOneAsk", { count: lapsed.length }), count: lapsed.length,
        faces: lapsed.map((m) => ({ name: m.name, employeeId: m.employeeId })), action: nudgeOneOnOnes("sm") } satisfies NextColumn,
      headline: t.rich("noOneOnOne", { count: lapsed.length, em }), action: nudgeOneOnOnes() },
    { column: { key: "latePlans", number: latePlans, label: t("latePlansAsk", { count: latePlans }), count: lateFaces.length, faces: lateFaces,
        when: lateSince ? t("oldestSince", { day: day(lateSince, locale) }) : undefined,
        onOpen: () => onPeople({ label: t("latePlansAsk", { count: latePlans }), standings: lateStandings }),
        action: nudge("Execution:late", lateStandings, t("nudgeTheCount", { count: latePlans }), t("reminder.plan"), "sm") } satisfies NextColumn,
      headline: t.rich("plansNotApproved", { count: latePlans, em }),
      action: nudge("Execution:late", lateStandings, t("nudgeTheCount", { count: latePlans }), t("reminder.plan")) },
  ];
  const openAsks = asks.filter((ask) => ask.column.number !== 0).map((ask) => ask.column);
  const executionBody = () => (
    <div className="grid gap-6">
      {year.execution ? <GoalsState states={year.execution.goals} /> : null}
      {year.companyGoals ? <CompanyGoalsList goals={year.companyGoals.goals} pace /> : null}
    </div>
  );

  if (year.scope === "Company") {
    const move = year.nextMove;
    // The drafted round opens by itself on its day (D-74); HR may open it today, confirmed in a dialog. Whoever still needs a
    // reviewer is settled here and doesn't hold the others back (B-760).
    if (phase === "Execution" && move?.kind === "launchRound" && move.canMove && move.opensOn && move.opens) {
      const opens = move.opens;
      return quiet({
        when: t("inDays", { count: inDays(move.opensOn) }),
        headline: t("milestone.reviewsOpen", { day: day(move.opensOn, locale) }),
        sub: year.reviewersToSettle ? undefined : t("toldThatMorning"),
        action: (
          <AlertDialog open={opening} onOpenChange={(open) => { if (!commands.move.isLoading) setOpening(open); }}>
            <AlertDialogTrigger asChild>
              <Button className={BIG} disabled={opens.people === 0}>{t("openToday")}</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="type-page-title">{t("openTitle")}</AlertDialogTitle>
                <AlertDialogDescription className="text-foreground">{t("openBody", { count: opens.people, day: day(move.opensOn, locale) })}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={commands.move.isLoading}>{t("keepDay", { day: day(move.opensOn, locale) })}</AlertDialogCancel>
                <AsyncButton pending={commands.move.isLoading}
                  onClick={() => void commands.move.mutateAsync({ expectedVersion: year.version, to: "Review" })
                    .then(() => { setOpening(false); toast.success(t("roundOpened")); })
                    .catch((error) => reportPerformanceFailure(error, t("couldntOpen")))}>
                  {t("openReviews")}
                </AsyncButton>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ),
        body: year.reviewersToSettle ? <ReviewersToSettle cycleId={year.cycleId} settle={year.reviewersToSettle} opened={false} /> : null,
        // The card is about the opening alone; what's left of the year waits under it, a line each.
        below: <StillRunning asks={openAsks} goals={year.execution?.goals ?? null} />,
        columns: cols(
          opens.selfReview ? { key: "self", number: opens.people, label: t("round.selfReviews"), when: opens.selfDue ? t("round.due", { day: day(opens.selfDue, locale) }) : t("round.everyone") } : null,
          opens.peerInput ? { key: "peers", number: opens.peers, label: t("round.peers"), when: t("round.peersEach", { count: Math.round(opens.peers / Math.max(1, opens.people)) }) } : null,
          { key: "managers", number: opens.managers, label: t("round.managers"),
            when: opens.selfReview ? t("round.onceSelf") : t("round.reviewsDue", { day: day(opens.managerDue, locale) }) },
          { key: "calibration", number: shortDay(opens.calibrationOn ?? opens.managerDue, locale), label: t("round.calibration"), when: t("round.youAndManagers") },
        ),
      });
    }
    if (phase === "Review" && year.review) {
      const review = year.review;
      const faces = (people: YearPersonDto[]): NextColumn["faces"] => people.slice(0, 9).map((p) => ({ name: p.name, employeeId: p.employeeId, employeeKey: p.employeeKey }));
      const calibrationDay = day(review.calibrationOn ?? review.managerDue, locale);
      // The morning it opens (D-183): who was told, the round's four steps, and what each kind of person sees.
      if (review.openedOn === year.today && review.reviewed === 0) {
        return {
          eyebrow: day(review.openedOn, locale),
          headline: t.rich("roundOpenFor", { count: review.total, em }),
          action: <span className="flex items-center gap-2 type-control-strong text-foreground"><Check aria-hidden className="size-4" />{t("toldThisMorning")}</span>,
          columns: cols(
            review.selfDue ? { key: "self", number: review.total - review.selfIn, label: t("round.selfReviews"), progress: { done: review.selfIn, total: review.total },
              when: t("round.due", { day: day(review.selfDue, locale) }), faces: faces(review.reviewers.flatMap((r) => r.waitingPeople)), count: review.total } : null,
            review.peersAsked > 0 ? { key: "peers", number: review.peersAsked, label: t("round.peers"), progress: { done: review.peersAnswered, total: review.peersAsked },
              when: t("round.peersEach", { count: Math.round(review.peersAsked / Math.max(1, review.total)) }) } : null,
            { key: "managers", number: review.reviewers.length, label: t("round.managers"), count: review.reviewers.length,
              faces: review.reviewers.slice(0, 9).map((r) => ({ name: r.name, employeeId: r.employeeId })),
              when: review.selfDue ? t("round.onceSelf") : t("round.reviewsDue", { day: day(review.managerDue, locale) }) },
            { key: "calibration", number: shortDay(review.calibrationOn ?? review.managerDue, locale), label: t("round.calibration"), when: t("round.youAndManagers") },
          ),
          below: <RoundSeen review={review} />,
        };
      }
      // While reviews are being written: where each part of the round stands, and the managers furthest behind (D-183).
      const withManagers = review.reviewers.filter((r) => r.written < r.people);
      const unwritten = review.total - review.reviewed;
      const nudgeable = withManagers.filter((r) => r.toWritePeople.length > 0 && !nudgedManagers.has(r.employeeId));
      const nudgeReviewers = (list: YearReviewerDto[]) => commands.nudge.mutateAsync({ employeeIds: list.flatMap((r) => r.toWritePeople.map((p) => p.employeeId)) })
        .then(() => {
          setNudgedManagers((before) => new Set([...before, ...list.map((r) => r.employeeId)]));
          toast.success(list.length === 1 ? t("nudgedOne", { name: firstName(list[0]!.name) }) : t("nudgedManagers", { count: list.length }));
        })
        .catch((error) => reportPerformanceFailure(error, t("nudgeFailed")));
      const underWay = (): Next => {
        const selfOut = review.total - review.selfIn;
        const selfLate = review.selfDue && review.selfDue < year.today ? daysBetween(review.selfDue, year.today) : 0;
        return {
          eyebrow: t("reviewsDue", due(review.managerDue)),
          headline: t.rich("reviewsStillWith", { reviews: unwritten, managers: withManagers.length, em }),
          action: nudgeable.length > 0 ? (
            <AsyncButton className={BIG} title={t("reminder.reviews")} pending={commands.nudge.isLoading && sending === "reviewers"} disabled={commands.nudge.isLoading} onClick={() => { setSending("reviewers"); void nudgeReviewers(nudgeable); }}>
              <Bell aria-hidden className="size-4" />{t("nudgeTheCount", { count: nudgeable.length })}
            </AsyncButton>
          ) : withManagers.some((r) => r.toWritePeople.length > 0) ? nudgedButton() : undefined,
          columns: cols(
            review.selfDue ? { key: "self", number: review.selfIn, label: t("underWay.selfIn"), progress: { done: review.selfIn, total: review.total },
              when: selfOut === 0 ? t("underWay.everyone") : selfLate > 0 ? t("underWay.notInLate", { count: selfOut, days: selfLate }) : t("underWay.notIn", { count: selfOut }), late: selfLate > 0,
              action: selfOut > 0 ? nudge("Review:self", ["selfReview"], t("nudgeTheCount", { count: selfOut }), t("reminder.selfReview"), "sm") : undefined } : null,
            review.peersAsked > 0 ? { key: "peers", number: review.peersAnswered, label: t("underWay.peersIn"), progress: { done: review.peersAnswered, total: review.peersAsked },
              when: review.peersDeclined > 0 ? t("underWay.peersOfDeclined", { total: review.peersAsked, declined: review.peersDeclined }) : t("underWay.peersOf", { total: review.peersAsked }) } : null,
            { key: "written", number: review.reviewed, label: t("underWay.written"), progress: { done: review.reviewed, total: review.total }, when: t("underWay.toGo", { count: unwritten }) },
            { key: "flagged", number: review.flagged, label: t("underWay.flagged"),
              when: review.calibrationOn ? t("underWay.calibrationOn", { day: calibrationDay }) : t("underWay.checkedAsCame"),
              action: review.flagged > 0 ? <Link href={calibrationHref(review.roundId)} className="type-control-strong text-primary-ink hover:underline">{t("underWay.lookAt")}</Link> : undefined },
          ),
          below: <ManagersBehind reviewers={withManagers} nudged={nudgedManagers} pending={commands.nudge.isLoading} onNudge={(manager) => { setSending(null); void nudgeReviewers([manager]); }} />,
        };
      };
      const behind = review.reviewers.filter((r) => !r.onPace);
      if (unwritten > 0 && behind.length > 0) return underWay();
      // Flagged reviews wait on a look in calibration (D-35); the rest are ready as rated.
      if (review.toLookAt > 0)
        return {
          eyebrow: t("yourNextStep"),
          when: t("resultsFrom", { day: day(resultsStart, locale) }),
          headline: t.rich("toLookAt", { count: review.toLookAt, em }),
          action: <Button asChild className={BIG}><Link href={calibrationHref(review.roundId)}>{t("lookAtThem")}</Link></Button>,
          columns: lit("flagged"),
        };
      if (move?.kind === "release" && move.canMove && move.release) {
        const release = move.release;
        return {
          eyebrow: t("yourNextStep"),
          when: t("resultsDueOut", { day: day(resultsStart, locale) }),
          headline: t.rich("canGetTheirYear", { count: move.affected, em }),
          action: <Button className={BIG} onClick={onPreview}>{t("releaseCount", { count: move.affected })}</Button>,
          columns: cols(
            { key: "ready", number: move.affected, label: t("release.ready"), here: true, when: t("release.eachTold"),
              faces: release.asRatedFaces, count: move.affected },
            release.toLookAt ? { key: "look", number: release.toLookAt, label: t("release.afterALook"), when: t("release.flagged"),
              action: <Button asChild size="sm" variant="outline"><Link href={calibrationHref(review.roundId)}>{t("lookAtThem")}</Link></Button> } : null,
            release.stillWriting ? { key: "writing", number: release.stillWriting, label: t("release.stillWriting"), when: t("release.follow"),
              faces: release.stillWritingFaces, count: release.stillWriting } : null,
          ),
        };
      }
      if (unwritten > 0) return underWay();
      return quiet();
    }
    if (phase === "Planning") {
      // Before anything else, the company's own goals (B-405): people write their plans under them.
      const goals = year.companyGoals;
      if (goals && goals.published === 0) {
        const carried = goals.carried;
        const write = (
          <Button asChild variant={carried.length ? "outline" : "default"} className={BIG}>
            <Link href="/goals?tab=company">{t(carried.length ? "companyGoals.writeNew" : "companyGoals.write")}</Link>
          </Button>
        );
        return {
          eyebrow: t("yourNextStep"),
          when: upcoming,
          headline: t("companyGoals.set"),
          action: carried.length ? (
            <>
              <AsyncButton className={BIG} title={t("companyGoals.useTitle")} pending={commands.useCarriedGoals.isLoading}
                onClick={() => void commands.useCarriedGoals.mutateAsync(carried)
                  .then((published) => { toast.success(t("companyGoals.used", { count: published })); })
                  .catch((error) => reportPerformanceFailure(error, t("companyGoals.failed")))}>
                {t("companyGoals.use", { count: carried.length })}
              </AsyncButton>
              {write}
            </>
          ) : write,
          body: carried.length ? (
            <div className="grid gap-2">
              {goals.fromYear ? <span className="type-body text-muted-foreground">{t("companyGoals.from", { name: goals.fromYear })}</span> : null}
              {carried.map((goal) => (
                <div key={goal.id} className="flex items-center gap-3 rounded-inset bg-inlay px-3.5 py-2.5">
                  <Target aria-hidden className="size-[17px] shrink-0 text-muted-foreground" />
                  <span className="type-narrative min-w-0 truncate text-foreground">{goal.title}</span>
                  <span className="ms-auto shrink-0 type-body text-muted-foreground">{goal.measure}</span>
                </div>
              ))}
            </div>
          ) : undefined,
          columns: phaseColumns,
        };
      }
      // While planning (D-168, D-176): the asks still open as the card's columns, each with its own nudge; the headline is
      // the first of them (teams without a goal, then plans not sent, then plans with managers) and holds its nudge.
      const notForward = count("Planning", "notStarted", "drafting", "returned");
      const notStarted = count("Planning", "notStarted");
      const waiting = count("Planning", "submitted");
      const teams = goals?.teamsWithoutGoal ?? [];
      const goalsDue = goals?.teamGoalsDueOn ?? null;
      const heads = teams.filter((u) => u.headName).map((u) => ({ name: u.headName!, employeeId: u.headEmployeeId }));
      const submitted = step("Planning").groups.filter((g) => g.standing === "submitted").flatMap((g) => g.people);
      const managers = [...new Map(submitted.filter((p) => p.managerName).map((p) => [p.managerName!, { name: p.managerName! }])).values()];
      const oldest = submitted.map((p) => p.since).filter((since): since is string => Boolean(since)).sort()[0];
      const lead = teams.length > 0 ? "teams" : notForward > 0 ? "writing" : waiting > 0 ? "withManager" : null;
      const nudgeTeams = (size?: "sm") => nudgeButton("Planning:teams", t("nudgeTheLeads", { count: heads.length }), t("reminder.teamGoal"),
        () => commands.nudgeTeams.mutateAsync(teams.map((u) => u.orgUnitId)).then((sent) => { toast.success(t("nudgedLeads", { count: sent })); }), size);
      const nudgeWriting = (size?: "sm") => nudge("Planning:people", ["notStarted", "drafting", "returned"], t("nudgeTheCount", { count: notForward }), t("reminder.plan"), size);
      const nudgeManagers = (size?: "sm") => nudge("Planning:managers", ["submitted"], t("nudgeTheManagers"), t("reminder.managers"), size);
      const writing = col("writing");
      const asks = cols(
        teams.length ? { key: "teams", number: teams.length, label: t("teamsNoGoal", { count: teams.length }), here: lead === "teams",
          when: goalsDue ? (year.today > goalsDue ? t("dueLate", { day: day(goalsDue, locale), count: daysBetween(goalsDue, year.today) }) : t("dueOn", { day: day(goalsDue, locale) })) : undefined,
          faces: heads, count: heads.length, action: lead === "teams" ? undefined : nudgeTeams("sm") } : null,
        notForward ? { key: "writing", number: notForward, label: t("stillWriting", { count: notForward }), here: lead === "writing",
          when: notStarted ? t("notStartedYet", { count: notStarted }) : undefined,
          faces: [...(col("notStarted")?.faces ?? []), ...(writing?.faces ?? [])], count: notForward,
          onOpen: () => onPeople({ label: t("stillWriting", { count: notForward }), standings: ["notStarted", "drafting", "returned"] }),
          action: lead === "writing" ? undefined : nudgeWriting("sm") } : null,
        waiting ? { key: "withManager", number: waiting, label: t("withManagers", { count: waiting }), here: lead === "withManager",
          when: oldest ? t("oldestSince", { day: day(oldest, locale) }) : undefined, faces: managers, count: managers.length,
          onOpen: () => onPeople({ label: t("withManagers", { count: waiting }), standings: ["submitted"] }),
          action: lead === "withManager" ? undefined : nudgeManagers("sm") } : null,
      );
      const approved = ["Execution", "Review", "ResultsOut"].reduce((n, p) => n + step(p as CyclePhase).count, 0);
      // The plans bar already shows the plans being written and with managers; their nudges sit on it, not in columns.
      const settling = daysBetween(year.startDate, year.today) < SETTLING_DAYS;
      const plansAction = lead !== "writing" && notForward > 0 && !settling ? nudgeWriting("sm")
        : lead !== "withManager" && waiting > 0 ? nudgeManagers("sm") : undefined;
      const columns = asks.filter((c) => c.key === "teams" && lead !== "teams");
      const list = (
        <div className="grid gap-6">
          {year.total > 0 ? (
            <PlansBar total={year.total} onPeople={onPeople} action={plansAction} parts={[
              { key: "approved", count: approved, label: t("plansBar.approved"), standings: ["updated", "lastMonth", "earlier", "never", "selfReview", "withManager", "reviewed", "flagged", "released", "acknowledged", "closed"] },
              { key: "withManager", count: waiting, label: t("plansBar.withManagers"), standings: ["submitted"] },
              { key: "writing", count: notForward - notStarted, label: t("plansBar.writing"), standings: ["drafting", "returned"] },
              { key: "notStarted", count: notStarted, label: t("plansBar.notStarted"), standings: ["notStarted"] },
            ]} />
          ) : null}
          {goals ? <CompanyGoalsList goals={goals.goals} /> : null}
        </div>
      );
      if (lead === "teams")
        return { eyebrow: t("yourNextStep"), when: goalsDue ? t("teamGoalsDue", due(goalsDue)) : upcoming,
          headline: t.rich("teamsWithoutGoal", { count: teams.length, em }), action: nudgeTeams(),
          sub: heads.length ? <AvatarStack names={heads.map((h) => h.name)} ids={heads.map((h) => h.employeeId)} size="md" max={14} /> : undefined,
          body: list };
      if (lead === "writing")
        return { eyebrow: t("yourNextStep"), when: upcoming, headline: t.rich("plansNotForward", { count: notForward, em }), action: settling ? undefined : nudgeWriting(), columns, body: list };
      if (lead === "withManager")
        return { eyebrow: t("yourNextStep"), when: upcoming, headline: t.rich("plansWithManagers", { count: waiting, em }), action: nudgeManagers(), columns, body: list };
      return quiet({ body: list });
    }
    if (phase === "Execution") {
      const lead = asks.find((ask) => ask.column.number !== 0);
      const columns = asks.filter((ask) => ask.column.number !== 0).map((ask) => ({ ...ask.column, here: ask === lead, action: ask === lead ? undefined : ask.column.action }));
      if (lead)
        return { eyebrow: t("yourNextStep"), when: upcoming, headline: lead.headline, action: lead.action, columns, body: executionBody() };
      return quiet({
        body: executionBody(),
        ...(move?.blocker === "noDraftRound" ? { action: <DraftRoundButton cycleId={year.cycleId} variant="outline" className={BIG} /> } : {}),
      });
    }
    if (phase === "Review") {
      const withManagers = count("Review", "withManager");
      if (withManagers > 0)
        return { eyebrow: t("yourNextStep"), when: upcoming, headline: t.rich("reviewsWithManagers", { count: withManagers, em }),
          action: nudge("Review:managers", ["withManager"], t("nudgeTheManagers"), t("reminder.reviews")), columns: lit("withManager") };
      const self = count("Review", "selfReview");
      if (self > 0)
        return { eyebrow: t("yourNextStep"), when: upcoming, headline: t.rich("selfReviewsLeft", { count: self, em }),
          action: nudge("Review:self", ["selfReview"], t("nudgeTheCount", { count: self }), t("reminder.selfReview")), columns: lit("selfReview") };
      return quiet();
    }
    if (phase === "ResultsOut") {
      // D-57: the year ends by itself; HR's next step is the next year.
      return {
        eyebrow: t("yourNextStep"),
        when: t(year.today > year.endDate ? "ended" : "endsByItself", { name: year.name, day: day(year.endDate, locale) }),
        headline: t("setUpNextYear"),
        sub: resultsStart === year.today ? t("resultsOutToday", { count: count("ResultsOut", "released", "acknowledged") }) : undefined,
        action: <Button asChild className={BIG}><Link href="/year/setup">{t("setUpNextYear")}</Link></Button>,
        columns: phaseColumns,
      };
    }
    return quiet();
  }

  const item: FusionWorkItem | undefined = work.items[0];
  if (item) {
    return {
      eyebrow: t("yourNextStep"),
      headline: item.title,
      when: item.dueOn ? t("dueOn", { day: day(item.dueOn, locale) }) : item.context ?? upcoming,
      action: <Button asChild className={BIG}><Link href={appHref(item.href)}>{item.actionLabel ?? t("open")}</Link></Button>,
      body: item.subject ? (
        <div className="flex items-center gap-3">
          <PersonInitials name={item.subject.displayName} id={item.subject.employeeId} size="md" />
          <span className="type-subsection-title text-foreground">{item.subject.displayName}</span>
          {item.dueOn && item.context ? <span className="ms-auto type-body text-muted-foreground">{item.context}</span> : null}
        </div>
      ) : undefined,
    };
  }

  const me = year.me;
  const manager = me?.managerName;
  if (me && manager && (me.standing === "submitted" || me.standing === "withManager")) {
    const first = firstName(manager);
    return {
      eyebrow: t("waitingOn", { name: first }),
      headline: me.standing === "submitted" ? t("planWith", { name: first }) : t("reviewWith", { name: first }),
      when: me.since ? t("since", { day: day(me.since, locale) }) : upcoming,
      action: nudgeButton("me", t("nudgeName", { name: first }), t("reminder.manager", { name: first }),
        () => commands.nudge.mutateAsync({ employeeIds: [me.employeeId] }).then(() => { toast.success(t("nudgedOne", { name: first })); })),
      body: (
        <div className="flex items-center gap-3">
          <PersonInitials name={manager} id={me.managerEmployeeId} size="lg" />
          <div className="grid">
            <b className="type-subsection-title text-foreground">{manager}</b>
            <span className="type-body text-muted-foreground">{nudged.has("me") ? t("nudgedOne", { name: first }) : upcoming}</span>
          </div>
        </div>
      ),
    };
  }
  return { eyebrow: t("yourNextStep"), headline: t("nothingForYou"), when: upcoming };
}

// ── Moving the year on, previewed in place (D-58) ─────────────────────────────────────────────────

function MovePreview({ year, caretAt, cancellable, onDone, onReleased }: {
  year: YearDto;
  caretAt: number;
  cancellable: boolean;
  onDone: () => void;
  onReleased: (count: number, release: YearReleaseDto, roundId: string | null) => void;
}) {
  const t = useTranslations("year.MovePreview");
  const locale = useLocale();
  const commands = useYearCommands(year.cycleId);
  const move = year.nextMove!;
  const step = (p: CyclePhase) => year.steps.find((s) => s.phase === p)!;
  const everyone = (...phases: CyclePhase[]) => phases.flatMap((p) => step(p).groups);
  const sum = (groups: YearStepDto["groups"]) => groups.reduce((n, g) => n + g.count, 0);
  const faces = (groups: YearStepDto["groups"]) => groups.flatMap((g) => g.people).slice(0, 3);
  const original = move.kind === "closePlanning" ? step("Planning").end : move.kind === "launchRound" ? step("Review").start : step("ResultsOut").start;
  const releasing = useReleaseRun(year, (count) => {
    toast.success(t("released", { count }));
    if (move.release) onReleased(count, move.release, move.roundId);
  });

  const confirm = () => commands.move.mutateAsync({ expectedVersion: year.version, to: move.to })
    .then(() => {
      toast.success(t(`moved.${move.kind}`));
      onDone();
    })
    .catch((error) => reportPerformanceFailure(error, t("couldntMove")));

  // Releasing is its own moment (B-433): held to confirm, counted out in the same card.
  if (move.kind === "release" && move.canMove && move.release) {
    return (
      <ReleaseMoment release={move.release} yearName={year.name} affected={move.affected} roundId={move.roundId}
        resuming={year.phase === "ResultsOut"}
        insteadOf={year.phase !== "ResultsOut" && original !== year.today ? t("insteadOf", { day: day(original, locale) }) : null}
        run={releasing.run} released={null} today={dayMonth(year.today, locale)} acknowledged={acknowledgedIn(year)}
        pending={releasing.run !== null} caret={<Caret at={caretAt} />}
        onRelease={() => void releasing.start().catch((error) => reportPerformanceFailure(error, t("couldntMove")))}
        onCancel={cancellable ? onDone : undefined} />
    );
  }

  return (
    <InPlacePreview
      eyebrow={t("preview")}
      title={t(`title.${move.kind}`)}
      detail={<span className="inline-flex items-center gap-1.5"><Clock aria-hidden className="size-[15px]" />{t("insteadOf", { day: day(original, locale) })}</span>}
      actions={
        <>
          <Button variant="outline" onClick={onDone}>{t("cancel")}</Button>
          {move.canMove ? (
            <AsyncButton pending={commands.move.isLoading} onClick={() => void confirm()}>
              {t(`go.${move.kind}`, { count: move.affected })}
            </AsyncButton>
          ) : null}
        </>
      }
    >
      <Caret at={caretAt} preview />
      {!move.canMove && move.blocker ? (
        <div className="flex items-center gap-3 rounded-inset bg-inlay px-3.5 py-3 type-body">
          <span className="text-foreground">{t(`blocker.${move.blocker}`)}</span>
          {move.blocker === "noDraftRound" ? (
            <DraftRoundButton cycleId={year.cycleId} size="sm" variant="outline" className="ms-auto" />
          ) : null}
        </div>
      ) : null}
      <div>
        {move.kind === "closePlanning" ? (
          <>
            <PreviewRow label={t("everyone")} count={year.total}>{t("rows.updatesOpen")}</PreviewRow>
            <PreviewRow label={t("approvedPlans")} count={sum(everyone("Execution", "Review", "ResultsOut"))}>
              <Faces people={faces(everyone("Execution", "Review", "ResultsOut"))} />{t("rows.locked")}
            </PreviewRow>
            <PreviewRow label={t("stillWriting")} count={move.affected}>
              <Faces people={move.people.slice(0, 3)} />{t("rows.keepGoing")}
            </PreviewRow>
          </>
        ) : move.kind === "launchRound" ? (
          <>
            <PreviewRow label={t("everyoneInTheRound")} count={move.affected}>
              <Faces people={move.people.slice(0, 3)} />{t("rows.selfReviewOpens")}
            </PreviewRow>
            <PreviewRow label={t("managers")}>{t("rows.reviewsOpen")}</PreviewRow>
          </>
        ) : null}
      </div>
      {move.kind === "release" ? null : (
        <div className="flex items-center gap-2 type-body text-muted-foreground">
          <Bell aria-hidden className="size-[15px]" />
          {t("oneNotificationEach")}
        </div>
      )}
    </InPlacePreview>
  );
}

function Faces({ people }: { people: YearPersonDto[] }) {
  return people.length ? <AvatarStack names={people.map((p) => p.name)} ids={people.map((p) => p.employeeId)} size="md" max={3} /> : null;
}

// ── The phase's steps with the people in each (D-55, D-56) ────────────────────────────────────────

/** A column of the year's people, with the standings it gathers (what its count opens). */
type YearColumn = FlowColumn & { standings: YearStanding[] };

const GOAL_STATES: { status: ObjectiveStatus; tone: FlowTone; head: "ok" | "warn" | "bad" }[] = [
  { status: "OnTrack", tone: "ok", head: "ok" },
  { status: "AtRisk", tone: "wa", head: "warn" },
  { status: "OffTrack", tone: "no", head: "bad" },
];

function useColumns(year: YearDto, phase: CyclePhase): YearColumn[] {
  const t = useTranslations("year.PhaseSteps");
  const state = useTranslations("objective.GoalState");
  const team = year.scope === "Team";
  const step = (p: CyclePhase) => year.steps.find((s) => s.phase === p)!;
  const of = (key: string, label: string, tone: FlowTone, groups: YearStepDto["groups"], here = false): YearColumn => ({
    key, label, tone, here,
    count: groups.reduce((n, g) => n + g.count, 0),
    people: groups.flatMap((g) => g.people),
    standings: [...new Set(groups.map((g) => g.standing))],
  });
  const pick = (p: CyclePhase, ...standings: YearStanding[]) => step(p).groups.filter((g) => standings.includes(g.standing));
  const all = (...phases: CyclePhase[]) => phases.flatMap((p) => step(p).groups);
  const notEmpty = (column: FlowColumn) => column.count > 0;

  if (phase === "Planning") {
    const columns = [
      of("notStarted", t("notStarted"), "mu", pick("Planning", "notStarted")),
      of("writing", t("writing"), "pr", pick("Planning", "drafting", "returned")),
      of("withManager", team ? t("withYou") : t("withTheirManager"), "pr", pick("Planning", "submitted"), team),
      of("approved", t("approved"), "ok", all("Execution", "Review", "ResultsOut")),
    ];
    // First use (D-56): everyone in the first step with their faces and the real count; the later steps outlines.
    if (year.total > 0 && columns[0]!.count === year.total) {
      const places = team ? [2, 2, 4] : [7, 6, 9];
      columns.slice(1).forEach((column, i) => (column.ghost = places[i]));
    }
    return columns;
  }
  if (phase === "Execution" && team) {
    // A manager's people by their goals' state, worst first to the end (B-405): the goal that's in it under the name.
    const running = step("Execution").groups.flatMap((g) => g.people);
    const by = (key: string, label: string, tone: FlowTone, people: YearPersonDto[]): YearColumn => ({
      key, label, tone, count: people.length, standings: [],
      people: people.map((p) => ({
        ...p,
        detail: p.goalTitle ? (p.moreGoals > 0 ? t("goalAndMore", { goal: p.goalTitle, count: p.moreGoals }) : p.goalTitle) : undefined,
      })),
    });
    return [
      of("stillPlanning", t("stillPlanning"), "mu", all("Planning")),
      ...GOAL_STATES.map(({ status, tone, head }) => ({ ...by(status, state(status), tone, running.filter((p) => p.goalState === status)), stateHead: head })),
      by("noState", t("noUpdateYet"), "mu", running.filter((p) => !p.goalState)),
    ].filter((column) => !["stillPlanning", "noState"].includes(column.key) || notEmpty(column));
  }
  if (phase === "Execution") {
    return [
      of("stillPlanning", t("stillPlanning"), "mu", all("Planning")),
      of("updated", t("updated"), "ok", pick("Execution", "updated")),
      of("lastMonth", t("lastMonth"), "pr", pick("Execution", "lastMonth")),
      of("earlier", t("earlier"), "wa", pick("Execution", "earlier")),
      of("never", t("never"), "mu", pick("Execution", "never")),
    ].filter((column) => column.key !== "stillPlanning" || notEmpty(column));
  }
  if (phase === "Review") {
    return [
      of("notInRound", t("notInRound"), "mu", all("Planning", "Execution")),
      of("selfReview", t("selfReview"), "mu", pick("Review", "selfReview")),
      of("withManager", team ? t("yoursToWrite") : t("withTheirManager"), "pr", pick("Review", "withManager"), team),
      of("reviewed", t("reviewed"), "ok", [...pick("Review", "reviewed"), ...all("ResultsOut")]),
      { ...of("flagged", t("flaggedForALook"), "wa", pick("Review", "flagged")), stateHead: "warn" as const },
    ].filter((column) => !["notInRound", "flagged"].includes(column.key) || notEmpty(column));
  }
  return [
    of("notInRound", t("notInRound"), "mu", all("Planning", "Execution")),
    of("stillWritten", t("stillBeingWritten"), "mu", all("Review")),
    of("notRead", t("notReadYet"), "pr", pick("ResultsOut", "released")),
    of("acknowledged", t("acknowledged"), "ok", pick("ResultsOut", "acknowledged")),
    of("closed", t("closedWithoutResult"), "mu", pick("ResultsOut", "closed")),
  ].filter((column) => !["notInRound", "closed"].includes(column.key) || notEmpty(column));
}

function PhaseSteps({ year, phase }: { year: YearDto; phase: CyclePhase }) {
  const t = useTranslations("year.PhaseSteps");
  const locale = useLocale();
  const columns = useColumns(year, phase);
  const team = year.scope === "Team";
  const step = (p: CyclePhase) => year.steps.find((s) => s.phase === p)!;
  const past = (...phases: CyclePhase[]) => phases.reduce((n, p) => n + step(p).count, 0);
  const title = team ? t("yourTeam") : t(`title.${phase}`);
  const right = team ? t("people", { count: year.total })
    : phase === "Planning" ? t("putForward", { count: step("Planning").groups.filter((g) => g.standing === "submitted").reduce((n, g) => n + g.count, 0) + past("Execution", "Review", "ResultsOut"), total: year.total })
      : phase === "Execution" ? t("people", { count: year.total })
        : phase === "Review" ? t("reviewedOf", { count: columns.find((c) => c.key === "reviewed")?.count ?? 0, total: year.total })
          : t("released", { day: dayMonth(step("ResultsOut").start, locale) });

  return (
    <FlowSection title={title} right={right}>
      <StepFlow columns={columns} total={year.total} named={team} arrows={!(team && phase === "Execution")} />
    </FlowSection>
  );
}

