"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FusionWorkItem } from "@repo/api";
import type { AuthUser } from "@repo/auth";
import { useCompanyArrivals, useFusionUpcoming, useFusionWork, useGuidance, useMyTeam, useMyWelcome, usePraiseFeed, useTeamPerformance, useTenantSummary } from "@repo/api/query";
import { canAccessCoreTeam, canManageCoreEmployees, canViewTenantAdministration, canManageWorkforceAccess, canViewWorkforceAccess, resolveFusionAttentionModules, useAuth, useCompanySetup } from "@repo/auth";
import { Button, Skeleton } from "@repo/ds";
import { Clapping, MessagesSquare, OneOnOnes, Target, UserPlus } from "@repo/ds/icons";
import { KIND_ICON, KIND_TEXT, PageContainer } from "@repo/ds/shell";
import { dateFormatter } from "@repo/ds/lib/dates";
import { HomeSkeleton } from "./home-skeleton";
import { FirstWeekLead, JoiningTasks } from "./home-cards";
import { CompanyMark, SetupGuideCard } from "./setup-guide";
import { FirstYearButton, NudgeLead, YearFoot, useLeadYear } from "./home-company";
import { HomeNeeds, arrangeNeeds } from "./home-needs";
import { workKind } from "./home-row";
import { OwnLead, OwnLeadButton, resultItem, selfReviewItem } from "./home-self-review";
import { ArrivalBand, leadsWithArrival } from "./home-arrival";
import { HomeAround, PRAISE_SHOWN } from "./home-around";
import { BandLine, HomeBand, PeersCorner, ReportsCorner } from "./home-band";
import { HomeLine } from "./home-line";
import { HomeWeek } from "./home-week";
import { FirstSteps, FirstWeek, HomeWelcome, WelcomeTeam } from "./home-welcome";
import { PLAN_READ, WELCOME_TOUR, inFirstWeek } from "./welcome-model";
import { YourYear, useMyYear, useUpdateGoalHref } from "./your-year";

function greeting(now: Date): "morning" | "afternoon" | "evening" {
  const hour = now.getHours();
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

function firstName(fullName: string | undefined): string | null {
  return fullName?.trim().split(/\s+/)[0] || null;
}

const DAY = { weekday: "long", day: "numeric", month: "long" } as const;
const DAY_MS = 86_400_000;

/** French writes weekdays in lower case; the day line starts the line, so it starts with a capital. */
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Which Home a person lands on (D-147): an administrator's day, HR's line, everyone else's day (a manager's with their people in the corner). */
export type HomeLayout = "today" | "line";

export function homeLayout(user: AuthUser | null): HomeLayout {
  // An administrator who also leads people stays on Today (D-147).
  if (canViewTenantAdministration(user)) return "today";
  if (canManageCoreEmployees(user)) return "line";
  return "today";
}

/** The greeting's actions (D-110, D-148, D-149): Give praise, and one action for the person. */
function QuickActions({ manager, hr = false, employeeId, praise = true, ask = false, goals = true, second = false }: { manager: boolean; hr?: boolean; employeeId: string | null | undefined; praise?: boolean; ask?: boolean; goals?: boolean; second?: boolean }) {
  const t = useTranslations("home.quick");
  const goal = useUpdateGoalHref(employeeId, !manager && !hr && praise);
  // Beside the band's main button (B-821), one of them, as an outline.
  if (second)
    return (
      <Button asChild variant="outline">
        <a href="/performance/feedback?tab=praise&compose=praise"><Clapping data-icon="inline-start" className={KIND_TEXT.praise} aria-hidden />{t("praise")}</a>
      </Button>
    );
  return (
    <>
      {praise ? (
        <Button asChild>
          <a href="/performance/feedback?tab=praise&compose=praise"><Clapping data-icon="inline-start" aria-hidden />{t("praise")}</a>
        </Button>
      ) : null}
      {hr ? (
        <Button asChild variant={praise ? "outline" : "default"}>
          <a href="/core/people/add"><UserPlus data-icon="inline-start" aria-hidden />{t("addPerson")}</a>
        </Button>
      ) : !praise ? null : manager ? (
        <Button asChild variant="outline">
          <a href="/performance/one-on-ones"><OneOnOnes data-icon="inline-start" className={KIND_TEXT.meeting} aria-hidden />{t("book")}</a>
        </Button>
      ) : ask ? (
        <Button asChild variant="outline">
          <a href="/performance/feedback?compose=ask"><MessagesSquare data-icon="inline-start" className={KIND_TEXT.feedback} aria-hidden />{t("ask")}</a>
        </Button>
      ) : employeeId && goals ? (
        <Button asChild variant="outline">
          <a href={goal}><Target data-icon="inline-start" className={KIND_TEXT.goal} aria-hidden />{t("goal")}</a>
        </Button>
      ) : null}
    </>
  );
}

