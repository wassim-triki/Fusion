"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import { YEAR_NOT_UPDATED, type CyclePhase, type FusionWorkItem, type ObjectiveStatus, type YearDto, type YearPersonDto, type YearReleaseDto, type YearStanding, type YearStepDto } from "@repo/api";
import { useFusionWork, useTenantSummary } from "@repo/api/query";
import { Button } from "@repo/ds/components/ui/button";
import { dateFormatter } from "@repo/ds/lib/dates";
import { Bell, Check, Clock, FastForward, Target } from "@repo/ds/icons";
import { AsyncButton, InPlacePreview, PageContainer, EmptyPage, PageSkeleton, PreviewRow } from "@repo/ds/shell";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useWorkspaceContext, useYear, useYearCommands } from "../../api/use-workspace";
import { ContentUnavailable } from "../content-unavailable";
import { movedSteps, YearTimeline, yearPosition } from "./year-timeline";
import { appHref, day, dayMonth, daysBetween, firstName } from "./year-words";
import { YearYou } from "./year-you";
import { YearPicker } from "./year-picker";
import { FlowSection, StepFlow, type FlowColumn, type FlowTone } from "./step-flow";
import { em, NextCard, type NextColumn } from "./year-next";
import { YearPeoplePanel, type PeopleOpen } from "./year-people";
import { ReleaseMoment, useReleaseRun } from "./year-release";
import { calibrationHref, newReviewRoundHref } from "@/lib/performance-routes";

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

  if (context.isLoading || (cycleId && year.isLoading)) return <PageSkeleton rows={4} label={t("loading")} />;
  if (context.error) return <ContentUnavailable error={context.error} onRetry={context.refetch} />;
  if (!selected || selected.state === "Draft") {
    return (
      <PageContainer>
        <EmptyPage
          headingLevel={1}
          title={selected ? t("beingSetUp", { name: selected.name }) : t("noYear")}
          description={administers ? undefined : t("noYearYet")}
          action={administers ? (
            <Button asChild>
              <Link href="/year/setup">{selected ? t("continueSetup") : t("setUpTheYear")}</Link>
            </Button>
          ) : undefined}
        />
      </PageContainer>
    );
  }
  if (year.error) return <ContentUnavailable error={year.error} onRetry={year.refetch} />;
  if (!year.data || (!chosen && landsOnInsights(year.data, administers))) return <PageSkeleton rows={4} label={t("loading")} />;
  return <TheYear year={year.data} refetch={year.refetch} />;
}

/**
 * D-89: once a year has ended with its results out, its administrator lands on Insights › Performance (how it ended,
 * with setting up the next on top) instead of the Year page, unless they picked a year to look at.
 */
function landsOnInsights(year: YearDto, administers: boolean): boolean {
  return administers && year.phase === "ResultsOut" && year.today > year.endDate;
}

function useInsightsLanding(year: YearDto | undefined, administers: boolean) {
  const params = useSearchParams();
  const chosen = params.has("cycle");
  useEffect(() => {
    if (year && !chosen && landsOnInsights(year, administers)) window.location.replace("/core/insights/performance");
  }, [year, administers, chosen]);
  return chosen;
}

