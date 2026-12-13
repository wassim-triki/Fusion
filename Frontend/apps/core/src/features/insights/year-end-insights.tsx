"use client";

import { Button, PersonAvatar } from "@repo/ds";
import { Bell, Check } from "@repo/ds/icons";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import {
  createPerformanceApi,
  createPlatformApiClient,
  type InsightsCompanyGoalDto,
  type InsightsDto,
  type InsightsEndDto,
  type InsightsGoalsEndDto,
  type InsightsMetric,
  type InsightsPeopleQuery,
} from "@repo/api";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Bar, FigureRow, PairedColumns, Sparkline, niceMax, shareRange } from "./charts";
import { ChartCard } from "./insights-frame";

export const ENDINGS = ["met", "partly", "notMet", "carried"] as const;
export const ENDING_COLOR: Record<(typeof ENDINGS)[number], string> = {
  met: "var(--success)",
  partly: "var(--chart-1)",
  notMet: "var(--destructive)",
  carried: "stripes",
};
export const ENDING_METRIC: Record<(typeof ENDINGS)[number], InsightsMetric> = { met: "met", partly: "partly", notMet: "not-met", carried: "carried" };

type Open = (title: string, query: InsightsPeopleQuery) => void;

// One colour per rating level, low to high, as calibration draws them.
const LEVEL_RAMP = ["var(--destructive)", "var(--warning)", "var(--muted-foreground)", "var(--success)", "var(--info)", "var(--chart-5)"];
const levelColor = (index: number, count: number) => LEVEL_RAMP[count <= 1 ? 0 : Math.round((index * (LEVEL_RAMP.length - 1)) / (count - 1))]!;

// A company goal keeps one identity colour on the page.
const GOAL_COLORS = ["var(--identity-1)", "var(--identity-6)", "var(--identity-3)", "var(--identity-4)", "var(--identity-2)", "var(--identity-5)"];

const DEPT_COLUMNS = "minmax(150px, 220px) minmax(0, 1fr) 56px";
const TENURE_COLUMNS = "minmax(120px, 170px) minmax(0, 1fr) 56px";

/** Where the administrator lands when a year ends: setting up the next one (D-89). */
export function NextStep({ data, carried }: { data: InsightsDto; carried: number }) {
  const t = useTranslations("insights.performance");
  const format = useFormat();
  const nextName = data.nextYear?.name ?? null;
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-surface bg-card p-5 ring-1 ring-inset ring-primary/40">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="type-caption font-semibold uppercase tracking-wide text-muted-foreground">{t("nextStep")}</span>
        <span className="type-panel-title">
          {nextName ? t.rich("setUpYear", { year: nextName, name: (chunks) => <span className="text-primary-ink">{chunks}</span> }) : t("setUp")}
        </span>
        <span className="type-label font-semibold">
          {carried ? t("unfinishedWait", { count: carried }) : t("endedOn", { year: data.name, date: format.date(data.endDate) })}
        </span>
      </div>
      <Button asChild>
        <a href="/performance/year/setup">{nextName ? t("launch", { year: nextName }) : t("setUp")}</a>
      </Button>
    </section>
  );
}

/** The company's goals at the year's end: each with where it ended, its months and whether it was met. */
export function EndedCompanyGoals({ goals, cycleId }: { goals: InsightsCompanyGoalDto[]; cycleId: string }) {
  const t = useTranslations("insights.performance");
  const format = useFormat();
  const figure = (goal: InsightsCompanyGoalDto, value: number) => {
    const text = format.number(value, { maximumFractionDigits: 1 });
    return !goal.unit ? text : goal.unit === "%" ? `${text}%` : `${text} ${goal.unit}`;
  };
  return (
    <section className="flex flex-col gap-4">
      <h2 className="type-section-title">{t("companyGoals")}</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {goals.map((goal, index) => {
          const color = GOAL_COLORS[index % GOAL_COLORS.length]!;
          const numeric = goal.actual !== null && goal.target !== null && goal.baseline !== null;
          const big = numeric ? figure(goal, goal.actual!) : goal.progress === null ? null : `${Math.round(goal.progress)}%`;
          const values = goal.points.map((p) => p.value);
          const range = shareRange(values);
          return (
            <section key={goal.id} className="flex flex-col gap-4 rounded-surface bg-card p-5">
              {goal.ownerName ? (
                <span className="flex items-center gap-2.5 type-label font-semibold">
                  <PersonAvatar name={goal.ownerName} size="sm" />
                  {goal.ownerName}
                </span>
              ) : null}
              <a
                href={`/performance/goals?cycle=${cycleId}&objective=${goal.id}`}
                className="line-clamp-3 min-h-[3.75rem] type-panel-title outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                {goal.title}
              </a>
              <span className="flex flex-wrap items-baseline gap-x-3">
                {big === null ? (
                  <span className="type-label font-semibold text-muted-foreground">{t("noUpdate")}</span>
                ) : (
                  <span className="type-page-title tabular-nums" style={{ color }}>
                    {big}
                  </span>
                )}
                {numeric ? (
                  <span className="type-label font-semibold">{t("goalOfFrom", { target: figure(goal, goal.target!), start: figure(goal, goal.baseline!) })}</span>
                ) : null}
              </span>
              {values.length >= 3 ? <Sparkline values={values} lo={range.lo} hi={range.hi} label={goal.title} color={color} /> : null}
              <span className="type-label font-semibold">
                {goal.grade >= 1
                  ? t("endings.met")
                  : goal.grade > 0
                    ? t("goalPartly", { share: Math.round(goal.grade * 100) })
                    : t("endings.notMet")}
              </span>
            </section>
          );
        })}
      </div>
    </section>
  );
}