/**
 * The band's words for the thing that leads Needs you (B-821): what its button does, said whole since the row isn't beside
 * it. Null for work only answered in its row, whose button needs its context.
 */
function leadLabel(item: FusionWorkItem | null, t: ReturnType<typeof useTranslations<"home">>): string | null {
  if (!item || item.kind === "review-self-late" || item.kind === "one-on-one-action" || item.kind === "mid-year-check-in" || item.kind === "peer-input") return null;
  const name = firstName(item.subject?.displayName);
  switch (item.kind) {
    case "plan-decision":
      return name ? t("lead.plan", { name }) : null;
    case "goals-off-track":
      return name ? t("lead.goals", { name }) : null;
    case "manager-assessment":
      return name ? t(item.actionLabel === "Continue" ? "lead.reviewDraft" : "lead.review", { name }) : null;
    case "feedback-request":
      return name ? t("lead.feedback", { name }) : null;
    case "one-on-one-book":
      return name ? t("quick.bookWith", { name }) : null;
    case "carried-goal":
      return t("lead.carried");
    case "calibration":
      return t("lead.calibration");
    default:
      return item.actionLabel ?? null;
  }
}

/** The band's main button: the thing that leads Needs you. */
function LeadButton({ item, label }: { item: FusionWorkItem; label: string }) {
  const kind = workKind(item);
  const Icon = kind ? KIND_ICON[kind] : null;
  return (
    <Button asChild>
      <a href={item.href}>{Icon ? <Icon data-icon="inline-start" aria-hidden /> : null}{label}</a>
    </Button>
  );
}

/**
 * The Fusion home at the shell root (D-31), one Home per kind of person (D-147). Someone new to Fusion opens on the
 * welcome (B-516) until they finish it or say Not now. An administrator's Home opens on the company's setup guide (D-09,
 * D-117), which ends on the company set up until they go on to their Home (B-756). After that, Today (D-148): the
 * welcome's band every day, its lead for the person (the administrator's year, the employee's goals, the joiner's first
 * week), the thing that leads Needs you as its button (B-821) and their corner of the org chart, then Needs you, This week
 * (D-151) and Around the company. Your year sits under the band once its plan is approved, under Needs you before. HR
 * gets the next 30 days on one line (D-149); a manager their people (D-150).
 */
