"use client";

import { Button, Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue, Skeleton } from "@repo/ds";
import { Building2, CalendarDays } from "@repo/ds/icons";
import { useFormat } from "@repo/ds/lib/use-format";
import { Section } from "@repo/ds/shell";
import { createCoreReportsApi, createPlatformApiClient, type FrontPageDto } from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { useAuth } from "@repo/auth";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { departmentKey, frontEvents, groupPeople, growthMonths, peopleOn, type FrontPerson } from "../overview/model/front-page";
import { Bar, FigureRow, LineChart, PairedColumns, THIS_YEAR, niceMax } from "./charts";
import { ChartCard, InsightsFrame, PeopleSheet, type SheetPerson } from "./insights-frame";

const TENURE = ["underOne", "oneToThree", "threeToFive", "fivePlus"] as const;

/** A period on People: today, a past month or a past year (`2026-10`, `2025`) as it stood on its last day (B-448). */
export function periodEnd(data: FrontPageDto, period: string): string {
  if (period === "today") return data.today;
  const end = period.length === 7
    ? new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0)).toISOString().slice(0, 10)
    : `${period}-12-31`;
  return end < data.today ? end : data.today;
}

/** The twelve months before this one, newest first (`2026-10`). */
export function pastMonths(today: string): string[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return Array.from({ length: 12 }, (_, i) => {
    const index = year * 12 + (month - 1) - (i + 1);
    return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
  });
}

/**
 * The company narrowed to a scope (B-448): "dept:<key>" keeps each person's stretches in that department, so the line
 * follows who was there when; "line:<employeeKey>" keeps the people under that manager on the day shown.
 */
export function scoped(data: FrontPageDto, scope: string, end: string): FrontPageDto {
  if (scope.startsWith("dept:")) {
    const key = scope.slice(5);
    const people = data.people
      .map((person) => ({ ...person, spans: person.spans.filter((span) => departmentKey(span) === key) }))
      .filter((person) => person.spans.length > 0);
    return { ...data, people };
  }
  if (scope.startsWith("line:")) {
    const top = scope.slice(5);
    const managerOf = new Map(peopleOn(data.people, end).map((p) => [p.employeeKey, p.managerKey]));
    const under = (key: string) => {
      const seen = new Set<string>();
      for (let manager = managerOf.get(key); manager && !seen.has(manager); manager = managerOf.get(manager)) {
        if (manager === top) return true;
        seen.add(manager);
      }
      return false;
    };
    return { ...data, people: data.people.filter((person) => under(person.employeeKey)) };
  }
  return data;
}

/** The scope's choices on a day: departments, then managers by how many people are under them. */
function scopeChoices(data: FrontPageDto, end: string) {
  const here = peopleOn(data.people, end);
  const departments = new Map<string, string>();
  for (const person of here) if (person.department) departments.set(departmentKey(person), person.department);
  const names = new Map(here.map((p) => [p.employeeKey, p.name]));
  const managers = [...new Set(here.map((p) => p.managerKey).filter((key): key is string => Boolean(key && names.has(key))))]
    .map((key) => ({ key, name: names.get(key)!, people: scoped(data, `line:${key}`, end).people.length }))
    .sort((a, b) => b.people - a.people || a.name.localeCompare(b.name));
  return {
    departments: [...departments].map(([key, name]) => ({ key, name })).sort((a, b) => a.name.localeCompare(b.name)),
    managers,
  };
}

/** The last twelve quarters up to a day, with who joined in each. */
export function joinersByQuarter(data: FrontPageDto, end: string) {
  const joins = frontEvents(data.people).filter((e) => e.kind === "joins" && e.date <= end);
  const last = new Date(`${end}T12:00:00Z`);
  const quarters: { key: string; year: number; quarter: number; people: FrontPerson[] }[] = [];
  for (let i = 11; i >= 0; i--) {
    const index = last.getUTCFullYear() * 4 + Math.floor(last.getUTCMonth() / 3) - i;
    const year = Math.floor(index / 4);
    const quarter = (index % 4) + 1;
    const from = `${year}-${String((quarter - 1) * 3 + 1).padStart(2, "0")}-01`;
    const toIndex = index + 1;
    const to = `${Math.floor(toIndex / 4)}-${String((toIndex % 4) * 3 + 1).padStart(2, "0")}-01`;
    quarters.push({ key: from, year, quarter, people: joins.filter((e) => e.date >= from && e.date < to).map((e) => e.person) });
  }
  return quarters;
}

