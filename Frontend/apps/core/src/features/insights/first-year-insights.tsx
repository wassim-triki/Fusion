"use client";

import { PersonAvatar } from "@repo/ds";
import { StatusBadge, type StatusTone } from "@repo/ds/shell";
import type { InsightsCompanyGoalDto, InsightsUnitFigureDto, ObjectiveStatus } from "@repo/api";
import { useTranslations } from "next-intl";
import { Bar, Sparkline, THIS_YEAR, shareRange } from "./charts";

const STATE_TONE: Record<ObjectiveStatus, StatusTone> = { OnTrack: "success", AtRisk: "warning", OffTrack: "danger" };
const DEPT_COLUMNS = "minmax(120px, 190px) minmax(84px, 100px) minmax(0, 1fr) minmax(72px, 100px)";

/** Insights in a first year (D-182): the company's goals lead, each with its figure, its months, the pace and its teams. */
export function CompanyGoals({ goals, cycleId }: { goals: InsightsCompanyGoalDto[]; cycleId: string }) {
  const t = useTranslations("insights.performance");
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {goals.map((goal) => {
        const progress = goal.progress === null ? null : Math.round(goal.progress);
        const pace = Math.round(goal.pace);
        const ahead = progress !== null && progress >= pace;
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
            {progress === null ? (
              <span className="type-label font-semibold text-muted-foreground">{t("noUpdate")}</span>
            ) : (
              <span className="type-page-title tabular-nums" style={{ color: THIS_YEAR }}>
                {progress}%
              </span>
            )}
            {values.length >= 3 ? <Sparkline values={values} lo={range.lo} hi={range.hi} label={goal.title} /> : null}
            <div className="flex flex-col gap-2">
              <span
                role="img"
                aria-label={t("paceLabel", { progress: progress ?? 0, pace })}
                className="relative block h-2 rounded-full bg-inlay"
              >
                <span className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${Math.min(progress ?? 0, 100)}%`, background: THIS_YEAR }} />
                <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground/60 rtl:translate-x-1/2" style={{ insetInlineStart: `${pace}%` }} />
              </span>
              <span className="flex items-center gap-3">
                {progress === null ? null : <StatusBadge tone={ahead ? "success" : "warning"}>{t(ahead ? "ahead" : "behind")}</StatusBadge>}
                <span className="ms-auto type-meta tabular-nums text-foreground">{t("paceNow", { pace })}</span>
              </span>
            </div>
            {goal.teams.length ? (
              <ul className="m-0 flex list-none flex-col gap-2 border-t border-border p-0 pt-3">
                {goal.teams.map((team) => (
                  <li key={`${team.name}-${team.ownerId}`} className="flex items-center gap-2.5">
                    <PersonAvatar name={team.ownerName ?? team.name} size="xs" />
                    <span className="min-w-0 flex-1 truncate type-label font-semibold">{team.name}</span>
                    <StatusBadge tone={team.status ? STATE_TONE[team.status] : "neutral"} dot>
                      {t(`goalState.${team.status ?? "none"}`)}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

/** On track by department with nothing to compare: this year's share on one 0 to 100 scale, a department with no update says so. */
export function FirstYearDepartments({ rows, onOpen }: { rows: InsightsUnitFigureDto[]; onOpen: (row: InsightsUnitFigureDto) => void }) {
  const t = useTranslations("insights.performance");
  return (
    <div className="flex flex-col gap-1">
      {rows.map((row) => (
        <button
          key={row.unitId ?? "none"}
          type="button"
          onClick={() => onOpen(row)}
          className="grid w-full items-center gap-4 rounded-inset px-2 py-2 text-start outline-none hover:bg-inlay/60 focus-visible:ring-2 focus-visible:ring-ring"
          style={{ gridTemplateColumns: DEPT_COLUMNS }}
        >
          <span className="truncate type-label font-semibold">{row.name}</span>
          <span className="type-label whitespace-nowrap tabular-nums text-end">{t("people", { count: row.people })}</span>
          <Bar share={row.reported ? row.share : 0} />
          <span className={row.reported ? "type-label font-semibold tabular-nums text-end" : "type-label text-end text-muted-foreground"}>
            {row.reported ? `${row.share}%` : t("noUpdate")}
          </span>
        </button>
      ))}
      <div className="grid gap-4 px-2 type-meta tabular-nums text-foreground" style={{ gridTemplateColumns: DEPT_COLUMNS }}>
        <span />
        <span />
        <span className="flex justify-between">
          <span>0%</span>
          <span>100%</span>
        </span>
        <span />
      </div>
    </div>
  );
}