function TheYear({ year, refetch }: { year: YearDto; refetch: () => Promise<unknown> }) {
  const t = useTranslations("year.YearPage");
  const locale = useLocale();
  const params = useSearchParams();
  const move = year.nextMove;
  // The Calibration page's Release opens the preview here (D-72).
  const [previewing, setPreviewing] = useState(() => params.get("release") === "1" && move?.kind === "release" && move.canMove);
  const current = year.phase;
  // On results day the release moment is the next step itself (D-105), with nothing to cancel.
  const resultsDay = year.scope === "Company" && move?.kind === "release" && move.canMove && !!move.release
    && year.today >= (year.steps.find((s) => s.phase === "ResultsOut")?.start ?? year.endDate);
  const moving = previewing || resultsDay;
  const steps = moving && move && current ? movedSteps(year.steps, current, year.today) : year.steps;
  const long = dateFormatter({ day: "numeric", month: "long", year: "numeric" }, locale);
  const longDay = (iso: string) => long.format(new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))));
  const caretAt = yearPosition(year.startDate, year.endDate, year.today);
  // Once released, the moment stays on screen as the year moves on, until it's closed (B-433).
  const [released, setReleased] = useState<{ count: number; release: YearReleaseDto; roundId: string | null } | null>(null);
  // A step's count opens its people (B-465).
  const [people, setPeople] = useState<PeopleOpen | null>(null);

  const openPreview = async () => {
    await refetch();
    setPreviewing(true);
  };

  return (
    <PageContainer>
      <div className="grid max-w-[1120px] gap-[22px]">
        <div className="flex items-end gap-4 pt-2">
          <div className="grid gap-1">
            <span className="flex items-center gap-1.5">
              <h1 className="type-display text-foreground">{year.name}</h1>
              <YearPicker selectedId={year.cycleId} />
            </span>
            <span className="type-body text-muted-foreground">{t("dates", { start: longDay(year.startDate), end: longDay(year.endDate) })}</span>
          </div>
          {/* A round coming up opens from its own card ("Open it today"), not from the header. */}
          {move && !moving && !(move.kind === "launchRound" && move.canMove && move.opensOn) ? (
            <Button variant="outline" className="ms-auto" onClick={() => void openPreview()}>
              <FastForward aria-hidden className="size-4" />
              {t(`move.${move.kind}`)}
            </Button>
          ) : null}
        </div>
        <div className="-mt-2">
          <YearTimeline start={year.startDate} end={year.endDate} today={year.today} steps={steps} current={moving && move ? move.to : current} />
        </div>
        {released ? (
          <ReleaseMoment release={released.release} affected={released.count} roundId={released.roundId} insteadOf={null} run={null}
            released={{ count: released.count, day: dayMonth(year.today, locale) }} pending={false} caret={<Caret at={caretAt} />}
            onRelease={() => undefined} onCancel={() => setReleased(null)} onDone={() => setReleased(null)} />
        ) : moving && move ? (
          <MovePreview year={year} caretAt={caretAt} cancellable={!resultsDay} onDone={() => setPreviewing(false)}
            onReleased={(count, release, roundId) => { setReleased({ count, release, roundId }); setPreviewing(false); }} />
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

/// ── The next step, hanging from today (D-105, D-106) ──────────────────────────────────────────────

interface Next {
  eyebrow: string;
  when?: string;
  headline: ReactNode;
  sub?: ReactNode;
  action?: ReactNode;
  columns?: NextColumn[];
  body?: ReactNode;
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
  const { body, ...next } = useNext(year, onPreview, onPeople);
  return <NextCard caret={<Caret at={caretAt} />} {...next}>{body}</NextCard>;
}

const BIG = "h-12 px-[22px] type-label";

/** What the viewer does next: HR's move through the year, else their own work, else who it waits on (D-49), else nothing. */
function useNext(year: YearDto, onPreview: () => void, onPeople: (open: PeopleOpen) => void): Next {
  const t = useTranslations("year.NextStep");
  const locale = useLocale();
  const commands = useYearCommands(year.cycleId);
  const work = useFusionWork(PERFORMANCE);
  const tenant = useTenantSummary();
  const [nudged, setNudged] = useState<ReadonlySet<string>>(new Set());
  const [nudgedManagers, setNudgedManagers] = useState<ReadonlySet<string>>(new Set());
  const phase = year.phase;
  const flow = useColumns(year, phase ?? "Planning");
  const step = (p: CyclePhase) => year.steps.find((s) => s.phase === p)!;
  const count = (p: CyclePhase, ...standings: YearStanding[]) =>
    step(p).groups.filter((g) => standings.includes(g.standing)).reduce((sum, g) => sum + g.count, 0);
  const inDays = (iso: string) => Math.max(0, daysBetween(year.today, iso));
  const planningEnd = step("Planning").end;
  const reviewStart = step("Review").start;
  const resultsStart = step("ResultsOut").start;
  const upcoming =
    phase === "Planning" ? t("plansDue", { day: day(planningEnd, locale), days: inDays(planningEnd) })
      : phase === "Execution" ? t("reviewsOpen", { day: day(reviewStart, locale) })
        : phase === "Review" ? t("resultsFrom", { day: day(resultsStart, locale) })
          : t("yearEnds", { name: year.name, day: day(year.endDate, locale) });

  // The phase's people as the card's columns; the steps section below gives way to them for a company (D-105).
  const col = (key: string, over: Partial<NextColumn> = {}): NextColumn | null => {
    const c = flow.find((f) => f.key === key);
    return c ? {
      key: c.key, number: c.count, label: c.label, tone: c.tone, faces: c.people, count: c.count,
      onOpen: () => onPeople({ label: c.label, standings: c.standings }), ...over,
    } : null;
  };
  const cols = (...list: (NextColumn | null)[]) => list.filter((c): c is NextColumn => c !== null);
  const byKey = (...keys: string[]) => cols(...keys.map((key) => col(key)));
  const lit = (...keys: string[]) => phaseColumns.map((c) => (keys.includes(c.key) ? { ...c, here: true } : c));
  const phaseColumns = phase === "Planning" ? cols(col("notStarted"), col("writing", { tone: "wa" }), col("withManager"), col("approved"))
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
    <AsyncButton variant={size ? "outline" : "default"} size={size} className={size ? undefined : BIG} title={reminder} pending={commands.nudge.isLoading}
      onClick={() => void run().then(() => setNudged((before) => new Set([...before, key]))).catch((error) => reportPerformanceFailure(error, t("nudgeFailed")))}>
      <Bell aria-hidden className="size-4" />{label}
    </AsyncButton>
  );
  const nudge = (key: string, standings: YearStanding[], label: string, reminder: string, size?: "sm") => nudgeButton(key, label, reminder,
    () => commands.nudge.mutateAsync({ standings }).then((result) => { toast.success(t("nudgedToast", { count: result.nudged })); }), size);

  if (year.scope === "Company") {
    const move = year.nextMove;
    // The drafted round opens by itself on its day (D-74); "Open it today" launches it now.
    if (phase === "Execution" && move?.kind === "launchRound" && move.canMove && move.opensOn && move.opens) {
      const opens = move.opens;
      return quiet({
        when: t("inDays", { count: inDays(move.opensOn) }),
        headline: t("milestone.reviewsOpen", { day: day(move.opensOn, locale) }),
        sub: t("toldThatMorning"),
        action: (
          <Button variant="outline" className={BIG} disabled={commands.move.isLoading}
            onClick={() => void commands.move.mutateAsync({ expectedVersion: year.version, to: "Review" })
              .then(() => toast.success(t("roundOpened")))
              .catch((error) => reportPerformanceFailure(error, t("couldntOpen")))}>
            {t("openItToday")}
          </Button>
        ),
        columns: cols(
          opens.selfReview ? { key: "self", number: opens.people, label: t("round.selfReviews"), tone: "pr", when: t("round.everyone"), faces: opens.peopleFaces.map((name) => ({ name })), count: opens.people } : null,
          opens.peerInput ? { key: "peers", number: opens.peers, label: t("round.peers"), tone: "mu", when: t("round.threeEach") } : null,
          { key: "managers", number: opens.managers, label: t("round.managers"), tone: "mu", faces: opens.managerFaces.map((name) => ({ name })), count: opens.managers,
            when: opens.selfReview ? t("round.onceSelf") : t("round.reviewsDue", { day: day(opens.managerDue, locale) }) },
          { key: "calibration", number: day(opens.managerDue, locale), label: t("round.calibration"), tone: "mu", when: t("round.youAndManagers") },
        ),
      });
    }
    if (phase === "Review" && year.review) {
      const review = year.review;
      if (review.openedOn === year.today && review.reviewed === 0) {
        return quiet({
          when: t("inDays", { count: inDays(review.selfDue ?? review.managerDue) }),
          headline: review.selfDue ? t("milestone.selfReviewsDue", { day: day(review.selfDue, locale) }) : t("milestone.reviewsDue", { day: day(review.managerDue, locale) }),
          sub: t("toldToday", { count: review.total }),
        });
      }
      // Flagged reviews wait on a look in calibration (D-35); the rest are ready as rated.
      if (review.toLookAt > 0)
        return {
          eyebrow: t("yourNextStep"),
          when: t("resultsFrom", { day: day(resultsStart, locale) }),
          headline: t.rich("toLookAt", { count: review.toLookAt, em }),
          action: <Button asChild className={BIG}><Link href={calibrationHref(review.roundId)}>{t("lookAtThem")}</Link></Button>,
          columns: lit("flagged"),
        };
      const behind = review.reviewers.filter((r) => !r.onPace);
      const waiting = behind.filter((r) => !nudgedManagers.has(r.employeeId));
      if (!waiting.length && move?.kind === "release" && move.canMove && move.release) {
        const release = move.release;
        return {
          eyebrow: t("yourNextStep"),
          when: t("resultsDueOut", { day: day(resultsStart, locale) }),
          headline: t.rich("canGetTheirYear", { count: move.affected, em }),
          action: <Button className={BIG} onClick={onPreview}>{t("releaseCount", { count: move.affected })}</Button>,
          columns: cols(
            { key: "ready", number: move.affected, label: t("release.ready"), tone: "ok", here: true, when: t("release.eachTold"),
              faces: release.asRatedFaces, count: move.affected },
            release.toLookAt ? { key: "look", number: release.toLookAt, label: t("release.afterALook"), tone: "pr", when: t("release.flagged"),
              action: <Button asChild size="sm" variant="outline"><Link href={calibrationHref(review.roundId)}>{t("lookAtThem")}</Link></Button> } : null,
            release.stillWriting ? { key: "writing", number: release.stillWriting, label: t("release.stillWriting"), tone: "mu", when: t("release.follow"),
              faces: release.stillWritingFaces, count: release.stillWriting } : null,
          ),
        };
      }
      if (behind.length) {
        // A manager's reviews waiting on them: one nudge, reaching each manager once (D-74).
        const reviews = Math.max(count("Review", "withManager"), behind.reduce((n, r) => n + r.toWrite, 0));
        return {
          eyebrow: t("yourNextStep"),
          when: t("reviewsDue", { day: day(review.managerDue, locale), count: inDays(review.managerDue) }),
          headline: t.rich("reviewsWithManagers", { count: reviews, em }),
          action: !waiting.length ? nudgedButton() : (
            <AsyncButton className={BIG} title={t("reminder.reviews")} pending={commands.nudge.isLoading}
              onClick={() => void commands.nudge.mutateAsync({ employeeIds: waiting.flatMap((r) => r.toWritePeople.map((p) => p.employeeId)) })
                .then(() => {
                  setNudgedManagers((before) => new Set([...before, ...waiting.map((r) => r.employeeId)]));
                  toast.success(waiting.length === 1 ? t("nudgedOne", { name: firstName(waiting[0]!.name) }) : t("nudgedManagers", { count: waiting.length }));
                })
                .catch((error) => reportPerformanceFailure(error, t("nudgeFailed")))}>
              <Bell aria-hidden className="size-4" />
              {waiting.length === 1 ? t("nudgeName", { name: firstName(waiting[0]!.name) }) : t("nudgeManagers", { count: waiting.length })}
            </AsyncButton>
          ),
          columns: lit("withManager"),
        };
      }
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
      const notForward = count("Planning", "notStarted", "drafting", "returned");
      const waiting = count("Planning", "submitted");
      if (notForward > 0)
        return {
          eyebrow: t("yourNextStep"),
          when: upcoming,
          headline: t.rich("plansNotForward", { count: notForward, em }),
          action: nudge("Planning:people", ["notStarted", "drafting", "returned"], t("nudgeTheCount", { count: notForward }), t("reminder.plan")),
          columns: cols(col("notStarted", { here: true }), col("writing", { tone: "wa", here: true }),
            col("withManager", { action: waiting > 0 ? nudge("Planning:managers", ["submitted"], t("nudgeTheManagers"), t("reminder.managers"), "sm") : undefined }),
            col("approved")),
        };
      if (waiting > 0)
        return {
          eyebrow: t("yourNextStep"),
          when: upcoming,
          headline: t.rich("plansWithManagers", { count: waiting, em }),
          action: nudge("Planning:managers", ["submitted"], t("nudgeTheManagers"), t("reminder.managers")),
          columns: lit("withManager"),
        };
      return quiet();
    }
    if (phase === "Execution") {
      const quietPeople = count("Execution", ...YEAR_NOT_UPDATED);
      if (quietPeople > 0)
        return {
          eyebrow: t("yourNextStep"),
          when: upcoming,
          headline: t.rich("notUpdated", { count: quietPeople, em }),
          action: nudge("Execution:quiet", YEAR_NOT_UPDATED, t("nudgeTheCount", { count: quietPeople }), t("reminder.goal")),
          columns: lit(...YEAR_NOT_UPDATED),
        };
      return quiet(move?.blocker === "noDraftRound" ? {
        action: <Button asChild variant="outline" className={BIG}><Link href={newReviewRoundHref()}>{t("draftTheRound")}</Link></Button>,
      } : {});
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
      <ReleaseMoment release={move.release} affected={move.affected} roundId={move.roundId}
        insteadOf={original !== year.today ? t("insteadOf", { day: day(original, locale) }) : null}
        run={releasing.run} released={null} pending={releasing.run !== null} caret={<Caret at={caretAt} />}
        onRelease={() => void releasing.start().catch((error) => reportPerformanceFailure(error, t("couldntMove")))}
        onCancel={cancellable ? onDone : undefined} onDone={onDone} />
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
            <Button asChild size="sm" variant="outline" className="ms-auto"><Link href={newReviewRoundHref()}>{t("draftTheRound")}</Link></Button>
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

