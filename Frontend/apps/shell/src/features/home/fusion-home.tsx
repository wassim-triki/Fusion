"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { AuthUser } from "@repo/auth";
import { useFusionUpcoming, useFusionWork, useGuidance, useMyWelcome, useTenantSummary } from "@repo/api/query";
import { canAccessCoreTeam, canManageCoreEmployees, canViewTenantAdministration, resolveFusionAttentionModules, useAuth, useCompanySetup } from "@repo/auth";
import { Button } from "@repo/ds";
import { Clapping, MessagesSquare, OneOnOnes, Target, UserPlus } from "@repo/ds/icons";
import { PageContainer } from "@repo/ds/shell";
import { dateFormatter } from "@repo/ds/lib/dates";
import { HomeSkeleton } from "./home-skeleton";
import { FirstWeekLead, JoiningTasks } from "./home-cards";
import { SetupGuideCard } from "./setup-guide";
import { SetupRecap } from "./setup-recap";
import { HomeYearLead, useLeadYear } from "./home-company";
import { HomeNeeds } from "./home-needs";
import { ResultLead, SelfReviewLead, resultItem, selfReviewItem } from "./home-self-review";
import { HomeOpen } from "./home-open";
import { HomeAround } from "./home-around";
import { HomeBand, PeersCorner, ReportsCorner } from "./home-band";
import { HomeLine } from "./home-line";
import { HomePeople } from "./home-people";
import { HomeWeek } from "./home-week";
import { HomeWelcome, WelcomeTeam } from "./home-welcome";
import { PLAN_READ, WELCOME_TOUR, inFirstWeek } from "./welcome-model";
import { YourYear, useUpdateGoalHref } from "./your-year";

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

/** Which Home a person lands on (D-147): an administrator's day, HR's line, a manager's people, everyone else's day. */
export type HomeLayout = "today" | "line" | "people";

export function homeLayout(user: AuthUser | null): HomeLayout {
  // An administrator who also leads people stays on Today (D-147).
  if (canViewTenantAdministration(user)) return "today";
  if (canManageCoreEmployees(user)) return "line";
  if (canAccessCoreTeam(user) && user?.employeeId) return "people";
  return "today";
}

/** The greeting's actions (D-110, D-148, D-149): Give praise, and one action for the person. */
function QuickActions({ manager, hr = false, employeeId, praise = true, ask = false }: { manager: boolean; hr?: boolean; employeeId: string | null | undefined; praise?: boolean; ask?: boolean }) {
  const t = useTranslations("home.quick");
  const goal = useUpdateGoalHref(employeeId, !manager && !hr && praise);
  return (
    <>
      {praise ? (
        <Button asChild variant="outline">
          <a href="/performance/feedback?tab=praise&compose=praise"><Clapping data-icon="inline-start" aria-hidden />{t("praise")}</a>
        </Button>
      ) : null}
      {hr ? (
        <Button asChild variant="outline">
          <a href="/core/people/add"><UserPlus data-icon="inline-start" aria-hidden />{t("addPerson")}</a>
        </Button>
      ) : !praise ? null : manager ? (
        <Button asChild variant="outline">
          <a href="/performance/one-on-ones"><OneOnOnes data-icon="inline-start" aria-hidden />{t("book")}</a>
        </Button>
      ) : ask ? (
        <Button asChild variant="outline">
          <a href="/performance/feedback?compose=ask"><MessagesSquare data-icon="inline-start" aria-hidden />{t("ask")}</a>
        </Button>
      ) : employeeId ? (
        <Button asChild variant="outline">
          <a href={goal}><Target data-icon="inline-start" aria-hidden />{t("goal")}</a>
        </Button>
      ) : null}
    </>
  );
}

