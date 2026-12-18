"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { createCoreReportsApi, createPlatformApiClient, type ReportAnswersDto, type ReportFieldDto, type ReportRunDto, type ReportSummaryDto } from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { canBuildCoreReports, useAuth } from "@repo/auth";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, Skeleton, cn } from "@repo/ds";
import { ChevronDown, ChevronRight, Plus } from "@repo/ds/icons";
import { figureAt, flowsOf, questions, tenureBands, topGroup } from "./report-questions";
import { MiniBands, MiniFlows, Spark } from "./report-visuals";
import { usePeriodLabel, useReportWords } from "./report-words";

/** A new report starts from one of the five questions, with every control ready to change. */
export function NewReport() {
  const t = useTranslations("reports");
  const { user } = useAuth();
  if (!canBuildCoreReports(user)) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>
          <Plus />
          {t("newReport")}
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>{t("startFrom")}</DropdownMenuLabel>
        {questions.map((measure) => (
          <DropdownMenuItem key={measure} asChild>
            <Link href={`/insights/reports/${measure}`}>{t(`question.${measure}`)}</Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Reports' front page: five questions with today's answers, then the saved reports. */
export function ReportsHome() {
  const t = useTranslations("reports");
  const { user } = useAuth();
  const api = useMemo(() => createCoreReportsApi(createPlatformApiClient()), []);
  const answers = useApiQuery(["reports", "answers"], useCallback((signal) => api.answers(signal), [api]));
  const list = useApiQuery(["reports", "list"], useCallback((signal) => api.list(signal), [api]));
  // The field names carry the company's own word for its top level ("department").
  const fields = useApiQuery(["reports", "fields"], useCallback((signal) => api.fields(signal), [api]));
  if (answers.error || list.error)
    return (
      <div className="grid justify-items-start gap-3 rounded-surface bg-card p-surface">
        <p role="alert" className="type-body">{t("loadFailed")}</p>
        <Button variant="outline" onClick={() => { void answers.refetch(); void list.refetch(); }}>{t("retry")}</Button>
      </div>
    );
  return (
    <div className="space-y-[18px]">
      {answers.data ? <Questions data={answers.data} /> : <QuestionsSkeleton />}
      <Saved fields={fields.data} list={list.data} build={canBuildCoreReports(user)} />
    </div>
  );
}

function QuestionsSkeleton() {
  const t = useTranslations("reports");
  return (
    <div role="status" aria-label={t("loadingReport")} className="grid gap-[18px] lg:grid-cols-6">
      {[4, 2, 2, 2, 2].map((span, i) => <Skeleton key={i} className={cn("h-[270px] rounded-surface", span === 4 ? "lg:col-span-4" : "lg:col-span-2")} />)}
    </div>
  );
}

/** A question's card opens its report: the whole card is the link, and says so. */
function Card({ href, title, figure, fact, className, children }: { href: string; title: string; figure: string; fact: ReactNode; className?: string; children?: ReactNode }) {
  const t = useTranslations("reports");
  return (
    <Link href={href} className={cn("group flex min-h-[270px] flex-col gap-1.5 rounded-surface bg-card p-surface outline-none transition-colors hover:bg-[color-mix(in_oklab,var(--primary)_7%,var(--card))] focus-visible:ring-2 focus-visible:ring-ring", className)}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="type-section-title transition-colors group-hover:text-primary-ink">{title}</h2>
        <span className="mt-0.5 flex shrink-0 items-center gap-0.5 type-label font-semibold text-primary-ink">
          {t("openReport")}
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
        </span>
      </div>
      <b className="mt-3.5 type-metric-lg">{figure}</b>
      <span className="type-label">{fact}</span>
      {children ? <div className="mt-auto pt-4">{children}</div> : null}
    </Link>
  );
}

function Questions({ data }: { data: ReportAnswersDto }) {
  const t = useTranslations("reports");
  const words = useReportWords();
  const label = usePeriodLabel();
  const number = (value: number) => words.number(value);
  const year = (run: ReportRunDto, i: number) => label(run.periods[i]!, "year", "range", "name");
  const axis = (run: ReportRunDto) => run.periods.map((p) => label(p, "year", "range", "axis"));

  const hc = data.headcount, last = hc.periods.length - 1;
  const hcNow = hc.totals[last] ?? 0, hcBefore = last > 0 ? hc.totals[last - 1] ?? null : null;
  const hcFact = hcBefore == null ? t("front.headcountToday")
    : t(hcNow < hcBefore ? "front.headcountFewer" : hcNow > hcBefore ? "front.headcountMore" : "front.headcountSame", { diff: number(Math.abs(hcNow - hcBefore)), period: year(hc, last - 1) });

  const flows = flowsOf(data.flows), fl = data.flows.periods.length;
  const flowFocus = fl > 1 && !data.flows.periods[fl - 1]!.to.endsWith("12-31") ? fl - 2 : fl - 1;

  const tu = data.turnover, tl = tu.periods.length - 1;
  const rate = tu.totals[tl] ?? null, before = tl > 0 ? tu.totals[tl - 1] ?? null : null;
  const turnFact = rate == null ? t("front.noTurnover")
    : before == null ? t("front.turnoverIn", { period: year(tu, tl) })
    : t(rate < before ? "front.turnoverDown" : rate > before ? "front.turnoverUp" : "front.turnoverSame", { period: year(tu, tl), before: words.percent(before) });

  const roles = data.openRoles.roles ?? [];
  const byPlace = new Map<string, number>();
  for (const role of roles) if (role.place) byPlace.set(role.place, (byPlace.get(role.place) ?? 0) + 1);
  const topPlace = [...byPlace].sort((a, b) => b[1] - a[1])[0];
  const topDepartment = topGroup(data.openRoles, data.openRoles.focus);
  const roleFact = !roles.length ? t("front.noRoles")
    : topPlace ? t("front.rolesIn", { count: topPlace[1], group: topPlace[0] })
    : topDepartment ? t("front.rolesIn", { count: topDepartment.value, group: topDepartment.label }) : t("front.rolesOpen");

  const tenure = data.tenure;
  const span = tenure ? "lg:col-span-2" : "lg:col-span-3";
  return (
    <div className="grid gap-[18px] lg:grid-cols-6">
      <Card href="/insights/reports/headcount" title={t("question.headcount")} figure={number(hcNow)} fact={hcFact} className="lg:col-span-4">
        <Spark values={hc.totals} labels={axis(hc).map((l, i) => (i === last ? t("today") : l))} />
      </Card>
      <Card href="/insights/reports/joiners-leavers" title={t("question.joiners-leavers")} figure={number(flows.left[flowFocus] ?? 0)}
        fact={t("front.flows", { period: year(data.flows, flowFocus), joined: number(flows.joined[flowFocus] ?? 0) })} className="lg:col-span-2">
        <MiniFlows joined={flows.joined.slice(0, flowFocus + 1)} left={flows.left.slice(0, flowFocus + 1)} labels={axis(data.flows).slice(0, flowFocus + 1)} highlight={flowFocus} />
      </Card>
      <Card href="/insights/reports/turnover" title={t("question.turnover")} figure={rate == null ? "–" : words.percent(rate)} fact={turnFact} className={span}>
        <Spark values={tu.totals} labels={axis(tu)} height={90} />
      </Card>
      {tenure && (
        <Card href="/insights/reports/tenure" title={t("question.tenure")} figure={t("yearsValue", { value: words.decimal(figureAt("tenure", tenure, tenure.focus) ?? 0) })}
          fact={t("front.tenure", { count: tenure.bands?.[4] ?? 0 })} className="lg:col-span-2">
          {tenure.bands && <MiniBands bands={tenure.bands} labels={tenureBands.map((band) => t(`bandShort.${band}`))} />}
        </Card>
      )}
      <Card href="/insights/reports/open-roles" title={t("question.open-roles")} figure={number(roles.length)} fact={roleFact} className={span}>
        {roles.length > 0 && (
          <ul className="flex flex-col">
            {roles.slice(0, 3).map((role) => (
              <li key={role.id} className="flex justify-between gap-2.5 border-t border-border py-1.5 type-label">
                <span className="truncate">{role.job ?? t("unspecified")}</span>
                <span className="shrink-0">{role.place ?? role.department}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Saved({ list, build, fields }: { list: ReportSummaryDto[] | undefined; build: boolean; fields: ReportFieldDto[] | undefined }) {
  const t = useTranslations("reports");
  const words = useReportWords(fields);
  const locale = useLocale();
  return (
    <section className="rounded-surface bg-card px-surface pt-surface pb-5">
      <h2 className="mb-3 type-section-title">{t("saved")}</h2>
      {!list ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : list.length === 0 ? (
        <p className="py-2 type-body">{t(build ? "saveHint" : "noSavedReports")}</p>
      ) : (
        <div className="flex flex-col">
          {list.map((item) => {
            const who = !item.mine ? t("sharedWithYou") : item.shared?.length ? t("rolesSee", { roles: new Intl.ListFormat(locale).format(item.shared), count: item.shared.length }) : t("onlyYouHint");
            return (
              <Link key={item.id} href={`/insights/reports/${item.id}`}
                className="group grid items-center gap-5 rounded-control border-t border-border px-2 py-3.5 outline-none first:border-t-0 hover:bg-inlay focus-visible:ring-2 focus-visible:ring-ring md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_170px_80px_20px]">
                <b className="type-label font-semibold group-hover:text-primary-ink">{item.name}</b>
                <span className="type-body">{t("savedLine", { measure: t(`eyebrow.${item.measure}`), field: words.field(item.groupBy).toLocaleLowerCase(locale) })}</span>
                <span className="justify-self-start rounded-full bg-inlay px-2.5 py-1 type-meta-strong">{who}</span>
                <span className="text-end type-metric">{item.total == null ? "–" : item.measure === "turnover" ? words.percent(item.total) : words.decimal(item.total)}</span>
                <ChevronRight aria-hidden className="hidden size-4 text-primary-ink transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 md:block" />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
