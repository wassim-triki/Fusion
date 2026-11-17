"use client";

import { useLocale, useTranslations } from "next-intl";
import { useFusionUpcoming, useFusionWork, useGuidance, useMyWelcome, useTenantSummary } from "@repo/api/query";
import { canAccessCoreTeam, canViewTenantAdministration, resolveFusionAttentionModules, useAuth, useCompanySetup } from "@repo/auth";
import { Button } from "@repo/ds";
import { Clapping, OneOnOnes, Target } from "@repo/ds/icons";
import { PageContainer } from "@repo/ds/shell";
import { dateFormatter } from "@repo/ds/lib/dates";
import { HomeSkeleton } from "./home-skeleton";
import { HomeFirstWeek } from "./home-cards";
import { SetupGuideCard } from "./setup-guide";
import { HomeCompany } from "./home-company";
import { HomeNeeds } from "./home-needs";
import { HomeOpen } from "./home-open";
import { HomeAround } from "./home-around";
import { HomeTeam } from "./home-team";
import { HomeWeek } from "./home-week";
import { HomeWelcome } from "./home-welcome";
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

/** French writes weekdays in lower case; the day line starts the line, so it starts with a capital. */
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Friday 30 October · Carthage Digital Group" ("vendredi 30 octobre · …"): the day and the company (D-09, D-12). */
function DayLine({ now }: { now: Date }) {
  const locale = useLocale();
  const company = useTenantSummary().data?.name;
  return (
    <p className="type-body-secondary text-muted-foreground">
      {capitalized(dateFormatter(DAY, locale).format(now).replace(",", ""))}
      {company ? ` · ${company}` : ""}
    </p>
  );
}

/** The greeting's quick actions (D-110): Give praise, and one action for the role. */
function QuickActions({ manager, employeeId }: { manager: boolean; employeeId: string | null | undefined }) {
  const t = useTranslations("home.quick");
  const goal = useUpdateGoalHref(employeeId, !manager);
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline">
        <a href="/performance/feedback?tab=praise&compose=praise"><Clapping data-icon="inline-start" aria-hidden />{t("praise")}</a>
      </Button>
      {manager ? (
        <Button asChild variant="outline">
          <a href="/performance/one-on-ones"><OneOnOnes data-icon="inline-start" aria-hidden />{t("book")}</a>
        </Button>
      ) : employeeId ? (
        <Button asChild variant="outline">
          <a href={goal}><Target data-icon="inline-start" aria-hidden />{t("goal")}</a>
        </Button>
      ) : null}
    </div>
  );
}

/**
 * The Fusion home at the shell root (D-31, B-077, B-378), one page for every role: the viewer's day (D-110). A greeting
 * with quick actions; the administrator's company strip (D-115); a manager's team row; then Needs you (answered in its
 * rows, D-111, or a calm card on a quiet day, D-116) with This week (D-113), Your year (D-112) and Around the company
 * (D-114) beside it; a joiner's first week (D-117) leads the work column. Someone new to Fusion opens on the welcome
 * (B-516) in the greeting's place until they finish it or say Not now.
 * Someone without a team has Your year wide under Needs you. An administrator's Home opens on the company's setup
 * guide (D-09, D-117) until it's done or hidden, then on the company open (B-514) until that's closed; the sidebar's foot
 * carries the same setup on every other page.
 */
