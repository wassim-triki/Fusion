"use client";

import { Button, cn } from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { Bell, Check } from "@repo/ds/icons";
import { useFormat } from "@repo/ds/lib/use-format";
import {
  createPerformanceApi,
  createPlatformApiClient,
  type InsightsCompanyGoalDto,
  type InsightsDto,
  type InsightsEndDto,
  type InsightsPeopleQuery,
  type InsightsPointDto,
  type InsightsRatedDto,
  type InsightsTenureKey,
} from "@repo/api";
import { useTranslations } from "next-intl";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Figure, InsightCard, InsightFace, useTip } from "./insights-frame";

type Open = (title: string, query: InsightsPeopleQuery) => void;

const TENURE: InsightsTenureKey[] = ["under-1", "1-2", "2-4", "4-6", "over-6"];
/** A level's dot: one hue, lighter to deeper, so the levels read as an order and none as an alarm. */
const RAMP = [30, 44, 58, 72, 86, 100];
const levelColor = (index: number, count: number) =>
  `color-mix(in oklab, var(--primary) ${RAMP[count <= 1 ? 0 : Math.round((index * (RAMP.length - 1)) / (count - 1))]}%, var(--card))`;
/** Findings leave out groups smaller than this, so no one stands out alone. */
const MIN_GROUP = 6;

const dayNumber = (date: string) =>
  Date.parse(`${date.slice(0, 10)}T12:00:00Z`) / 86400000;

/** Where the year's clock stands on a day: the share of the year gone, 0 to 100. */
export function clockOn(
  data: Pick<InsightsDto, "startDate" | "endDate">,
  date: string
) {
  const span = dayNumber(data.endDate) - dayNumber(data.startDate);
  return span <= 0
    ? 100
    : Math.min(
        100,
        Math.max(
          0,
          ((dayNumber(date) - dayNumber(data.startDate)) / span) * 100
        )
      );
}

/**
 * What the figures say, in words (B-773): the manager whose team was rated furthest from the company, the time-here
 * group rated at the strong level least, and who hasn't read their result. Groups under six people are left out.
 */
export function endFindings(end: InsightsEndDto) {
  const rated = end.rated;
  const company = rated.length
    ? rated.reduce((s, r) => s + r.level, 0) / rated.length
    : 0;
  const teams = new Map<string, InsightsRatedDto[]>();
  for (const r of rated)
    if (r.managerId)
      teams.set(r.managerId, [...(teams.get(r.managerId) ?? []), r]);
  const team = [...teams.entries()]
    .filter(([, members]) => members.length >= MIN_GROUP)
    .map(([managerId, members]) => ({
      managerId,
      name: members[0]!.managerName ?? "",
      members,
      average: members.reduce((s, r) => s + r.level, 0) / members.length,
    }))
    .sort(
      (a, b) => Math.abs(b.average - company) - Math.abs(a.average - company)
    )[0];
  const tenure = end.byTenure
    .filter((b) => b.rated >= MIN_GROUP && b.share !== null)
    .sort((a, b) => a.share! - b.share!)[0];
  return {
    company,
    team: team && Math.abs(team.average - company) >= 0.5 ? team : null,
    tenure:
      tenure && end.byTenure.filter((b) => b.rated >= MIN_GROUP).length > 1
        ? tenure
        : null,
  };
}

