"use client";

import { Button, Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue, Skeleton } from "@repo/ds";
import { Building2, CalendarDays } from "@repo/ds/icons";
import { Section } from "@repo/ds/shell";
import {
  ApiError,
  createPerformanceApi,
  createPlatformApiClient,
  performanceQueryKeys,
  type InsightsDto,
  type InsightsPeopleQuery,
} from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { GoalSheet } from "./goal-sheet";
import { InsightsFrame, PeopleSheet } from "./insights-frame";
import { PerformanceYear } from "./performance-year";

type Opened = { title: string; query: InsightsPeopleQuery };

export function PerformanceInsights() {
  const t = useTranslations("insights.performance");
  const api = useMemo(() => createPerformanceApi(createPlatformApiClient()), []);
  const [cycleId, setCycleId] = useState<string | null>(null);
  // Everyone, a unit (and what's under it), or a manager's people (B-448): "all", "unit:<id>" or "line:<id>".
  const [scope, setScope] = useState("all");
  const unitId = scope.startsWith("unit:") ? scope.slice(5) : null;
  const lineOf = scope.startsWith("line:") ? scope.slice(5) : null;
  const query = useApiQuery(
    performanceQueryKeys.insights(cycleId, unitId, lineOf),
    (signal) => api.getInsights(cycleId, unitId, signal, lineOf),
    { placeholderData: (previous) => previous }
  );
  const data = query.data;
  const noYear = query.error instanceof ApiError && query.error.status === 404;

  const controls = data ? (
    <>
      <Select value={scope} onValueChange={setScope}>
        <SelectTrigger variant="control" className="w-auto gap-2" aria-label={t("scope")}>
          <Building2 aria-hidden className="size-4 text-muted-foreground" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("everyone")}</SelectItem>
          {data.units.length ? (
            <SelectGroup>
              <SelectLabel>{t("units")}</SelectLabel>
              {data.units.map((unit) => (
                <SelectItem key={unit.unitId} value={`unit:${unit.unitId}`}>
                  <span style={{ paddingInlineStart: unit.depth * 12 }}>{unit.name}</span>
                </SelectItem>
              ))}
            </SelectGroup>
          ) : null}
          {data.managers?.length ? (
            <SelectGroup>
              <SelectLabel>{t("managersPeople")}</SelectLabel>
              {data.managers.map((manager) => (
                <SelectItem key={manager.employeeId} value={`line:${manager.employeeId}`}>
                  {t("peopleOf", { name: manager.name, count: manager.people })}
                </SelectItem>
              ))}
            </SelectGroup>
          ) : null}
        </SelectContent>
      </Select>
      <Select value={data.cycleId} onValueChange={(v) => setCycleId(v)}>
        <SelectTrigger variant="control" className="w-auto gap-2" aria-label={t("year")}>
          <CalendarDays aria-hidden className="size-4 text-muted-foreground" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {data.years.map((year) => (
            <SelectItem key={year.cycleId} value={year.cycleId}>
              {year.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  ) : null;

  return (
    <InsightsFrame tab="performance" controls={controls}>
      {query.isLoading && !data ? (
        <div className="space-y-4">
          <Skeleton className="h-[30rem] rounded-surface" />
          <Skeleton className="h-72 rounded-surface" />
        </div>
      ) : noYear ? (
        <Section title={t("noYear.title")}>
          <div className="px-5 pb-5">
            <p className="type-body text-muted-foreground">{t("noYear.body")}</p>
            <Button asChild className="mt-4">
              <a href="/performance/year/setup">{t("noYear.action")}</a>
            </Button>
          </div>
        </Section>
      ) : query.error && !data ? (
        <Section title={t("unavailable")}>
          <div className="px-5 pb-5">
            <p role="alert" className="type-body text-muted-foreground">
              {t("loadFailed")}
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </div>
        </Section>
      ) : data ? (
        <YearFigures data={data} unitId={unitId} lineOf={lineOf} refetch={() => void query.refetch()} />
      ) : null}
    </InsightsFrame>
  );
}

function YearFigures({ data, unitId, lineOf, refetch }: { data: InsightsDto; unitId: string | null; lineOf: string | null; refetch: () => void }) {
  const [opened, setOpened] = useState<Opened | null>(null);
  const [goal, setGoal] = useState<{ id: string; open: boolean } | null>(null);
  const openGoal = (id: string) => setGoal({ id, open: true });
  const open = (title: string, query: InsightsPeopleQuery) => setOpened({ title, query: { ...query, unitId, lineOf } });
  return (
    <>
      <PerformanceYear data={data} open={open} openGoal={openGoal} refetch={refetch} scoped={unitId !== null || lineOf !== null} />
      <FigurePeople cycleId={data.cycleId} opened={opened} onClose={() => setOpened(null)} />
      <GoalSheet
        cycleId={data.cycleId}
        teams={data.companyGoals.flatMap((g) => g.teams)}
        goalId={goal?.id ?? null}
        open={goal?.open ?? false}
        onOpen={openGoal}
        onClose={() => setGoal((g) => g && { ...g, open: false })}
      />
    </>
  );
}

function FigurePeople({ cycleId, opened, onClose }: { cycleId: string; opened: Opened | null; onClose: () => void }) {
  const api = useMemo(() => createPerformanceApi(createPlatformApiClient()), []);
  const [pageSize, setPageSize] = useState(25);
  const query = opened ? { ...opened.query, pageSize } : null;
  const people = useApiQuery(
    performanceQueryKeys.insightsPeople(cycleId, query ?? { metric: "people" }),
    (signal) => api.getInsightsPeople(cycleId, query as InsightsPeopleQuery, signal),
    { enabled: query !== null, placeholderData: (previous) => previous }
  );
  return (
    <PeopleSheet
      open={opened !== null}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
          setPageSize(25);
        }
      }}
      title={opened?.title ?? ""}
      people={(people.data?.items ?? []).map((p) => ({
        key: p.employeeId,
        name: p.name,
        sub: [p.jobTitle, p.unitName].filter(Boolean).join(" · ") || null,
        href: p.href,
      }))}
      total={people.data?.total ?? 0}
      loading={people.isLoading || people.isFetching}
      error={Boolean(people.error)}
      onMore={pageSize < 50 ? () => setPageSize(50) : undefined}
    />
  );
}