/**
 * The Fusion home at the shell root (D-31), one Home per kind of person (D-147). Someone new to Fusion opens on the
 * welcome (B-516) until they finish it or say Not now. An administrator's Home opens on the company's setup guide (D-09,
 * D-117) until it's done or hidden, then on the company open (B-514) until that's closed. After that, Today (D-148): the
 * welcome's band every day, its lead for the person (the administrator's year, the employee's goals, the joiner's first
 * week) and their corner of the org chart, then Needs you, This week (D-151), Around the company and Your year. HR
 * gets the next 30 days on one line (D-149); a manager their people on the org chart's dot grid (D-150).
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
  const lead = useLeadYear(performance && administrator);
  const { guidance, pending: guidancePending, update } = useGuidance({ enabled: employee });
  const welcomeMark = guidance.tours[WELCOME_TOUR];
  const welcomeDone = welcomeMark?.state === "finished" || welcomeMark?.state === "closed" || guidance.toursOff;
  // The welcome waits for its record and its people; once it's done, Home never waits on them.
  const welcomeWaits = employee && !setup.show && !setup.finished && (guidancePending || (!welcomeDone && welcome.isLoading));
  const showWelcome = employee && !setup.show && !setup.finished && !guidancePending && !welcomeDone && Boolean(welcome.data);
  const startedOn = welcome.data?.me.startedOn ?? null;
  const joiner = employee && !showWelcome && !administrator && inFirstWeek(startedOn, now);
  const mark = (tour: string, state: "finished" | "closed") =>
    update((current) => ({ ...current, tours: { ...current.tours, [tour]: { state, at: new Date().toISOString() } } }));
  const weekday = (iso: string) => dateFormatter({ weekday: "short" }, locale).format(new Date(`${iso}T12:00:00`));
  const title = name ? t("greetingNamed", { greeting: t(`greeting.${greeting(now)}`), name }) : t(`greeting.${greeting(now)}`);
  const today = capitalized(dateFormatter(DAY, locale).format(now).replace(",", ""));
  // An administrator's Home may open on the guide: while it's read, the frame is the guide's (B-337), but only once their
  // guidance says the guide wasn't closed; a closed guide (setup done) loads in Today's frame.
  if (setup.guide.pending || welcomeWaits) return <HomeSkeleton setup={administrator && setup.hidden === false} />;
  // Every step done: the company open replaces the greeting until it's closed (B-514).
  if (setup.finished)
    return (
      <PageContainer className="max-w-[1150px] space-y-[22px]">
        <HomeOpen onClose={setup.hide} />
        {work.items.length ? <HomeNeeds work={work} upcoming={upcoming} /> : null}
      </PageContainer>
    );
  if (setup.show) {
    // Until the people are in, the administrator has just arrived: the title welcomes them to their company (B-598).
    const arriving = Boolean(tenantName && name) && !setup.guide.steps.find((step) => step.key === "organization")?.done;
    return (
      <PageContainer className="max-w-[1150px] space-y-[22px]">
        <Greeting title={arriving ? t("setup.welcome", { company: tenantName!, name: name! }) : title} sub={today} />
        <SetupGuideCard guide={setup.guide} toursFinished={setup.toursFinished} />
        <SetupRecap guide={setup.guide} />
        {/* Under the setup guide, an empty Needs you says nothing: day one has no work yet. */}
        {work.items.length ? <HomeNeeds work={work} upcoming={upcoming} /> : null}
      </PageContainer>
    );
  }
  if (showWelcome && welcome.data)
    return (
      <PageContainer className="max-w-[1150px] space-y-[22px]">
        <HomeWelcome welcome={welcome.data} employeeId={user?.employeeId} performance={performance} onEnd={(state) => mark(WELCOME_TOUR, state)} />
        {/* Under the welcome, the person's Home from the first visit (B-637): their team, then what's waiting and coming. */}
        <WelcomeTeam welcome={welcome.data} />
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

  if (layout === "people") {
    return (
      <PageContainer className="max-w-[1150px] space-y-[22px]">
        <HomePeople work={work.items} performance={performance} greeting={title} sub={tenantName ? `${today} · ${tenantName}` : today}
          actions={performance ? <QuickActions manager employeeId={user?.employeeId} /> : null} />
        <HomeNeeds work={work} upcoming={upcoming} manager />
        <HomeWeek upcoming={upcoming} canBook={performance} />
        {performance ? <YourYear employeeId={user?.employeeId} enabled /> : null}
        <HomeAround />
      </PageContainer>
    );
  }

  const quiet = !work.modules.some((module) => module.status !== "ready") && work.items.length === 0;
  const dayN = startedOn ? Math.floor((now.getTime() - new Date(`${startedOn}T00:00:00`).getTime()) / DAY_MS) + 1 : null;
  const sub = joiner && dayN && dayN > 0 ? t("dayOfJoiner", { day: today, n: dayN }) : today;
  const corner = !employee ? null : administrator && team ? (
    <ReportsCorner work={work.items} performance={performance} day={weekday} />
  ) : (
    <PeersCorner welcome={welcome.data} joiner={joiner} upcoming={upcoming} day={weekday} />
  );
  const selfReview = administrator && lead.year ? undefined : selfReviewItem(work.items);
  const result = resultItem(work.items);
  let bandLead: ReactNode = null;
  if (joiner)
    bandLead = (
      <FirstWeekLead welcome={welcome} upcoming={upcoming} welcomedAt={welcomeMark?.at ?? null}
        planRead={guidance.tours[PLAN_READ]?.state === "finished"} onPlanRead={() => mark(PLAN_READ, "finished")} />
    );
  else if (administrator && lead.year)
    bandLead = <HomeYearLead year={lead.year} nudge={(standings) => lead.api.nudge(lead.year!.cycleId, { standings })} />;
  else if (performance && employee && result)
    bandLead = <ResultLead item={result} manager={welcome.data?.manager} />;
  else if (performance && employee && selfReview)
    bandLead = <SelfReviewLead item={selfReview} managerName={welcome.data?.manager?.displayName} />;
  else if (performance && employee)
    bandLead = <p className="font-editorial text-2xl text-foreground">{quiet ? t("quiet.title") : t("needsCount", { count: work.items.length })}</p>;
  // The administrator's year leads the band, so their own year waits below; everyone else's sits under This week (D-180).
  const yearBelow = performance && !joiner && (administrator ? Boolean(lead.year) : true);

  return (
    <PageContainer className="max-w-[1150px] space-y-[22px]">
      <HomeBand sub={sub} title={title} lead={bandLead} corner={corner}
        actions={performance && !joiner ? <QuickActions manager={team} employeeId={user?.employeeId} ask={Boolean(selfReview)} /> : null} />
      {joiner ? <JoiningTasks /> : null}
      <HomeNeeds work={work} upcoming={upcoming} />
      <HomeWeek upcoming={upcoming} canBook={performance && employee} todayLine />
      {yearBelow && !administrator ? <YourYear employeeId={user?.employeeId} enabled /> : null}
      {employee ? <HomeAround /> : null}
      {yearBelow && administrator ? <YourYear employeeId={user?.employeeId} enabled /> : null}
    </PageContainer>
  );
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