/** A first year's ending: no last year to set beside, so each figure is the year's own (D-182). */
export function FirstYearEnded({ data, end, open, scoped }: { data: InsightsDto; end: InsightsEndDto; open: Open; scoped: boolean }) {
  const t = useTranslations("insights.performance");
  const strong = end.strongLabel ?? t("strongFallback");
  const nextName = data.nextYear?.name ?? t("nextYear");
  const rated = end.ratings.reduce((sum, r) => sum + r.count, 0);
  const ratingMax = niceMax(Math.max(...end.ratings.map((r) => r.count), 1));
  return (
    <>
      {!data.nextYearLaunched ? <NextStep data={data} carried={end.carriedCount} /> : null}
      {data.companyGoals.length ? <EndedCompanyGoals goals={data.companyGoals} cycleId={data.cycleId} /> : null}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ChartCard title={t("ratings")} aside={<span className="ms-auto type-label font-semibold">{t("ratedFirstYear", { count: rated })}</span>}>
          <PairedColumns
            label={t("ratings")}
            max={ratingMax}
            columns={end.ratings.map((r, i) => ({
              key: String(r.value),
              label: r.label,
              current: r.count,
              color: levelColor(i, end.ratings.length),
              tip: t("ratingTip", { count: r.count, label: r.label }),
              onOpen: r.count ? () => open(r.label, { metric: "level", level: r.value }) : undefined,
            }))}
          />
          {end.calibration.changed ? (
            <p className="m-0 type-label font-semibold">
              {t("calibrationChanged", { count: end.calibration.changed, down: end.calibration.down, up: end.calibration.up })}
            </p>
          ) : null}
        </ChartCard>
        <div className="flex flex-col gap-4">
          <ChartCard title={t("goalsEnded")} aside={<span className="ms-auto type-label font-semibold">{t("goals", { count: goalTotal(end.goals) })}</span>}>
            <GoalsEndedBar goals={end.goals} nextName={nextName} open={open} />
          </ChartCard>
          <Acknowledged data={data} end={end} scoped={scoped} />
        </div>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ChartCard title={t("metByDepartment")}>
          {end.metByDepartment.length ? (
            <div className="flex flex-col gap-1">
              {end.metByDepartment.map((row) => (
                <FigureRow
                  key={row.unitId ?? "none"}
                  columns={DEPT_COLUMNS}
                  name={row.name}
                  chart={<Bar share={row.share} />}
                  figure={`${row.share}%`}
                  onOpen={() => open(row.name, { metric: "met", departmentId: row.unitId })}
                />
              ))}
            </div>
          ) : (
            <p className="type-body text-muted-foreground">{t("noGoals")}</p>
          )}
        </ChartCard>
        <ChartCard title={t("strongByTenure", { level: strong })}>
          {end.byTenure.length ? (
            <div className="flex flex-col gap-1">
              {end.byTenure.map((bucket) => (
                <FigureRow
                  key={bucket.key}
                  columns={TENURE_COLUMNS}
                  name={t(`tenure.${bucket.key}`)}
                  chart={<Bar share={bucket.share ?? 0} color="var(--success)" />}
                  figure={bucket.share === null ? "–" : `${bucket.share}%`}
                  onOpen={bucket.rated ? () => open(`${strong} · ${t(`tenure.${bucket.key}`)}`, { metric: "strong", bucket: bucket.key }) : undefined}
                />
              ))}
            </div>
          ) : (
            <p className="type-body text-muted-foreground">{t("noTenure")}</p>
          )}
        </ChartCard>
      </div>
    </>
  );
}