export function PeopleInsights() {
  const t = useTranslations("insights.people");
  const { user } = useAuth();
  const api = useMemo(() => createCoreReportsApi(createPlatformApiClient()), []);
  const query = useApiQuery(
    ["core-front-page", user?.tenantId, user?.userId],
    useCallback((signal) => api.frontPage(signal), [api])
  );
  const [period, setPeriod] = useState("today");
  const [scope, setScope] = useState("all");
  const format = useFormat();
  const choices = useMemo(() => (query.data ? scopeChoices(query.data, query.data.today) : null), [query.data]);
  const months = useMemo(() => (query.data ? pastMonths(query.data.today).filter((m) => m >= query.data!.firstDate.slice(0, 7)) : []), [query.data]);
  const years = useMemo(() => {
    if (!query.data) return [];
    const first = Number(query.data.firstDate.slice(0, 4));
    const last = Number(query.data.today.slice(0, 4)) - 1;
    return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => String(last - i));
  }, [query.data]);

  const controls = (
    <>
    {choices && (choices.departments.length || choices.managers.length) ? (
      <Select value={scope} onValueChange={setScope}>
        <SelectTrigger className="h-9 w-auto min-w-40 gap-2" aria-label={t("scope")}>
          <Building2 aria-hidden className="size-4 text-muted-foreground" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("everyone")}</SelectItem>
          {choices.departments.length ? (
            <SelectGroup>
              <SelectLabel>{t("departments")}</SelectLabel>
              {choices.departments.map((d) => <SelectItem key={d.key} value={`dept:${d.key}`}>{d.name}</SelectItem>)}
            </SelectGroup>
          ) : null}
          {choices.managers.length ? (
            <SelectGroup>
              <SelectLabel>{t("managersPeople")}</SelectLabel>
              {choices.managers.map((m) => (
                <SelectItem key={m.key} value={`line:${m.key}`}>{t("peopleOf", { name: m.name, count: m.people })}</SelectItem>
              ))}
            </SelectGroup>
          ) : null}
        </SelectContent>
      </Select>
    ) : null}
    <Select value={period} onValueChange={setPeriod}>
      <SelectTrigger className="h-9 w-auto min-w-36 gap-2" aria-label={t("period")}>
        <CalendarDays aria-hidden className="size-4 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="today">{t("today")}</SelectItem>
        {months.length ? (
          <SelectGroup>
            <SelectLabel>{t("months")}</SelectLabel>
            {months.map((month) => (
              <SelectItem key={month} value={month}>
                {t("endOfMonth", { month: format.parts(`${month}-15T12:00:00Z`, { month: "long", year: "numeric", timeZone: "UTC" }) })}
              </SelectItem>
            ))}
          </SelectGroup>
        ) : null}
        {years.length ? (
          <SelectGroup>
            <SelectLabel>{t("years")}</SelectLabel>
            {years.map((year) => (
              <SelectItem key={year} value={year}>
                {t("endOf", { year })}
              </SelectItem>
            ))}
          </SelectGroup>
        ) : null}
      </SelectContent>
    </Select>
    </>
  );

  return (
    <InsightsFrame tab="people" controls={controls}>
      {query.isLoading && !query.data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-72 rounded-surface" />
          ))}
        </div>
      ) : query.error ? (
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
      ) : query.data ? (
        <PeopleFigures data={scoped(query.data, scope, periodEnd(query.data, period))} end={periodEnd(query.data, period)} />
      ) : null}
    </InsightsFrame>
  );
}

/** How far back the headcount line reaches. */
const HEADCOUNT_YEARS = 5;