export function FusionHomeContent() {
  const t = useTranslations("home");
  const locale = useLocale();
  const { user } = useAuth();
  const name = firstName(user?.fullName);
  const now = new Date();
  const modules = resolveFusionAttentionModules(user);
  const performance = modules.includes("performance");
  const work = useFusionWork(modules, { enabled: Boolean(user?.tenantId) });
  const upcoming = useFusionUpcoming(modules, { enabled: Boolean(user?.tenantId) });
  const team = canAccessCoreTeam(user) && Boolean(user?.employeeId);
  const administrator = canViewTenantAdministration(user);
  const setup = useCompanySetup();
  const employee = Boolean(user?.employeeId);
  const welcome = useMyWelcome(employee);
  const tenantName = useTenantSummary().data?.name;
  const layout = homeLayout(user);
  const myYear = useMyYear(user?.employeeId, performance && employee);
  const lead = useLeadYear(performance && employee);
  const arrivals = useCompanyArrivals(administrator && canViewWorkforceAccess(user) && !setup.show && !setup.finished && !setup.guide.pending && !lead.year);
  const { guidance, pending: guidancePending, update } = useGuidance({ enabled: employee });
  const welcomeMark = guidance.tours[WELCOME_TOUR];
  const welcomeDone = welcomeMark?.state === "finished" || welcomeMark?.state === "closed" || guidance.toursOff;
  // The welcome waits for its record and its people; once it's done, Home never waits on them.
  // An administrator set the company up: nobody welcomes them to it.
  const welcomeWaits = employee && !administrator && (guidancePending || (!welcomeDone && welcome.isLoading));
  // A manager's everyday Home opens whole: the year decides whether their team shows under the band, and the corner draws
  // the team, so neither pops in after the page.
  const myTeam = useMyTeam(team && employee && !administrator);
  // Everyone's band leads with what's most urgent (B-821), so it waits for the work: its button never changes once shown. It waits for their year too, whose card's place depends on it.
  const everydayWaits = employee && !administrator && (
    (team && (lead.pending || welcome.isLoading || (myTeam.isLoading && !myTeam.data)))
    || (layout === "today" && (work.modules.some((module) => module.status === "loading") || (performance && myYear.isPending)))
  );
  // Opening their profile ends the welcome, but it stays on screen while the browser leaves for the profile.
  const [leaving, setLeaving] = useState(false);
  const [inviting, setInviting] = useState(false);
  const showWelcome = employee && !administrator && !guidancePending && (!welcomeDone || leaving) && Boolean(welcome.data);
  const startedOn = welcome.data?.me.startedOn ?? null;
  const joiner = employee && !showWelcome && !administrator && inFirstWeek(startedOn, now);
  const mark = (tour: string, state: "finished" | "closed") =>
    update((current) => ({ ...current, tours: { ...current.tours, [tour]: { state, at: new Date().toISOString() } } }));
  const weekday = (iso: string) => dateFormatter({ weekday: "short" }, locale).format(new Date(`${iso}T12:00:00`));
  const title = name ? t("greetingNamed", { greeting: t(`greeting.${greeting(now)}`), name }) : t(`greeting.${greeting(now)}`);
  const today = capitalized(dateFormatter(DAY, locale).format(now).replace(",", ""));
  // An administrator's Home may open on the guide: while it's read, the frame is the guide's (B-337), but only once their
  // guidance says the guide wasn't closed; a closed guide (setup done) loads in Today's frame.
  if (setup.guide.pending || welcomeWaits || everydayWaits) return <HomeSkeleton setup={administrator && setup.hidden === false} />;
  if (setup.show || setup.finished) {
    // The end waits for the invitations' moment to be closed.
    const finished = setup.finished && !inviting;
    // Until the people are in, the administrator has just arrived: the title welcomes them to their company (B-598).
    const arriving = Boolean(tenantName && name) && !setup.guide.steps.find((step) => step.key === "organization")?.done;
    return (
      <PageContainer className="max-w-[1150px] space-y-[22px]">
        <div className="flex items-center gap-4 pt-1">
          {/* The finish carries the company's mark itself, large. */}
          {finished ? null : <CompanyMark size="lg" />}
          <h1 className="type-display text-[2rem] text-foreground">{arriving ? t("setup.welcome", { company: tenantName!, name: name! }) : title}</h1>
        </div>
        <SetupGuideCard guide={setup.guide} toursFinished={setup.toursFinished} inviting={inviting} onInviting={setInviting} onFinish={setup.hide} />
        {finished ? <ReadyHome team={team} performance={performance} arriving={canViewWorkforceAccess(user)} /> : null}
      </PageContainer>
    );
  }
  if (showWelcome && welcome.data)
    return (
      <PageContainer className="max-w-[1150px] space-y-[22px]">
        <HomeWelcome welcome={welcome.data} onEnd={(state) => {
          if (state === "finished") setLeaving(true);
          mark(WELCOME_TOUR, state);
        }} />
        {/* Under the welcome, the person's Home from the first visit (B-637): their team, then what's waiting and coming. */}
        <FirstWeek welcome={welcome.data} performance={performance} upcoming={upcoming.items} />
        <WelcomeTeam welcome={welcome.data} performance={performance} />
        {work.items.length ? <HomeNeeds work={work} upcoming={upcoming} /> : null}
        <HomeWeek upcoming={upcoming} canBook={performance} />
        <HomeAround />
      </PageContainer>
    );

  if (layout === "line")
    return (
      <PageContainer className="max-w-[1150px] space-y-[22px]">
        <div className="flex flex-wrap items-end gap-5 pt-1.5">
          <Greeting title={title} sub={tenantName ? `${today} · ${tenantName}` : today} />
          <div className="ms-auto flex flex-wrap gap-2"><QuickActions manager={false} hr praise={performance} employeeId={user?.employeeId} /></div>
        </div>
        <HomeLine work={work.items} />
        <HomeNeeds work={work} upcoming={upcoming} />
        {employee ? <HomeAround /> : null}
        {performance ? <YourYear employeeId={user?.employeeId} enabled /> : null}
      </PageContainer>
    );

  // Set up and before its first year, the company is on its way in: the administrator's Home is about that (B-756).
  if (administrator && !lead.year) {
    if (arrivals.loading || lead.pending) return <HomeSkeleton />;
    if (leadsWithArrival(arrivals, lead.none))
      return (
        <PageContainer className="max-w-[1150px] space-y-[22px]">
          <ArrivalBand arrivals={arrivals} selfId={user?.employeeId} sub={today} title={title} firstYear={lead.none} canInvite={canManageWorkforceAccess(user)} />
          {work.items.length || work.modules.some((module) => module.status === "error") ? <HomeNeeds work={work} upcoming={upcoming} /> : null}
          <HomeWeek upcoming={upcoming} canBook={performance && employee} todayLine quiet />
          {employee ? <HomeAround /> : null}
        </PageContainer>
      );
  }

  const quiet = !work.modules.some((module) => module.status !== "ready") && work.items.length === 0;
  const dayN = startedOn ? Math.floor((now.getTime() - new Date(`${startedOn}T00:00:00`).getTime()) / DAY_MS) + 1 : null;
  const sub = joiner && dayN && dayN > 0 ? t("dayOfJoiner", { day: today, n: dayN }) : today;
  // Before the company's first year, a manager's everyday Home is about their team: shown in full below the band.
  const teamBelow = team && !administrator && !lead.year && !lead.pending && Boolean(welcome.data);
  const corner = !employee ? null : team ? (
    <ReportsCorner work={work.items} performance={performance} day={weekday} />
  ) : (
    <PeersCorner welcome={welcome.data} upcoming={upcoming} day={weekday} />
  );
  const selfReview = lead.runs ? undefined : selfReviewItem(work.items);
  const result = resultItem(work.items);
  // Counted as Needs you shows them: a team's first 1:1s are one line (B-637).
  const { toBook, count: needs, first } = arrangeNeeds(work.items, team && !administrator, now);
  // A manager whose one thing is their team's first 1:1s: the band says it with their faces and books them (Needs you
  // would only repeat it).
  const firstOnes = team && !administrator && toBook.length > 0 && needs === 1 ? toBook.map((item) => item.subject!) : null;
  // The band's own lead (a result, the self-review) keeps its button; otherwise the first thing waiting is the main one.
  const ownLead = !performance || joiner ? undefined : result ?? selfReview;
  const next = employee && !administrator && !ownLead ? first : null;
  const nextLabel = leadLabel(next, t);
  const leads = Boolean(next && nextLabel);
  // Setting up the first year is the administrator's main button until there is one.
  const main = ownLead ? <OwnLeadButton item={ownLead} /> : leads ? <LeadButton item={next!} label={nextLabel!} /> : !lead.year && lead.none ? <FirstYearButton /> : null;
  let bandLead: ReactNode = null;
  if (joiner)
    bandLead = (
      <FirstWeekLead welcome={welcome} upcoming={upcoming} welcomedAt={welcomeMark?.at ?? null}
        planRead={guidance.tours[PLAN_READ]?.state === "finished"} onPlanRead={() => mark(PLAN_READ, "finished")} />
    );
  else if (!lead.year && lead.none) bandLead = <BandLine>{t("company.noYear")}</BandLine>;
  else if (ownLead) bandLead = <OwnLead item={ownLead} />;
  else if (performance && employee && !work.items.length && work.modules.some((module) => module.status === "loading"))
    bandLead = <Skeleton className="h-8 w-60" />;
  else if (performance && employee)
    bandLead = <BandLine>{firstOnes ? t("firstOneOnOnes.title", { count: firstOnes.length }) : quiet ? t("quiet.title") : t("needsCount", { count: needs })}</BandLine>;
  // New to Fusion this week (a joiner, or anyone the welcome met in the last 7 days): the band offers what's left of
  // their first week before the everyday actions.
  const newHere = employee && !administrator && (joiner || inFirstWeek(welcomeMark?.at?.slice(0, 10) ?? null, now));
  const everyday = (second: boolean) => performance && !joiner && firstOnes ? (
    <>
      <Button asChild>
        <a href="/performance/one-on-ones"><OneOnOnes data-icon="inline-start" aria-hidden />{t("firstOneOnOnes.book")}</a>
      </Button>
      <Button asChild variant="outline">
        <a href="/performance/feedback?tab=praise&compose=praise"><Clapping data-icon="inline-start" aria-hidden />{t("quick.praise")}</a>
      </Button>
    </>
  ) : performance && !joiner ? <QuickActions manager={team} employeeId={user?.employeeId} ask={Boolean(selfReview)} goals={lead.year?.phase !== "ResultsOut"} second={second} /> : null;
  // The administrator's year leads the band, so their own year waits at the end. Everyone else's goals sit right under the
  // band once the plan is approved (rehearsal 3.3); while it's being written, what's waiting comes first (B-821).
  const running = myYear.data?.currentCycle?.planStatus === "Approved";
  const ownYear = <YourYear employeeId={user?.employeeId} enabled quiet asked={work.items.some((item) => item.kind === "plan-write" || item.kind === "plan-revise")} />;
  // Whoever runs the year leads with its one number to act on.
  const runs = !joiner && Boolean(lead.year) && lead.runs;
  const yearBelow = performance && !joiner && (administrator ? Boolean(lead.year) : true);

  return (
    <PageContainer className="max-w-[1150px] space-y-[22px]">
      <HomeBand sub={sub} title={title} corner={corner}
        lead={runs ? <NudgeLead year={lead.year!} nudge={(standings) => lead.api.nudge(lead.year!.cycleId, { standings })} beside={everyday} /> : bandLead}
        actions={runs || (employee && !welcome.data && !main) ? null : (
          <>
            {main}
            {newHere && welcome.data && !firstOnes ? (
              <FirstSteps welcome={welcome.data} performance={performance} upcoming={upcoming.items} second={Boolean(main)} fallback={everyday(Boolean(main))} />
            ) : everyday(Boolean(main))}
          </>
        )}
        foot={lead.year && !joiner ? <YearFoot year={lead.year} link={lead.runs} /> : null} />
      {joiner ? <JoiningTasks /> : null}
      {yearBelow && !administrator && running ? ownYear : null}
      {teamBelow && welcome.data ? <WelcomeTeam welcome={welcome.data} performance={performance} everyday /> : null}
      {/* The band says the quiet day, so an empty Needs you or week says nothing under it. */}
      {firstOnes ? null : <HomeNeeds work={work} upcoming={upcoming} manager={team && !administrator} quiet ledId={(ownLead ?? (leads ? next : null))?.id} />}
      {yearBelow && !administrator && !running ? ownYear : null}
      <HomeWeek upcoming={upcoming} canBook={performance && employee} todayLine quiet />
      {employee ? <HomeAround /> : null}
      {yearBelow && administrator ? <YourYear employeeId={user?.employeeId} enabled /> : null}
    </PageContainer>
  );
}

/** While the finished setup is read, the everyday Home behind its button gets ready, so it opens whole (B-756). */
function ReadyHome({ team, performance, arriving }: { team: boolean; performance: boolean; arriving: boolean }) {
  useCompanyArrivals(arriving);
  useMyTeam(team);
  useTeamPerformance(team && performance);
  usePraiseFeed({ scope: "all", limit: PRAISE_SHOWN }, { enabled: performance });
  return null;
}

/** The greeting over the setup guide: the day and the company under it. */
function Greeting({ title, sub }: { title: string; sub: ReactNode }) {
  return (
    <div className="grid gap-1.5 pt-1">
      <h1 className="type-display text-[2rem] text-foreground">{title}</h1>
      <p className="type-body-secondary text-muted-foreground">{sub}</p>
    </div>
  );
}