export function PerformanceYear({
  data,
  open,
  openGoal,
  refetch,
  scoped,
}: {
  data: InsightsDto;
  open: Open;
  openGoal: (goalId: string) => void;
  refetch: () => void;
  scoped: boolean;
}) {
  const t = useTranslations("insights.performance.story");
  const format = useFormat();
  const trend = (key: string) => data.trends.find((x) => x.key === key) ?? null;
  const progress = trend("progress");
  const onTrack = trend("on-track");
  const atRisk = trend("at-risk");
  const notUpdated = trend("not-updated");
  const end = data.end;
  const clock = clockOn(data, data.asOf);
  const day = (date: string) =>
    format.parts(`${date.slice(0, 10)}T12:00:00Z`, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const totalDays =
    Math.round(dayNumber(data.endDate) - dayNumber(data.startDate)) + 1;
  const dayIn =
    Math.round(dayNumber(data.asOf) - dayNumber(data.startDate)) + 1;

  if (!progress) return <p className="type-body">{t("notStarted")}</p>;

  const released = end?.acknowledgements.released ?? 0;
  const part =
    clock < 20
      ? "early"
      : clock < 40
        ? "quarter"
        : clock < 62
          ? "half"
          : clock < 85
            ? "late"
            : "end";
  const goalsTotal = data.progressBins.reduce((s, n) => s + n, 0);
  const pins = [
    {
      date: data.startDate,
      label: t("pinStart", { date: day(data.startDate) }),
    },
    ...(end?.reviews
      ? [
          {
            date: end.reviews.openedOn,
            label: t("pinReviews", { date: day(end.reviews.openedOn) }),
          },
        ]
      : []),
    ...(end?.reviews?.resultsOn &&
    end.reviews.resultsOn !== end.reviews.openedOn
      ? [
          {
            date: end.reviews.resultsOn,
            label: t("pinResults", { date: day(end.reviews.resultsOn) }),
          },
        ]
      : []),
    { date: data.endDate, label: t("pinEnd", { date: day(data.endDate) }) },
  ];
  // Results can go out before the year's last day: until then a goal is on pace or not, never missed.
  const over = data.asOf.slice(0, 10) > data.endDate.slice(0, 10);
  const companyMet = data.companyGoals.filter((g) => g.grade >= 1).length;
  const ahead = data.companyGoals.filter(
    (g) => g.progress !== null && g.progress >= g.pace
  ).length;
  const changed = end?.rated.filter((r) => r.calibratedFrom !== null) ?? [];

  return (
    <>
      <section className="space-y-6 pt-4">
        <div className="space-y-3">
          <p className="type-eyebrow text-primary-ink">
            {end
              ? end.reviews?.resultsOn
                ? t("resultsOut", {
                    date: format.parts(`${end.reviews.resultsOn}T12:00:00Z`, {
                      day: "numeric",
                      month: "long",
                      timeZone: "UTC",
                    }),
                  })
                : t("yearEnded")
              : t("dayOf", { day: dayIn, total: totalDays })}
          </p>
          <h2 className="max-w-4xl type-moment">
            {end
              ? t.rich("headlineEnded", {
                  count: released,
                  progress: progress.now,
                  em: (c) => (
                    <em className="not-italic text-primary-ink">{c}</em>
                  ),
                })
              : t.rich("headlineDuring", {
                  share: onTrack?.now ?? 0,
                  part,
                  em: (c) => (
                    <em className="not-italic text-primary-ink">{c}</em>
                  ),
                })}
          </h2>
        </div>
        <YearLine
          data={data}
          points={progress.this}
          last={progress.last}
          pins={pins}
        />
        <div className="grid grid-cols-2 gap-y-5 border-t border-border pt-5 lg:grid-cols-4">
          {end ? (
            <>
              <Figure
                value={goalsTotal}
                what={t("figGoalsMet", { met: end.goals.met })}
                onOpen={() => open(t("metTitle"), { metric: "met" })}
              />
              {data.companyGoals.length ? (
                <Figure
                  value={over ? companyMet : ahead}
                  what={t(over ? "figCompanyMet" : "figCompanyOnPace", {
                    count: data.companyGoals.length,
                  })}
                />
              ) : null}
              <Figure
                value={end.calibration.changed}
                what={t("figCalibration", { count: end.calibration.changed })}
                people={changed.map((r) => ({
                  key: r.employeeId,
                  employeeId: r.employeeId,
                  name: r.name,
                }))}
              />
              <Figure
                value={end.acknowledgements.acknowledged}
                what={t("figRead", { count: released })}
                onOpen={() =>
                  open(t("figRead", { count: released }), { metric: "people" })
                }
              />
            </>
          ) : (
            <>
              <Figure
                value={goalsTotal}
                what={t("figOnTrack", {
                  count: Math.round(((onTrack?.now ?? 0) * goalsTotal) / 100),
                })}
                onOpen={() => open(t("onTrackTitle"), { metric: "on-track" })}
              />
              <Figure
                value={atRisk?.now ?? 0}
                what={t("figAtRisk", { offTrack: atRisk?.offTrack ?? 0 })}
                onOpen={() => open(t("atRiskTitle"), { metric: "at-risk" })}
              />
              <Figure
                value={notUpdated?.now ?? 0}
                what={t("figNotUpdated")}
                onOpen={() =>
                  open(t("notUpdatedTitle"), { metric: "not-updated" })
                }
              />
              {data.companyGoals.length ? (
                <Figure
                  value={data.companyGoals.length}
                  what={t("figCompanyAhead", {
                    count: data.companyGoals.length,
                    ahead,
                  })}
                />
              ) : null}
            </>
          )}
        </div>
      </section>

      {data.companyGoals.length ? (
        <CompanyGoals data={data} openGoal={openGoal} />
      ) : null}
      {end && end.rated.length ? <Ratings end={end} open={open} /> : null}
      <GoalsGot data={data} clock={clock} open={open} />
      <WorthALook
        data={data}
        open={open}
        openGoal={openGoal}
        refetch={refetch}
        scoped={scoped}
      />
      {end && !scoped ? <NextYear data={data} /> : null}
    </>
  );
}

/** The year as one line: goals' average progress against the year's clock, last year dashed, its moments pinned. */
function YearLine({
  data,
  points,
  last,
  pins,
}: {
  data: InsightsDto;
  points: InsightsPointDto[];
  last: InsightsPointDto[] | null;
  pins: { date: string; label: string }[];
}) {
  const t = useTranslations("insights.performance.story");
  const format = useFormat();
  const { box, bind, layer } = useTip();
  const W = 1000,
    H = 300,
    top = 30,
    bot = 220,
    left = 40,
    right = 40;
  const span = dayNumber(data.endDate) - dayNumber(data.startDate);
  const x = (date: string) =>
    left +
    ((dayNumber(date) - dayNumber(data.startDate)) / span) * (W - left - right);
  const y = (v: number) => bot - (Math.min(v, 100) / 100) * (bot - top);
  const line = [{ date: data.startDate, value: 0 }, ...points];
  const d = line
    .map(
      (p, i) =>
        `${i ? "L" : "M"}${x(p.date).toFixed(1)} ${y(p.value).toFixed(1)}`
    )
    .join(" ");
  const lastLine = last?.length
    ? [{ date: data.startDate, value: 0 }, ...last]
    : null;
  const endPoint = line.at(-1)!;
  const months: string[] = [];
  for (
    let m = new Date(`${data.startDate.slice(0, 7)}-15T12:00:00Z`);
    m.toISOString().slice(0, 10) <= data.endDate;
    m.setUTCMonth(m.getUTCMonth() + 1)
  )
    if (m.toISOString().slice(0, 10) >= data.startDate)
      months.push(m.toISOString().slice(0, 10));
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <div ref={box} className="relative max-sm:h-60 max-sm:aspect-auto!" style={{ aspectRatio: `${W} / ${H}` }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
        role="img"
        aria-label={t("lineLabel", { progress: endPoint.value })}
      >
        <defs>
          <linearGradient id="year-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--primary)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[25, 50, 75].map((v) => (
          <line
            key={v}
            x1={left}
            x2={W - right}
            y1={y(v)}
            y2={y(v)}
            stroke="var(--border)"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <line
          x1={x(data.startDate)}
          y1={y(0)}
          x2={x(data.endDate)}
          y2={y(100)}
          stroke="var(--foreground)"
          strokeOpacity={0.35}
          strokeWidth={1.5}
          strokeDasharray="2 6"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {lastLine ? (
          <path
            d={lastLine
              .map((p, i) => `${i ? "L" : "M"}${x(p.date)} ${y(p.value)}`)
              .join(" ")}
            fill="none"
            stroke="var(--muted-foreground)"
            strokeWidth={2}
            strokeDasharray="6 6"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
        <path
          d={`${d} L${x(endPoint.date)} ${bot} L${x(data.startDate)} ${bot} Z`}
          fill="url(#year-fill)"
        />
        <path
          d={d}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {pins.map((p) => (
          <line
            key={p.date}
            x1={x(p.date)}
            x2={x(p.date)}
            y1={bot + 34}
            y2={bot + 42}
            stroke="var(--foreground)"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {line.slice(1).map((p, i) => (
          <rect
            key={p.date}
            x={x(line[i]!.date)}
            y={top - 20}
            width={Math.max(1, x(p.date) - x(line[i]!.date))}
            height={bot - top + 20}
            fill="transparent"
            {...bind(
              format.parts(`${p.date}T12:00:00Z`, {
                day: "numeric",
                month: "long",
                timeZone: "UTC",
              }),
              t("lineTip", {
                value: p.value,
                clock: Math.round(clockOn(data, p.date)),
              })
            )}
          />
        ))}
      </svg>
      {[25, 50, 75].map((v) => (
        <span
          key={v}
          className="absolute -translate-y-1/2 type-meta font-medium tabular-nums"
          style={{ insetInlineStart: 0, top: pct(y(v), H) }}
        >
          {v}%
        </span>
      ))}
      <span
        className="pointer-events-none absolute whitespace-nowrap type-label font-semibold opacity-80 max-sm:hidden"
        style={{
          left: pct(x(data.startDate) + (W - left - right) * 0.27, W),
          top: pct(y(27) - 26, H),
          transform: `rotate(${-Math.atan2((bot - top) * 0.9, (W - left - right) * 1.6) * (180 / Math.PI)}deg)`,
          transformOrigin: "left bottom",
        }}
      >
        {t("clock")}
      </span>
      {months.map((m, i) => (
        <span
          key={m}
          className={cn("absolute -translate-x-1/2 type-meta font-medium", i % 3 !== 0 && "max-sm:hidden")}
          style={{
            left: pct(x(m), W),
            top: pct(bot + 10, H),
            opacity: m > data.asOf ? 0.5 : 1,
          }}
        >
          {format.parts(`${m}T12:00:00Z`, { month: "short", timeZone: "UTC" })}
        </span>
      ))}
      {pins.map((p, i) => (
        <span
          key={p.date}
          className="absolute whitespace-nowrap type-meta-strong"
          style={{
            left: pct(x(p.date), W),
            top: pct(
              bot + 48 + (i === 0 ? 0 : (pins.length - 1 - i) % 2) * 20,
              H
            ),
            transform:
              i === 0
                ? "none"
                : x(p.date) > W * 0.85
                  ? "translateX(-100%)"
                  : "translateX(-50%)",
            opacity: p.date > data.asOf ? 0.5 : 1,
          }}
        >
          {p.label}
        </span>
      ))}
      {lastLine ? (
        <span
          className="absolute type-meta-strong text-muted-foreground"
          style={{
            left: `calc(${pct(x(lastLine.at(-1)!.date), W)} + 8px)`,
            top: pct(y(lastLine.at(-1)!.value) - 8, H),
          }}
        >
          {data.lastYear?.name}
        </span>
      ) : null}
      <span
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{
          left: pct(x(endPoint.date), W),
          top: pct(y(endPoint.value), H),
        }}
      >
        <span className="absolute -inset-2.5 animate-ping rounded-full bg-primary/25" />
        <span className="relative block size-3 rounded-full bg-primary" />
      </span>
      <span
        className="absolute -translate-x-full whitespace-nowrap type-label font-semibold"
        style={{
          left: `calc(${pct(x(endPoint.date), W)} - 14px)`,
          top: pct(y(endPoint.value) - 34, H),
        }}
      >
        {t("today", { value: endPoint.value })}
      </span>
      {layer}
    </div>
  );
}

/** The company's goals as rows: owner, goal and its teams, its line through the year, where it stands. */
function CompanyGoals({
  data,
  openGoal,
}: {
  data: InsightsDto;
  openGoal: (goalId: string) => void;
}) {
  const t = useTranslations("insights.performance.story");
  const format = useFormat();
  return (
    <InsightCard title={t("companyGoals")}>
      <div className="flex flex-col divide-y divide-border">
        {data.companyGoals.map((goal) => {
          const progress =
            goal.progress === null ? null : Math.round(goal.progress);
          const risky = goal.teams.filter(
            (team) => team.status === "AtRisk" || team.status === "OffTrack"
          );
          const numeric =
            goal.actual !== null &&
            goal.baseline !== null &&
            goal.unit !== null;
          const state =
            progress === null
              ? { text: t("noUpdate"), tone: "" }
              : goal.grade >= 1
                ? { text: t("met"), tone: "bg-success-subtle text-success" }
                : data.asOf >= data.endDate
                  ? {
                      text: numeric ? t("ofTheWay", { progress }) : t("notMet"),
                      tone: "bg-inlay",
                    }
                  : progress >= goal.pace
                    ? {
                        text: t("aheadOfClock"),
                        tone: "bg-success-subtle text-success",
                      }
                    : {
                        text: t("behindClock"),
                        tone: "bg-warning-subtle text-warning",
                      };
          return (
            <div
              key={goal.id}
              className="grid items-center gap-6 py-4 first:pt-0 last:pb-0 lg:grid-cols-[minmax(150px,190px)_minmax(0,1fr)_minmax(160px,250px)_minmax(120px,150px)]"
            >
              <span className="flex min-w-0 items-center gap-2.5 type-label font-semibold">
                {goal.ownerName ? (
                  <InsightFace
                    name={goal.ownerName}
                    employeeId={goal.ownerId}
                    size="sm"
                  />
                ) : null}
                <span className="truncate">{goal.ownerName}</span>
              </span>
              <div className="min-w-0 space-y-2">
                <button
                  type="button"
                  onClick={() => openGoal(goal.id)}
                  className="rounded-detail text-start type-panel-title outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {goal.title}
                </button>
                {goal.teams.length ? (
                  <span className="flex items-center gap-2.5 type-label font-medium">
                    <span className="flex -space-x-1.5">
                      {goal.teams.slice(0, 4).map((team) => (
                        <InsightFace
                          employeeId={team.ownerId}
                          key={`${team.ownerId}-${team.name}`}
                          name={team.ownerName ?? team.name}
                          size="xs"
                          className="ring-2 ring-card"
                        />
                      ))}
                    </span>
                    {risky.length
                      ? t("teamsAtRisk", {
                          count: goal.teams.length,
                          names: risky
                            .slice(0, 2)
                            .map((r) => r.name)
                            .join(", "),
                          risky: risky.length,
                        })
                      : t("teams", { count: goal.teams.length })}
                  </span>
                ) : null}
              </div>
              <GoalLine
                points={goal.points}
                start={data.startDate}
                end={data.endDate}
              />
              <div className="flex flex-col items-start gap-1">
                <span className="type-moment-figure">
                  {progress === null
                    ? "–"
                    : numeric
                      ? format.number(goal.actual!, {
                          maximumFractionDigits: 1,
                        })
                      : `${progress}%`}
                </span>
                {numeric ? (
                  <span className="type-meta font-medium">
                    {t("fromBaseline", {
                      unit: goal.unit!,
                      baseline: format.number(goal.baseline!, {
                        maximumFractionDigits: 1,
                      }),
                    })}
                  </span>
                ) : null}
                <span
                  className={`mt-1 rounded-full px-2.5 py-0.5 type-meta-strong ${state.tone}`}
                >
                  {state.text}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </InsightCard>
  );
}

/** A company goal's line on the year's own scale, from nothing on the first day, so every row reads against the same months. */
function GoalLine({
  points: given,
  start,
  end,
}: {
  points: InsightsPointDto[];
  start: string;
  end: string;
}) {
  const W = 250,
    H = 56;
  if (!given.length) return <span aria-hidden className="block h-14" />;
  const points =
    given[0]!.date > start ? [{ date: start, value: 0 }, ...given] : given;
  const first = dayNumber(start),
    lastDay = dayNumber(end);
  const x = (date: string) =>
    4 + ((dayNumber(date) - first) / Math.max(lastDay - first, 1)) * (W - 8);
  const y = (v: number) => H - 6 - (Math.min(v, 100) / 100) * (H - 12);
  const d = points
    .map((p, i) => `${i ? "L" : "M"}${x(p.date)} ${y(p.value)}`)
    .join(" ");
  const endPoint = points.at(-1)!;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} aria-hidden>
      <line
        x1={x(start)}
        y1={y(0)}
        x2={x(end)}
        y2={y(100)}
        stroke="var(--foreground)"
        strokeOpacity={0.3}
        strokeDasharray="2 5"
        strokeLinecap="round"
      />
      <path
        d={d}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx={x(endPoint.date)}
        cy={y(endPoint.value)}
        r={4.5}
        fill="var(--primary)"
      />
    </svg>
  );
}

type Split = "all" | "department" | "tenure";

/** Every rated person as a dot on the level ramp; split by department or time here, the dots move to their group. */
function Ratings({ end, open }: { end: InsightsEndDto; open: Open }) {
  const t = useTranslations("insights.performance.story");
  const tTenure = useTranslations("insights.performance.tenure");
  const { box, bind, layer } = useTip();
  const [split, setSplit] = useState<Split>("all");
  const [width, setWidth] = useState(0);
  const field = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    setWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);
  const levels = end.ratings.slice().sort((a, b) => a.value - b.value);
  const index = (value: number) => levels.findIndex((l) => l.value === value);
  // The calibrated go last, so they sit on top of their column.
  const people = useMemo(
    () =>
      end.rated
        .slice()
        .sort(
          (a, b) =>
            Number(a.calibratedFrom !== null) -
            Number(b.calibratedFrom !== null)
        ),
    [end.rated]
  );
  const strongFrom = end.strongLabel
    ? (levels.find((l) => l.label === end.strongLabel)?.value ?? null)
    : null;
  const hasLast = levels.some((l) => l.lastCount !== null);

  const layout = useMemo(() => {
    const pos = new Map<string, { x: number; y: number; s: number }>();
    const marks: ReactNode[] = [];
    if (!width) return { pos, marks, height: 300 };
    const n = levels.length;
    if (split === "all") {
      const colW = width / n,
        d = 11,
        g = 4,
        per = Math.max(4, Math.min(9, Math.floor((colW - 34) / (d + g))));
      const counts = levels.map(
        (l) => people.filter((p) => p.level === l.value).length
      );
      const rowsOf = (c: number) => Math.ceil(c / per);
      const maxRows = Math.max(
        ...counts.map(rowsOf),
        ...levels.map((l) => rowsOf(l.lastCount ?? 0)),
        1
      );
      const base = 64 + maxRows * (d + g);
      const seen = levels.map(() => 0);
      for (const p of people) {
        const i = index(p.level);
        if (i < 0) continue;
        const k = seen[i]!++;
        pos.set(p.employeeId, {
          x: colW * i + (colW - per * (d + g) + g) / 2 + (k % per) * (d + g),
          y: base - (Math.floor(k / per) + 1) * (d + g),
          s: d,
        });
      }
      levels.forEach((l, i) => {
        const cx = colW * i + colW / 2;
        const rows = Math.max(rowsOf(counts[i]!), rowsOf(l.lastCount ?? 0));
        const delta = l.lastCount === null ? null : counts[i]! - l.lastCount;
        marks.push(
          <span
            key={`c${l.value}`}
            className="absolute -translate-x-1/2 text-center"
            style={{
              left: cx,
              top: base - rows * (d + g) - (hasLast ? 50 : 36),
            }}
          >
            <span className="block text-xl font-medium tabular-nums">
              {counts[i]}
            </span>
            {delta !== null ? (
              <span
                className={`block type-meta-strong ${delta > 0 ? "text-success" : ""}`}
              >
                {delta > 0 ? `+${delta}` : delta < 0 ? `−${-delta}` : t("same")}
              </span>
            ) : null}
          </span>,
          <button
            key={`l${l.value}`}
            type="button"
            onClick={() => open(l.label, { metric: "level", level: l.value })}
            className="absolute -translate-x-1/2 text-center type-label font-semibold hover:underline"
            style={{ left: cx, top: base + 12, width: colW - 12 }}
          >
            {l.label}
          </button>
        );
        if (l.lastCount) {
          const lr = rowsOf(l.lastCount),
            gw = per * (d + g) + 6;
          marks.push(
            <span
              key={`g${l.value}`}
              className="absolute rounded-detail border-[1.5px] border-dashed border-muted-foreground/60"
              style={{
                left: cx - gw / 2,
                top: base - lr * (d + g) - 3,
                width: gw,
                height: lr * (d + g) + 3,
              }}
            />
          );
        }
      });
      const called = people.filter((p) => p.calibratedFrom !== null);
      if (called.length === 1) {
        const p = called[0]!,
          at = pos.get(p.employeeId)!;
        marks.push(
          <span
            key="call"
            className="absolute whitespace-nowrap type-label font-semibold"
            style={{ right: width - at.x + 24, top: at.y - 4 }}
          >
            {t(p.calibratedFrom! < p.level ? "raised" : "lowered", {
              name: p.name,
            })}
          </span>
        );
      }
      return { pos, marks, height: base + 64 };
    }
    const groups =
      split === "department"
        ? [...new Set(people.map((p) => p.department))]
            .sort((a, b) => a.localeCompare(b))
            .map((name) => ({ key: name, label: name }))
        : TENURE.filter((k) => people.some((p) => p.bucket === k)).map((k) => ({
            key: k,
            label: tTenure(k),
          }));
    const groupOf = (p: InsightsRatedDto) =>
      split === "department" ? p.department : (p.bucket ?? "");
    // On a phone the names and shares give way to the dots, and the level names stay with the undivided view.
    const narrow = width < 480;
    const labelW = narrow ? 104 : 190,
      shareW = narrow ? 48 : 90,
      binW = (width - labelW - shareW) / n,
      d = 7,
      g = 3,
      per = Math.max(3, Math.floor((binW - 14) / (d + g)));
    let y = 44;
    if (!narrow) levels.forEach((l, i) =>
      marks.push(
        <span
          key={`h${l.value}`}
          className="absolute -translate-x-1/2 text-center type-meta-strong"
          style={{
            left: labelW + binW * i + binW / 2,
            top: 0,
            width: binW - 6,
          }}
        >
          {l.label}
        </span>
      )
    );
    if (strongFrom !== null)
      marks.push(
        <span
          key="hs"
          className="absolute end-0 top-0 w-[90px] text-end max-sm:w-auto type-meta-strong"
        >
          {t("strongOrAbove", { level: end.strongLabel! })}
        </span>
      );
    for (const group of groups) {
      const members = people.filter((p) => groupOf(p) === group.key);
      const counts = levels.map(
        (l) => members.filter((p) => p.level === l.value).length
      );
      const rows = Math.max(1, ...counts.map((c) => Math.ceil(c / per)));
      const height = Math.max(40, rows * (d + g)) + 22;
      marks.push(
        <span
          key={`r${group.key}`}
          className="absolute inset-x-0 border-t border-border"
          style={{ top: y - 11 }}
        />
      );
      marks.push(
        <span
          key={`n${group.key}`}
          className="absolute start-0"
          style={{ top: y - 2, width: labelW - 10 }}
        >
          <span className="block truncate type-label font-semibold">
            {group.label}
          </span>
          <span className="block type-meta">
            {t("peopleCount", { count: members.length })}
          </span>
        </span>
      );
      if (strongFrom !== null) {
        const share = Math.round(
          (members.filter((p) => p.level >= strongFrom).length /
            Math.max(members.length, 1)) *
            100
        );
        marks.push(
          <span
            key={`s${group.key}`}
            className="absolute end-0 text-xl font-medium tabular-nums"
            style={{ top: y }}
          >
            {share}%
          </span>
        );
      }
      const seen = new Map<number, number>();
      for (const p of members) {
        const i = index(p.level);
        if (i < 0) continue;
        const k = seen.get(i) ?? 0;
        seen.set(i, k + 1);
        pos.set(p.employeeId, {
          x:
            labelW +
            binW * i +
            (binW - per * (d + g) + g) / 2 +
            (k % per) * (d + g),
          y: y + Math.floor(k / per) * (d + g),
          s: d,
        });
      }
      y += height;
    }
    return { pos, marks, height: y };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- index reads levels, listed
  }, [
    width,
    split,
    people,
    levels,
    hasLast,
    strongFrom,
    end.strongLabel,
    t,
    tTenure,
    open,
  ]);

  return (
    <InsightCard
      title={t("ratingsTitle")}
      aside={
        <span className="flex items-center gap-3">
          <span>{t("rated", { count: people.length })}</span>
          <Segmented<Split>
            value={split}
            onChange={setSplit}
            label={t("splitLabel")}
            size="sm"
            options={(["all", "department", "tenure"] as const).map((s) => ({
              value: s,
              label: t(`split.${s}`),
            }))}
          />
        </span>
      }
    >
      <div ref={box} className="relative">
        <div
          ref={field}
          className="relative transition-[height] duration-500"
          style={{ height: layout.height }}
        >
          {people.map((p) => {
            const at = layout.pos.get(p.employeeId);
            const i = index(p.level);
            return (
              <span
                key={p.employeeId}
                {...bind(p.name, levels[i]?.label)}
                className="absolute start-0 top-0 rounded-full transition-[transform,width,height] duration-700 ease-out"
                style={{
                  width: at?.s ?? 0,
                  height: at?.s ?? 0,
                  transform: at ? `translate(${at.x}px, ${at.y}px)` : undefined,
                  background: levelColor(i, levels.length),
                  boxShadow:
                    p.calibratedFrom !== null
                      ? "0 0 0 2px var(--card), 0 0 0 4px var(--foreground)"
                      : undefined,
                  zIndex: p.calibratedFrom !== null ? 2 : undefined,
                }}
              />
            );
          })}
          {layout.marks}
        </div>
        {layer}
      </div>
    </InsightCard>
  );
}

const BIN_LABELS = [
  "0–9",
  "10–19",
  "20–29",
  "30–39",
  "40–49",
  "50–59",
  "60–69",
  "70–79",
  "80–89",
  "90–99",
  "100",
];

/** How far the goals got: goals by progress, the year's clock across them, and each department's average. */
function GoalsGot({
  data,
  clock,
  open,
}: {
  data: InsightsDto;
  clock: number;
  open: Open;
}) {
  const t = useTranslations("insights.performance.story");
  const bins = data.progressBins;
  const total = bins.reduce((s, n) => s + n, 0);
  if (!total) return null;
  const most = Math.max(...bins, 1);
  const end = data.end;
  const last = data.progressByDepartment.some((d) => d.lastShare !== null);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <InsightCard
        title={t("goalsGotTitle")}
        aside={t("goalsCount", { count: total })}
      >
        <p className="-mt-1 flex items-baseline gap-3.5">
          <span className="type-moment-figure">{bins[10]}</span>
          <span className="type-body font-medium">
            {end
              ? t("endedSplit", {
                  partly: end.goals.partly,
                  notMet: end.goals.notMet,
                })
              : t("doneAlready")}
          </span>
        </p>
        <div className="relative flex h-60 items-end gap-1.5 pt-8">
          {bins.map((count, i) => (
            <button
              key={BIN_LABELS[i]}
              type="button"
              disabled
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
            >
              <span className="type-meta-strong tabular-nums">{count}</span>
              <span
                className="block w-full rounded-detail"
                style={{
                  height: `${(count / most) * 150}px`,
                  background:
                    i === 10
                      ? "var(--primary)"
                      : `color-mix(in oklab, var(--primary) ${28 + i * 5}%, transparent)`,
                }}
              />
              <span className={cn("whitespace-nowrap type-meta-strong", i % 5 !== 0 && "max-sm:invisible")}>
                {BIN_LABELS[i]}
                {i === 0 ? "%" : ""}
              </span>
            </button>
          ))}
          <span
            className="pointer-events-none absolute bottom-6 top-6 border-s-[1.5px] border-dashed border-foreground/60"
            style={{ left: `${(clock / 10 / 11) * 100}%` }}
          />
          <span
            className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap type-meta-strong"
            style={{ left: `${(clock / 10 / 11) * 100}%` }}
          >
            {t("clockAt", { clock: Math.round(clock) })}
          </span>
        </div>
      </InsightCard>
      <InsightCard title={t("byDepartment")} aside={t("averageReached")}>
        <div className="flex flex-col gap-1">
          {data.progressByDepartment.map((row) => {
            const diff =
              row.lastShare === null ? null : row.share - row.lastShare;
            return (
              <button
                key={row.unitId ?? "none"}
                type="button"
                onClick={() =>
                  open(row.name, { metric: "people", departmentId: row.unitId })
                }
                className="grid grid-cols-[minmax(120px,190px)_minmax(0,1fr)_64px] items-center gap-4 max-sm:grid-cols-[104px_minmax(0,1fr)_44px] max-sm:gap-3 rounded-control px-2 py-3 text-start outline-none hover:bg-inlay focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="truncate type-label font-semibold">
                  {row.name}
                </span>
                <span className="relative h-2.5 rounded-full bg-inlay">
                  <span
                    className="absolute inset-y-0 start-0 rounded-full bg-primary"
                    style={{ width: `${row.share}%` }}
                  />
                  {last && row.lastShare !== null ? (
                    <span
                      className="absolute -inset-y-1 w-0.5 rounded-full bg-muted-foreground"
                      style={{ insetInlineStart: `${row.lastShare}%` }}
                    />
                  ) : null}
                  <span
                    className="absolute -inset-y-1.5 w-0 border-s-[1.5px] border-dashed border-foreground/60"
                    style={{ insetInlineStart: `${clock}%` }}
                  />
                </span>
                <span className="text-end">
                  <span className="block type-label font-semibold tabular-nums">
                    {row.share}%
                  </span>
                  {diff !== null && diff !== 0 ? (
                    <span
                      className={`block type-meta-strong ${diff > 0 ? "text-success" : ""}`}
                    >
                      {diff > 0 ? `+${diff}` : `−${-diff}`}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </InsightCard>
    </div>
  );
}

/** What the figures say, in words, each with its people or its action. */
function WorthALook({
  data,
  open,
  openGoal,
  refetch,
  scoped,
}: {
  data: InsightsDto;
  open: Open;
  openGoal: (goalId: string) => void;
  refetch: () => void;
  scoped: boolean;
}) {
  const t = useTranslations("insights.performance.story");
  const tTenure = useTranslations("insights.performance.tenure");
  const format = useFormat();
  const api = useMemo(
    () => createPerformanceApi(createPlatformApiClient()),
    []
  );
  const [sent, setSent] = useState<Record<string, "busy" | "sent" | "failed">>(
    {}
  );
  const send = async (
    key: string,
    who: { employeeIds?: string[]; standings?: "released"[] }
  ) => {
    setSent((s) => ({ ...s, [key]: "busy" }));
    try {
      await api.nudge(data.cycleId, who);
      setSent((s) => ({ ...s, [key]: "sent" }));
      refetch();
    } catch {
      setSent((s) => ({ ...s, [key]: "failed" }));
    }
  };
  const remind = (
    key: string,
    label: string,
    who: { employeeIds?: string[]; standings?: "released"[] }
  ) =>
    sent[key] === "sent" ? (
      <span className="flex items-center gap-1.5 type-label font-semibold text-success">
        <Check aria-hidden className="size-4" />
        {t("reminded")}
      </span>
    ) : (
      <Button pending={sent[key] === "busy"}
        size="sm"
        disabled={sent[key] === "busy"}
        onClick={() => void send(key, who)}
      >
        <Bell aria-hidden />
        {sent[key] === "failed" ? t("tryAgain") : label}
      </Button>
    );
  const see = (label: string, onClick: () => void) => (
    <Button size="sm" variant="outline" onClick={onClick}>
      {label}
    </Button>
  );
  const rows: {
    key: string;
    figure: string;
    text: string;
    faces?: { name: string; id: string }[];
    action?: ReactNode;
  }[] = [];
  const end = data.end;
  if (end) {
    const found = endFindings(end);
    const waiting = data.participants - end.acknowledgements.released;
    if (waiting > 0) {
      rows.push({
        key: "waiting",
        figure: String(waiting),
        text: t("findWaiting", { count: waiting }),
        action: (
          <Button size="sm" variant="outline" asChild>
            <a href="/performance/year">{t("openYear")}</a>
          </Button>
        ),
      });
    }
    if (found.team) {
      const kept = found.team.members.filter((m) => m.keptInCalibration).length;
      rows.push({
        key: "team",
        figure: format.number(found.team.average, { maximumFractionDigits: 1 }),
        text: t(kept ? "findTeamKept" : "findTeam", {
          name: found.team.name,
          company: format.number(found.company, { maximumFractionDigits: 1 }),
          count: kept,
        }),
        faces: [
          { name: found.team.name, id: found.team.managerId },
          ...found.team.members
            .slice(0, 3)
            .map((m) => ({ name: m.name, id: m.employeeId })),
        ],
        action: see(t("seeTeam"), () =>
          open(t("teamOf", { name: found.team!.name }), {
            metric: "people",
            managerId: found.team!.managerId,
          })
        ),
      });
    }
    if (found.tenure && end.strongLabel) {
      rows.push({
        key: "tenure",
        figure: `${found.tenure.share}%`,
        text: t("findTenure", {
          group: tTenure(found.tenure.key),
          level: end.strongLabel,
        }),
        action: see(t("seeCount", { count: found.tenure.rated }), () =>
          open(tTenure(found.tenure!.key), {
            metric: "people",
            bucket: found.tenure!.key,
          })
        ),
      });
    }
    const unread =
      end.acknowledgements.released - end.acknowledgements.acknowledged;
    if (unread > 0) {
      const { nextReminderOn, remindersStarted } = end.acknowledgements;
      rows.push({
        key: "unread",
        figure: String(unread),
        text: nextReminderOn
          ? t("findUnreadOn", {
              count: unread,
              date: format.parts(`${nextReminderOn}T12:00:00Z`, {
                weekday: "long",
                day: "numeric",
                month: "long",
                timeZone: "UTC",
              }),
            })
          : t("findUnread", { count: unread }),
        action:
          remindersStarted && !scoped
            ? remind("unread", t("remindNow"), { standings: ["released"] })
            : undefined,
      });
    }
  } else {
    const people = data.notUpdatedByManager.flatMap((m) =>
      m.notUpdated.map((p) => p.employeeId)
    );
    if (people.length) {
      rows.push({
        key: "updates",
        figure: String(people.length),
        text: t("findNotUpdated", {
          count: people.length,
          managers: data.notUpdatedByManager.length,
        }),
        faces: data.notUpdatedByManager.slice(0, 4).map((m) => ({
          name: m.name,
          id: m.managerId,
        })),
        action: remind("updates", t("remindThem", { count: people.length }), {
          employeeIds: people,
        }),
      });
    }
    const risky = data.companyGoals.flatMap((g) =>
      g.teams
        .filter(
          (team) => team.status === "AtRisk" || team.status === "OffTrack"
        )
        .map((team) => ({ goal: g, team }))
    );
    if (risky.length) {
      const goal = risky[0]!.goal as InsightsCompanyGoalDto;
      rows.push({
        key: "teams",
        figure: String(risky.length),
        text: t("findTeams", {
          count: risky.length,
          names: risky
            .slice(0, 3)
            .map((r) => r.team.name)
            .join(", "),
        }),
        faces: risky.slice(0, 4).map((r) => ({
          name: r.team.ownerName ?? r.team.name,
          id: r.team.ownerId,
        })),
        action: (
          <Button
            size="sm"
            variant="outline"
            onClick={() => openGoal(goal.id)}
          >
            {t("openGoal")}
          </Button>
        ),
      });
    }
    const offTrack =
      data.trends.find((x) => x.key === "at-risk")?.offTrack ?? 0;
    if (offTrack)
      rows.push({
        key: "off",
        figure: String(offTrack),
        text: t("findOffTrack", { count: offTrack }),
        action: see(t("seeCount", { count: offTrack }), () =>
          open(t("atRiskTitle"), { metric: "at-risk" })
        ),
      });
  }
  if (!rows.length) return null;
  return (
    <InsightCard title={t("worthALook")}>
      <div className="flex flex-col divide-y divide-border">
        {rows.map((row) => (
          <div
            key={row.key}
            className="grid items-center gap-5 py-4 first:pt-0 last:pb-0 sm:grid-cols-[88px_minmax(0,1fr)_auto]"
          >
            <span className="type-moment-figure text-primary-ink">
              {row.figure}
            </span>
            <div className="min-w-0 space-y-2">
              <p className="type-body font-medium">{row.text}</p>
              {row.faces?.length ? (
                <span className="flex -space-x-1.5">
                  {row.faces.map((face) => (
                    <InsightFace
                      key={face.id}
                      name={face.name}
                      employeeId={face.id}
                      size="xs"
                      className="ring-2 ring-card"
                    />
                  ))}
                </span>
              ) : null}
            </div>
            {row.action ?? <span />}
          </div>
        ))}
      </div>
    </InsightCard>
  );
}

/** The year closes on the next one (D-89): when it starts and setting it up. */
function NextYear({ data }: { data: InsightsDto }) {
  const t = useTranslations("insights.performance.story");
  const format = useFormat();
  const next = data.nextYear;
  const open = (data.end?.goals.partly ?? 0) + (data.end?.goals.notMet ?? 0);
  return (
    <section className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-surface bg-section p-8">
      <div className="min-w-0 flex-1 space-y-2">
        <p className="type-eyebrow text-primary-ink">{t("next")}</p>
        <h2 className="type-display">
          {next
            ? t(data.nextYearLaunched ? "nextUnderWay" : "nextStarts", {
                year: next.name,
                date: format.parts(`${next.startDate}T12:00:00Z`, {
                  day: "numeric",
                  month: "long",
                  timeZone: "UTC",
                }),
              })
            : t("nextNone")}
        </h2>
        {open ? (
          <p className="type-body font-medium">
            {t("stillOpen", { count: open })}
          </p>
        ) : null}
      </div>
      <Button asChild size="lg">
        <a
          href={
            data.nextYearLaunched
              ? "/performance/year"
              : "/performance/year/setup"
          }
        >
          {data.nextYearLaunched
            ? t("openYear")
            : next
              ? t("setUp", { year: next.name })
              : t("setUpNext")}
        </a>
      </Button>
    </section>
  );
}