function PeopleFigures({ data, end }: { data: FrontPageDto; end: string }) {
  const t = useTranslations("insights.people");
  const tTime = useTranslations("overview.front.tenure");
  const format = useFormat();
  const [open, setOpen] = useState<{ title: string; people: FrontPerson[] } | null>(null);
  const show = (title: string, people: FrontPerson[]) => setOpen({ title, people });

  const here = useMemo(() => peopleOn(data.people, end), [data.people, end]);
  // The last five years at most (B-448): an imported company's first record is its longest-serving person's first day,
  // decades back, which would flatten the line into the bottom of the chart.
  const months = useMemo(() => {
    const from = `${Number(end.slice(0, 4)) - HEADCOUNT_YEARS}${end.slice(4)}`;
    return growthMonths(data).filter((m) => m.date <= end && m.date >= from);
  }, [data, end]);
  const departments = useMemo(() => groupPeople(here, "department", end), [here, end]);
  const tenure = useMemo(() => groupPeople(here, "time", end).filter((g) => g.key !== "unknown"), [here, end]);
  const quarters = useMemo(() => joinersByQuarter(data, end), [data, end]);

  const headMax = niceMax(Math.max(...months.map((m) => m.people.length), 1));
  const firstMonth = months[0]?.date ?? end;
  const dayOf = (date: string) => (Date.parse(date) - Date.parse(firstMonth)) / 86400000;
  const span = Math.max(dayOf(end), 1);
  const startYear = Number(firstMonth.slice(0, 4));
  const endYear = Number(end.slice(0, 4));
  const step = Math.max(1, Math.ceil((endYear - startYear) / 7));
  const yearTicks = [];
  for (let year = startYear + 1; year <= endYear; year += step) yearTicks.push({ x: dayOf(`${year}-01-01`), label: String(year) });
  const deptMax = Math.max(...departments.map((d) => d.people.length), 1);
  const tenureMax = Math.max(...tenure.map((d) => d.people.length), 1);
  const joinMax = niceMax(Math.max(...quarters.map((q) => q.people.length), 1));
  const lastJoin = frontEvents(data.people).filter((e) => e.kind === "joins" && e.date <= end).at(-1)?.date;
  const quietSince = quarters.slice(-2).every((q) => q.people.length === 0) && lastJoin;

  const sheetPeople: SheetPerson[] = (open?.people ?? [])
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({ key: p.employeeKey, name: p.name, sub: [p.job, p.department].filter(Boolean).join(" · ") || null, href: `/core/people/${encodeURIComponent(p.employeeKey)}` }));

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ChartCard
          title={t("headcount")}
          aside={
            <button type="button" onClick={() => show(t("headcount"), here)} className="ms-auto flex items-baseline gap-2 rounded-inset outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              <span className="type-page-title tabular-nums">{here.length}</span>
              <span className="type-caption text-muted-foreground">{end === data.today ? t("today").toLowerCase() : format.date(end)}</span>
            </button>
          }
        >
          <LineChart
            label={t("headcount")}
            current={months.map((m) => ({ x: dayOf(m.date), y: m.people.length }))}
            xMax={span}
            yMax={headMax}
            yTicks={[0, headMax / 2, headMax]}
            xTicks={yearTicks}
          />
        </ChartCard>
        <ChartCard title={t("byDepartment")}>
          <div className="flex flex-col gap-1">
            {departments.map((group) => (
              <FigureRow
                key={group.key}
                columns="minmax(120px, 170px) minmax(0, 1fr) 40px"
                name={group.label ?? t("noDepartment")}
                chart={<Bar share={(group.people.length / deptMax) * 100} />}
                figure={group.people.length}
                onOpen={() => show(group.label ?? t("noDepartment"), group.people)}
              />
            ))}
          </div>
        </ChartCard>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title={t("joined")}
          aside={quietSince ? <span className="ms-auto type-caption text-muted-foreground">{t("nobodySince", { date: format.parts(lastJoin, { month: "short", year: "numeric" }) })}</span> : null}
        >
          <PairedColumns
            label={t("joined")}
            max={joinMax}
            height={150}
            columns={quarters.map((q) => ({
              key: q.key,
              label: `Q${q.quarter} ${String(q.year).slice(2)}`,
              current: q.people.length,
              tip: t("joinedTip", { count: q.people.length }),
              onOpen: q.people.length ? () => show(t("joinedIn", { quarter: q.quarter, year: q.year }), q.people) : undefined,
            }))}
          />
        </ChartCard>
        <ChartCard title={t("timeAtCompany")}>
          <div className="flex flex-col gap-1">
            {TENURE.map((key) => {
              const group = tenure.find((g) => g.key === key);
              const count = group?.people.length ?? 0;
              return (
                <FigureRow
                  key={key}
                  columns="minmax(120px, 150px) minmax(0, 1fr) 40px"
                  name={tTime(key)}
                  chart={<Bar share={(count / tenureMax) * 100} color={THIS_YEAR} />}
                  figure={count}
                  onOpen={count ? () => show(tTime(key), group!.people) : undefined}
                />
              );
            })}
          </div>
        </ChartCard>
      </div>
      <PeopleSheet
        open={open !== null}
        onOpenChange={(next) => (next ? null : setOpen(null))}
        title={open?.title ?? ""}
        people={sheetPeople}
        total={sheetPeople.length}
      />
    </>
  );
}