export function FusionHomeContent() {
  const t = useTranslations("home");
  const { user } = useAuth();
  const name = firstName(user?.fullName);
  const now = new Date();
  const modules = resolveFusionAttentionModules(user);
  const performance = modules.includes("performance");
  const work = useFusionWork(modules, { enabled: Boolean(user?.tenantId) });
  const upcoming = useFusionUpcoming(modules, { enabled: Boolean(user?.tenantId) });
  const team = canAccessCoreTeam(user) && Boolean(user?.employeeId);
  const setup = useCompanySetup();
  const employee = Boolean(user?.employeeId);
  const welcome = useMyWelcome(employee);
  const { guidance, pending: guidancePending, update } = useGuidance({ enabled: employee });
  const welcomeMark = guidance.tours[WELCOME_TOUR];
  const welcomeDone = welcomeMark?.state === "finished" || welcomeMark?.state === "closed" || guidance.toursOff;
  // The welcome waits for its record and its people; once it's done, Home never waits on them.
  const welcomeWaits = employee && !setup.show && !setup.finished && (guidancePending || (!welcomeDone && welcome.isLoading));
  const showWelcome = employee && !setup.show && !setup.finished && !guidancePending && !welcomeDone && Boolean(welcome.data);
  const firstWeek = employee && !showWelcome
    && Boolean(welcome.isLoading || welcome.error || inFirstWeek(welcome.data?.me.startedOn ?? null, welcomeMark?.at ?? null, now));
  const mark = (tour: string, state: "finished" | "closed") =>
    update((current) => ({ ...current, tours: { ...current.tours, [tour]: { state, at: new Date().toISOString() } } }));
  // An administrator's Home may open on the guide: while it's read, the frame is the guide's (B-337).
  if (setup.guide.pending || welcomeWaits) return <HomeSkeleton setup={canViewTenantAdministration(user)} />;
  // Every step done: the company open replaces the greeting until it's closed (B-514).
  if (setup.finished)
    return (
      <PageContainer className="max-w-[1150px] space-y-[22px]">
        <HomeOpen onClose={setup.hide} />
        {work.items.length ? <HomeNeeds work={work} upcoming={upcoming} /> : null}
      </PageContainer>
    );
  return (
    <PageContainer className="max-w-[1150px] space-y-[22px]">
      {showWelcome && welcome.data ? (
        <HomeWelcome welcome={welcome.data} employeeId={user?.employeeId} performance={performance} onEnd={(state) => mark(WELCOME_TOUR, state)} />
      ) : (
      <div className="flex flex-wrap items-end gap-5 pt-2.5">
        <div className="grid gap-1.5">
          <h1 className="type-display text-[2rem] text-foreground">
            {name
              ? t("greetingNamed", { greeting: t(`greeting.${greeting(now)}`), name })
              : t(`greeting.${greeting(now)}`)}
          </h1>
          <DayLine now={now} />
        </div>
        {performance && !setup.show ? <div className="ms-auto"><QuickActions manager={team} employeeId={user?.employeeId} /></div> : null}
      </div>
      )}
      {setup.show ? (
        <div className="grid gap-[22px]">
          <SetupGuideCard guide={setup.guide} toursFinished={setup.toursFinished} onHide={setup.hide} />
          {/* Under the setup guide, an empty Needs you says nothing: day one has no work yet. */}
          {work.items.length ? <HomeNeeds work={work} upcoming={upcoming} /> : null}
        </div>
      ) : (
        <>
          <HomeCompany enabled={performance} />
          {team ? <HomeTeam work={work.items} performance={performance} /> : null}
          <div className="grid items-start gap-[22px] lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="grid content-start gap-[22px]">
              {firstWeek ? (
                <HomeFirstWeek welcome={welcome} upcoming={upcoming} welcomedAt={welcomeMark?.at ?? null}
                  planRead={guidance.tours[PLAN_READ]?.state === "finished"} onPlanRead={() => mark(PLAN_READ, "finished")} />
              ) : null}
              <HomeNeeds work={work} upcoming={upcoming} />
              {performance && !team ? <YourYear employeeId={user?.employeeId} enabled wide /> : null}
            </div>
            <aside aria-label={t("sideColumn")} className="grid content-start gap-[22px]">
              <HomeWeek upcoming={upcoming} />
              {performance && team ? <YourYear employeeId={user?.employeeId} enabled /> : null}
              {user?.employeeId ? <HomeAround /> : null}
            </aside>
          </div>
        </>
      )}
    </PageContainer>
  );
}