const goalTotal = (g: InsightsGoalsEndDto) => g.met + g.partly + g.notMet + g.carried;

function GoalsEndedBar({ goals, nextName, open }: { goals: InsightsGoalsEndDto; nextName: string; open: Open }) {
  const t = useTranslations("insights.performance");
  const sum = goalTotal(goals);
  const legend = (key: (typeof ENDINGS)[number], text: string) => (
    <button
      key={key}
      type="button"
      disabled={!goals[key]}
      onClick={() => open(t(`endings.${key}`), { metric: ENDING_METRIC[key] })}
      className="flex items-center gap-2 rounded-inset type-label font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring enabled:hover:underline"
    >
      <span
        aria-hidden
        className={cn("size-2.5 rounded-full", ENDING_COLOR[key] === "stripes" && "bar-stripes")}
        style={ENDING_COLOR[key] === "stripes" ? {} : { background: ENDING_COLOR[key] }}
      />
      {text}
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      <span
        role="img"
        aria-label={t("goals", { count: sum })}
        className={cn("flex h-4 w-full gap-0.5 overflow-hidden rounded-full", sum === 0 && "bar-stripes")}
      >
        {ENDINGS.map((key) =>
          goals[key] ? (
            <span
              key={key}
              className={cn(ENDING_COLOR[key] === "stripes" && "bar-stripes")}
              style={{ flex: goals[key], ...(ENDING_COLOR[key] === "stripes" ? {} : { background: ENDING_COLOR[key] }) }}
            />
          ) : null
        )}
      </span>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {legend("met", t("legend.met", { count: goals.met }))}
        {legend("partly", t("legend.partly", { count: goals.partly }))}
        {legend("notMet", t("legend.notMet", { count: goals.notMet }))}
      </div>
      {goals.carried ? <div className="flex">{legend("carried", t("goalsCarried", { count: goals.carried, year: nextName }))}</div> : null}
    </div>
  );
}

/** Who has acknowledged their result; once reminders have started, a nudge to those who haven't. */
function Acknowledged({ data, end, scoped }: { data: InsightsDto; end: InsightsEndDto; scoped: boolean }) {
  const t = useTranslations("insights.performance");
  const format = useFormat();
  const api = useMemo(() => createPerformanceApi(createPlatformApiClient()), []);
  const [state, setState] = useState<"idle" | "busy" | "sent" | "failed">("idle");
  const { released, acknowledged, nextReminderOn, remindersStarted } = end.acknowledgements;
  const missing = released - acknowledged;
  const nudge = async () => {
    setState("busy");
    try {
      await api.nudge(data.cycleId, { standings: ["released"] });
      setState("sent");
    } catch {
      setState("failed");
    }
  };
  const day = nextReminderOn ? format.parts(nextReminderOn, { weekday: "short", day: "numeric", month: "short" }) : "";
  return (
    <ChartCard
      title={t("acknowledged")}
      aside={
        <span className="ms-auto flex items-baseline gap-1.5">
          <span className="type-page-title tabular-nums">{acknowledged}</span>
          <span className="type-label font-semibold">{t("ofTotal", { total: released })}</span>
        </span>
      }
    >
      <Bar share={released ? (acknowledged / released) * 100 : 0} color="var(--success)" />
      <div className="flex flex-wrap items-center gap-3">
        <span className="type-label font-semibold">
          {missing === 0
            ? t("everyoneAcknowledged")
            : remindersStarted
              ? t("notYetNext", { count: missing, date: day })
              : t("remindersGoOut", { date: day })}
        </span>
        {missing > 0 && remindersStarted && !scoped ? (
          <span className="ms-auto flex items-center gap-3">
            {state === "failed" ? <span role="alert" className="type-caption text-destructive">{t("nudgeFailed")}</span> : null}
            {state === "sent" ? (
              <span className="flex items-center gap-1 type-label font-semibold text-success">
                <Check aria-hidden className="size-4" />
                {t("nudges.nudged")}
              </span>
            ) : (
              <Button size="sm" variant="outline" disabled={state === "busy"} onClick={() => void nudge()}>
                <Bell aria-hidden />
                {t("nudgeThem", { count: missing })}
              </Button>
            )}
          </span>
        ) : null}
      </div>
    </ChartCard>
  );
}
