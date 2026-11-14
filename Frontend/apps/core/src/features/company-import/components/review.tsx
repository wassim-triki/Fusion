"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { Alert, AlertDescription, Button, DatePicker, Input, PersonAvatar } from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { PageContainer } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import type { AgainChangeDto, ChartPersonDto, ChartUnitDto, CheckDto, CompanyImportDto, CompanyImportSaidDto, ImportChangeDto } from "@repo/api";
import { AlertTriangle, ArrowRight, Briefcase, Building2, Check, ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, List, Search } from "@repo/ds/icons";
import { useImportApi, useImportChange } from "../api/use-company-import";
import { Faces, ImportHeader, Spark, useFieldLabel } from "./import-parts";
import { JobsGrid, UnitsTree } from "./chart-views";
import { importHref } from "./import-skeleton";

type Tab = "people" | "units" | "jobs" | "changed";
type Change = ReturnType<typeof useImportChange>;

const TEAM_LIMIT = 24;
const PAGE = 10;

/**
 * Review (D-127, D-128): what the files make, before it comes in. What only a person can settle sits in one card on
 * top, one at a time; people open by team, with the one table of everyone as a second view; the button names what
 * comes in. Importing again is the same page: the people are the new ones, what changes is under Changed.
 */
export function Review({ data }: { data: CompanyImportDto }) {
  const t = useTranslations("companyImport.chart");
  const format = useFormatter();
  const router = useRouter();
  const change = useImportChange(data.id);
  const settle = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>("people");
  const [view, setView] = useState<"teams" | "table">("teams");
  const [search, setSearch] = useState("");
  const left = data.checks.filter((check) => check.answer === null).length;
  const again = data.again;

  const people = useMemo(() => {
    const fresh = again ? new Set(again.new.map((person) => person.key)) : null;
    const needle = search.trim().toLowerCase();
    return data.chart.people.filter((person) => (!fresh || fresh.has(person.key)) && (!needle || person.name.toLowerCase().includes(needle)));
  }, [again, data.chart.people, search]);

  const bringIn = async () => {
    const next = await change.run("bring", (api, version) => api.bringIn(data.id, version, data.fingerprint));
    if (next) router.replace(importHref(data.id, "bring"));
  };

  const changes = data.counts.changed + data.counts.ending + (again ? again.units.length + again.jobs.length : 0);
  const what = [
    data.counts.newPeople > 0 ? t("n.people", { count: data.counts.newPeople }) : null,
    data.counts.newUnits > 0 ? t("n.units", { count: data.counts.newUnits }) : null,
    changes > 0 ? t("n.changes", { count: changes }) : null,
  ].filter((part): part is string => part !== null);
  const changedCount = (again ? again.changed.length + again.units.length + again.jobs.length : 0) + data.fixes.length;
  const tabs: { key: Tab; label: string; count: ReactNode; spark?: boolean }[] = [
    { key: "people", label: t("tab.people"), count: t("tab.new", { count: again ? again.new.length : data.counts.people }) },
    { key: "units", label: t("tab.units"), count: data.chart.units.length },
    { key: "jobs", label: t("tab.jobs"), count: data.counts.jobs, spark: data.chart.jobs.some((job) => job.familySuggested) },
    { key: "changed", label: t("tab.changed"), count: changedCount > 0 ? changedCount : null },
  ];

  return (
    <PageContainer width="wide" className="pb-12">
      <ImportHeader
        title={t("title", { company: data.companyName })}
        under={again ? (
          <div className="flex flex-wrap items-center gap-2 type-body text-muted-foreground">
            {t("applyFrom")}
            <DatePicker
              value={again.applyFrom}
              onChange={(value) => void change.run("answer", (api, version) => api.answer(data.id, version, "applyFrom", value || null))}
              disabled={change.pending !== null}
              aria-label={t("applyFrom")}
            />
          </div>
        ) : undefined}
        actions={
          <>
            <Button variant="ghost" asChild><Link href={`/import/${data.id}`}>{t("back")}</Link></Button>
            {left > 0 ? (
              <Button variant="outline" size="lg" onClick={() => settle.current?.scrollIntoView({ behavior: "smooth", block: "center" })}>
                {t("settleFirst", { count: left })}
              </Button>
            ) : (
              <Button size="lg" className="h-11 px-5 text-[0.9375rem]" onClick={() => void bringIn()} disabled={!data.canBringIn || change.pending !== null}>
                {what.length > 0 ? t("bringIn", { what: format.list(what, { type: "conjunction" }) }) : t("nothing")}
                {what.length > 0 ? <ArrowRight className="size-4 rtl:rotate-180" aria-hidden /> : null}
              </Button>
            )}
          </>
        }
      />
      {data.lastFailure || change.error ? (
        <Alert variant="destructive" className="mb-4">
          <AlertTriangle className="size-4" aria-hidden />
          <AlertDescription>{change.error ?? t(`failure.${data.lastFailure!}`)}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <div ref={settle}><Settle data={data} change={change} /></div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex flex-wrap gap-1" role="tablist" aria-label={t("views")}>
            {tabs.map((item) => (
              <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} onClick={() => setTab(item.key)}
                className={cn("inline-flex items-center gap-2 rounded-control px-3 py-1.5 text-sm text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  tab === item.key ? "bg-card font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--border)]" : "hover:text-foreground")}>
                {item.label}
                {item.count !== null ? <b className="font-semibold tabular-nums text-foreground">{item.count}</b> : null}
                {item.spark ? <Spark /> : null}
              </button>
            ))}
          </div>
          {tab === "people" ? (
            <div className="ms-auto flex items-center gap-2">
              <Segmented value={view} onChange={setView} label={t("peopleView")} size="sm"
                options={[
                  { value: "teams", label: t("byTeam"), icon: <LayoutGrid className="size-3.5" aria-hidden /> },
                  { value: "table", label: t("asTable"), icon: <List className="size-3.5" aria-hidden /> },
                ]} />
              <div className="relative w-60">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("find")} aria-label={t("find")} className="h-9 bg-card ps-9" />
              </div>
            </div>
          ) : null}
        </div>

        {tab === "people" ? (
          people.length === 0 ? <Empty>{search.trim() ? t("noneFound", { name: search.trim() }) : t("noPeople")}</Empty>
            : view === "teams" ? <ByTeam data={data} people={people} searching={search.trim().length > 0} /> : <PeopleTable data={data} people={people} />
        ) : null}
        {tab === "units" ? <section className="overflow-x-auto rounded-surface bg-card"><UnitsTree data={data} /></section> : null}
        {tab === "jobs" ? <JobsGrid data={data} change={change} /> : null}
        {tab === "changed" ? <Changed data={data} change={change} /> : null}
      </div>
    </PageContainer>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-surface bg-card px-[1.375rem] py-10 text-center type-body text-muted-foreground">{children}</p>;
}

// ---------- things to settle ----------

/** What a check asks, what each choice does, and who it's about, in words. */
function useCheckWords(data: CompanyImportDto) {
  const t = useTranslations("companyImport.check");
  const format = useFormatter();
  const day = (iso: string) => format.dateTime(new Date(`${iso}T00:00:00`), { day: "numeric", month: "short", year: "numeric" });
  const person = (key: string | null) => data.chart.people.find((item) => item.key === key);
  const unit = (key: string) => data.chart.units.find((item) => item.key === key)?.name ?? key;

  const title = (check: CheckDto): string => {
    const name = person(check.subject)?.name ?? check.title ?? "";
    switch (check.kind) {
      case "unitMissing": return check.count === 1
        ? t("unitMissing.one", { name, unit: check.title ?? "", file: check.detail ?? t("theFiles") })
        : t("unitMissing.many", { count: check.count, unit: check.title ?? "", file: check.detail ?? t("theFiles") });
      case "unitParent": return t("unitParent", { unit: check.title ?? "", value: check.detail ?? "" });
      case "managerMissing": return t("managerMissing", { name: check.title ?? "", value: check.detail ?? "" });
      case "twice": return t(`twice.${check.detail ?? "manager"}` as "twice.manager", { name: check.title ?? "" });
      case "sameJob": return t("sameJob", { titles: check.title ?? "" });
      case "managerLoop": return t("managerLoop", { names: check.title ?? "" });
      case "noStart": return check.count === 1 ? t("noStart.one", { name: check.title ?? "" }) : t("noStart.many", { count: check.count });
      case "noTitle": return check.count === 1 ? t("noTitle.one", { name: check.title ?? "" }) : t("noTitle.many", { count: check.count });
      case "notInFile": return t("notInFile", { name: check.title ?? "" });
      case "firstPersonStart": {
        const dates = { current: day(check.options.find((option) => option.key === "keep")?.label ?? ""), file: day(check.options.find((option) => option.key === "file")?.label ?? "") };
        return person(check.subject)?.you ? t("firstStart.you", dates) : t("firstStart.other", { name: check.title ?? "", ...dates });
      }
    }
  };

  const option = (check: CheckDto, key: string, text: string, from: string | null): string => {
    switch (check.kind) {
      case "firstPersonStart": return t(key === "keep" ? "option.keepStart" : "option.fileStart", { date: day(text) });
      case "unitMissing": return key === "add" ? t("option.addUnit", { name: text })
        : check.count === 1 ? t("option.putIn", { name: (person(check.subject)?.name ?? "").split(" ")[0] ?? "", unit: text }) : t("option.putThemIn", { unit: text });
      case "unitParent": return key === "root" ? t("option.underRoot", { company: data.companyName }) : t("option.under", { unit: unit(key) });
      case "managerMissing": return key === "none" ? t("option.noManager") : t("option.manager", { name: text });
      case "sameJob": return t(`option.${key === "merge" ? "merge" : "keep"}`);
      case "managerLoop": return t("option.cut", { name: text });
      case "noStart": return key === "out" ? t("option.leaveOut") : t("option.startOn", { date: day(text) });
      case "noTitle": return key === "out" ? t("option.leaveOut") : t("option.giveJob", { title: text });
      case "notInFile": return t(key === "end" ? "option.hasLeft" : "option.keepPerson");
      case "twice": return from ? t("option.fromFile", { value: text, file: from }) : text;
    }
  };

  return { title, option, person };
}

/**
 * Things to settle (D-128): one card, every item in it as a short list, the current one open with its choices
 * (Fusion's suggestion first, with the sparkle). A settled one folds to a line with Change, and only its chosen
 * option stays (B-366).
 */
export function Settle({ data, change }: { data: CompanyImportDto; change: Change }) {
  const t = useTranslations("companyImport.settle");
  const words = useCheckWords(data);
  const [picked, setPicked] = useState<string | null>(null);
  const checks = data.checks;
  const open = checks.filter((check) => check.answer === null);
  if (checks.length === 0) return null;
  // The one in view: the one the person picked (an open one, or a settled one they're changing), else the first open.
  const current = checks.find((check) => check.key === picked) ?? open[0] ?? null;
  const answer = (check: CheckDto, value: string) => {
    setPicked(null);
    void change.run("answer", (api, version) => api.answer(data.id, version, check.key, value));
  };

  const mark = (check: CheckDto, size: "lg" | "xs") => {
    const subject = words.person(check.subject);
    if (subject) return <PersonAvatar name={subject.name} size={size} />;
    const Icon = check.kind === "sameJob" ? Briefcase : Building2;
    return (
      <span className={cn("grid shrink-0 place-items-center rounded-full bg-inlay text-muted-foreground", size === "lg" ? "size-11" : "size-6")}>
        <Icon className={size === "lg" ? "size-5" : "size-3.5"} aria-hidden />
      </span>
    );
  };

  return (
    <section className={cn("grid gap-3 rounded-surface bg-card px-[1.375rem]", open.length > 0 ? "py-5 shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--primary)_45%,transparent)]" : "py-3.5")} aria-label={t("label")}>
      {open.length > 0 ? (
        <div className="flex items-center gap-3">
          <span className="type-eyebrow text-primary-ink">{t("left", { count: open.length })}</span>
          <span className="ms-auto type-meta tabular-nums text-muted-foreground">{t("settled", { done: checks.length - open.length, total: checks.length })}</span>
        </div>
      ) : null}

      {current ? (
        <div className="grid gap-3">
          <div className="flex items-center gap-3.5">
            {mark(current, "lg")}
            <p className="font-editorial text-[1.3125rem] font-medium leading-tight text-foreground">{words.title(current)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[...current.options].sort((a, b) => Number(b.lean) - Number(a.lean)).map((option) => {
              const chosen = current.answer === option.key;
              return (
                <Button key={option.key} variant={(current.answer === null ? option.lean : chosen) ? "default" : "outline"} size="lg"
                  disabled={change.pending !== null} onClick={() => (chosen ? setPicked(null) : answer(current, option.key))}>
                  {option.lean ? <Spark className={(current.answer === null ? option.lean : chosen) ? "text-primary-foreground" : undefined} /> : null}
                  {words.option(current, option.key, option.label, option.from)}
                </Button>
              );
            })}
          </div>
        </div>
      ) : null}

      {checks.length > (current ? 1 : 0) ? (
        <ul className={cn("grid max-h-64 overflow-y-auto", current && "border-t border-border pt-1.5")}>
          {checks.filter((check) => check.key !== current?.key).map((check) => {
            const chosen = check.options.find((option) => option.key === check.answer);
            return (
              <li key={check.key} className="flex min-h-9 items-center gap-2.5 type-body">
                {check.answer === null ? mark(check, "xs") : <Check className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
                {check.answer === null ? (
                  <button type="button" onClick={() => setPicked(check.key)} className="min-w-0 truncate text-start font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:underline">
                    {words.title(check)}
                  </button>
                ) : (
                  <span className="min-w-0 truncate text-muted-foreground">
                    {words.title(check)} <b className="font-medium text-foreground">· {chosen ? words.option(check, chosen.key, chosen.label, chosen.from) : ""}</b>
                  </span>
                )}
                {check.answer !== null ? (
                  <Button variant="ghost" size="sm" className="ms-auto" onClick={() => setPicked(check.key)} disabled={change.pending !== null}
                    aria-label={t("changeOne", { what: words.title(check) })}>
                    {t("change")}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

// ---------- people ----------

/** "Since 7 Feb 2022" for a start in the past, "Starts Tue 1 Dec" for one ahead. */
function useStartWords() {
  const t = useTranslations("companyImport.chart");
  const format = useFormatter();
  const today = new Date().toISOString().slice(0, 10);
  return (iso: string) => {
    const ahead = iso > today;
    const date = new Date(`${iso}T00:00:00`);
    return {
      ahead,
      text: ahead ? t("starts", { date: format.dateTime(date, { weekday: "short", day: "numeric", month: "short" }) })
        : t("since", { date: format.dateTime(date, { day: "numeric", month: "short", year: "numeric" }) }),
    };
  };
}

/** People by team (D-127): one band per unit under the top of the company, its lead and faces; open, everyone in it. */
function ByTeam({ data, people, searching }: { data: CompanyImportDto; people: ChartPersonDto[]; searching: boolean }) {
  const t = useTranslations("companyImport.chart");
  const start = useStartWords();
  const teams = useMemo(() => {
    const units = new Map(data.chart.units.map((unit) => [unit.key, unit]));
    const top = (key: string): ChartUnitDto | undefined => {
      let at = units.get(key);
      for (let depth = 0; at && depth < 64; depth++) {
        const up = at.parentKey ? units.get(at.parentKey) : undefined;
        if (!up || up.key === data.chart.rootKey || at.key === data.chart.rootKey) break;
        at = up;
      }
      return at;
    };
    const groups = new Map<string, { unit: ChartUnitDto | undefined; people: ChartPersonDto[] }>();
    for (const person of people) {
      const unit = top(person.unitKey);
      const key = unit?.key ?? "";
      if (!groups.has(key)) groups.set(key, { unit, people: [] });
      groups.get(key)!.people.push(person);
    }
    const order = new Map(data.chart.units.map((unit, i) => [unit.key, i]));
    return [...groups.entries()].map(([key, group]) => ({ key, ...group })).sort((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0));
  }, [data.chart.rootKey, data.chart.units, people]);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [whole, setWhole] = useState<Record<string, boolean>>({});

  return (
    <section className="rounded-surface bg-card px-[1.375rem] py-2">
      {teams.map((team, i) => {
        const open = toggled[team.key] ?? (searching || i === 0);
        const Chevron = open ? ChevronDown : ChevronRight;
        const head = team.unit?.headName ?? null;
        const shown = whole[team.key] || searching ? team.people : team.people.slice(0, TEAM_LIMIT);
        return (
          <div key={team.key} className="border-b border-border last:border-b-0">
            <button type="button" aria-expanded={open} onClick={() => setToggled({ ...toggled, [team.key]: !open })}
              className="grid h-[3.125rem] w-full grid-cols-[15.625rem_14.375rem_minmax(0,1fr)_3.75rem] items-center gap-[1.125rem] text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="flex min-w-0 items-center gap-2">
                <Chevron className="size-4 shrink-0 text-muted-foreground rtl:-scale-x-100" aria-hidden />
                <span className="truncate font-editorial text-base font-medium text-foreground">{team.unit?.name ?? data.companyName}</span>
              </span>
              <span className="flex min-w-0 items-center gap-2 type-meta text-foreground">
                {head ? <><PersonAvatar name={head} size="xs" /><span className="truncate">{head}</span></> : null}
              </span>
              <span>{open ? null : <Faces names={team.people.slice(0, 4).map((person) => person.name)} />}</span>
              <span className="text-end tabular-nums text-muted-foreground">{team.people.length}</span>
            </button>
            {open ? (
              <div className="grid grid-cols-2 gap-2.5 pb-4 pt-1 lg:grid-cols-4">
                {shown.map((person) => {
                  const starts = start(person.start);
                  return (
                    <div key={person.key} className={cn("flex min-w-0 items-center gap-2.5 rounded-inset bg-inlay px-3 py-2.5",
                      person.checks.length > 0 && "bg-transparent shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--primary)_55%,transparent)]")}>
                      <PersonAvatar name={person.name} size="sm" />
                      <span className="grid min-w-0">
                        <b className="truncate text-[0.8125rem] font-semibold text-foreground">{person.name}</b>
                        <small className="truncate text-xs text-muted-foreground">{starts.ahead ? `${person.title} · ${starts.text}` : person.title}</small>
                      </span>
                    </div>
                  );
                })}
                {shown.length < team.people.length ? (
                  <button type="button" onClick={() => setWhole({ ...whole, [team.key]: true })}
                    className="rounded-inset px-3 py-2.5 text-start type-label text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {t("showAll", { count: team.people.length })}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

/** The one table of everyone: the same list, second view. */
function PeopleTable({ data, people }: { data: CompanyImportDto; people: ChartPersonDto[] }) {
  const t = useTranslations("companyImport.chart");
  const start = useStartWords();
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(people.length / PAGE));
  const at = Math.min(page, pages - 1);
  const rows = people.slice(at * PAGE, at * PAGE + PAGE);
  const names = useMemo(() => new Map(data.chart.people.map((person) => [person.key, person.name])), [data.chart.people]);
  const grid = "grid grid-cols-[15.625rem_minmax(0,1fr)_11.875rem_13.125rem_9.375rem] items-center gap-4";
  return (
    <section className="rounded-surface bg-card px-[1.375rem] pb-1 pt-1.5" role="table" aria-label={t("tab.people")}>
      <div role="row" className={cn(grid, "h-10 text-[0.78125rem] text-muted-foreground")}>
        {(["person", "job", "unit", "manager", "start"] as const).map((column) => <span key={column} role="columnheader">{t(`column.${column}`)}</span>)}
      </div>
      {rows.map((person) => {
        const starts = start(person.start);
        const manager = person.managerKey ? names.get(person.managerKey) : null;
        return (
          <div key={person.key} role="row" className={cn(grid, "h-12 border-t border-border text-[0.84375rem]")}>
            <span role="cell" className="flex min-w-0 items-center gap-2.5"><PersonAvatar name={person.name} size="sm" className="size-7" /><b className="truncate font-semibold text-foreground">{person.name}</b></span>
            <span role="cell" className="truncate text-foreground">{person.title}</span>
            <span role="cell" className="truncate text-foreground">
              {person.checks.length > 0 ? <span className="rounded-full bg-primary-tint px-2.5 py-1 type-meta-strong text-primary-ink">{t("toSettle")}</span> : person.unit}
            </span>
            <span role="cell" className="flex min-w-0 items-center gap-2 type-meta text-foreground">
              {manager ? <><PersonAvatar name={manager} size="xs" /><span className="truncate">{manager}</span></> : null}
            </span>
            <span role="cell" className={starts.ahead ? "text-foreground" : "text-muted-foreground"}>{starts.text}</span>
          </div>
        );
      })}
      <div className="flex h-[2.875rem] items-center gap-2 border-t border-border type-meta tabular-nums text-muted-foreground">
        {t("range", { from: at * PAGE + 1, to: at * PAGE + rows.length, count: people.length })}
        <span className="ms-auto flex gap-1.5">
          <Button variant="outline" size="icon-sm" onClick={() => setPage(at - 1)} disabled={at === 0} aria-label={t("previous")}><ChevronLeft className="size-3.5 rtl:rotate-180" aria-hidden /></Button>
          <Button variant="outline" size="icon-sm" onClick={() => setPage(at + 1)} disabled={at >= pages - 1} aria-label={t("next")}><ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden /></Button>
        </span>
      </div>
    </section>
  );
}

// ---------- changed ----------

/** What the files change on what Fusion has, and what the person changed in words instead of the files. */
function Changed({ data, change }: { data: CompanyImportDto; change: Change }) {
  const t = useTranslations("companyImport.again");
  const again = data.again;
  const groups: { title: string; items: AgainChangeDto[]; icon?: ReactNode }[] = again ? [
    { title: t("people"), items: again.changed },
    { title: t("units"), items: again.units, icon: <Building2 className="size-4" aria-hidden /> },
    { title: t("jobs"), items: again.jobs, icon: <Briefcase className="size-4" aria-hidden /> },
  ].filter((group) => group.items.length > 0) : [];
  return (
    <div className="grid gap-5">
      {groups.length > 0 ? (
        <section className="rounded-surface bg-card px-[1.375rem] py-2">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="flex items-center gap-2.5 pb-1 pt-3 type-section-title text-foreground">
                {group.title} <span className="type-meta tabular-nums text-muted-foreground">{group.items.length}</span>
              </p>
              {group.items.map((item) => (
                <div key={item.key} className="flex items-center gap-3.5 border-t border-border py-3">
                  {group.icon ? <span className="grid size-9 shrink-0 place-items-center rounded-full bg-inlay text-muted-foreground">{group.icon}</span> : <PersonAvatar name={item.name} size="md" />}
                  <div className="grid min-w-0 gap-0.5">
                    <p className="type-label text-foreground">{item.name}</p>
                    <Changes changes={item.changes} />
                  </div>
                </div>
              ))}
            </div>
          ))}
          {again && again.unchanged > 0 ? <p className="border-t border-border py-3 type-meta text-muted-foreground">{t("unchangedCount", { count: again.unchanged })}</p> : null}
        </section>
      ) : again ? <Empty>{t("nothing")}</Empty> : null}
      <SayIt data={data} change={change} />
    </div>
  );
}

/** "Job Product Manager → Senior Product Manager": what Fusion has, struck, then what the file says. */
function Changes({ changes }: { changes: ImportChangeDto[] }) {
  const t = useTranslations("companyImport.again");
  const format = useFormatter();
  const value = (item: ImportChangeDto, text: string | null) => item.field === "startDate" && text
    ? format.dateTime(new Date(`${text}T00:00:00`), { day: "numeric", month: "short", year: "numeric" })
    : text ?? t("none");
  return (
    <span className="grid gap-0.5 type-meta text-muted-foreground">
      {changes.map((item) => (
        <span key={item.field} className="inline-flex flex-wrap items-center gap-1.5">
          <span>{t(`field.${item.field}` as "field.unit")}</span>
          {item.from ? <s>{value(item, item.from)}</s> : null}
          <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
          <b className="font-medium text-foreground">{value(item, item.to)}</b>
        </span>
      ))}
    </span>
  );
}

/** Something else wrong, said in a sentence. Fusion shows how it read it; the person applies it or not. */
function SayIt({ data, change }: { data: CompanyImportDto; change: Change }) {
  const t = useTranslations("companyImport.say");
  const label = useFieldLabel();
  const api = useImportApi();
  const [text, setText] = useState("");
  const [said, setSaid] = useState<CompanyImportSaidDto | null>(null);
  const [missed, setMissed] = useState(false);
  const [reading, setReading] = useState(false);
  const example = useMemo(() => {
    const person = data.chart.people.find((item) => item.managerKey);
    const other = data.chart.people.find((item) => item.key !== person?.key && item.key !== person?.managerKey && item.directCount > 0);
    return person && other ? t("example", { name: person.name.split(" ")[0]!, manager: other.name.split(" ")[0]! }) : t("exampleFallback");
  }, [data.chart.people, t]);

  const read = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    setReading(true);
    try {
      const result = await api.say(data.id, text.trim());
      setSaid(result);
      setMissed(result === null);
    } finally {
      setReading(false);
    }
  };
  const apply = async () => {
    if (!said) return;
    const next = await change.run("fix", (client, version) => client.addFix(data.id, version, { personKey: said.personKey, field: said.field, value: said.value, text: text.trim() }));
    if (next) {
      setSaid(null);
      setText("");
    }
  };
  const shown = (value: string | null) => (value === "none" ? t("noManager") : value ?? t("nothing"));

  return (
    <section className="grid gap-3 rounded-surface bg-card px-[1.375rem] py-5">
      <form onSubmit={(event) => void read(event)} className="grid gap-2.5">
        <label htmlFor="import-say" className="type-section-title text-foreground">{t("label")}</label>
        <div className="flex max-w-xl gap-2">
          <Input id="import-say" value={text} maxLength={200} autoComplete="off" placeholder={example}
            onChange={(event) => {
              setText(event.target.value);
              setMissed(false);
              setSaid(null);
            }} />
          <Button writes type="submit" variant="outline" disabled={reading || !text.trim()}>{t("show")}</Button>
        </div>
      </form>
      {missed ? <p className="type-meta text-muted-foreground">{t("notUnderstood")}</p> : null}
      {said ? (
        <div className="grid max-w-xl gap-2.5 rounded-inset bg-inlay p-3.5 animate-in fade-in-0">
          <div className="flex items-center gap-2">
            <PersonAvatar name={said.personName} size="xs" />
            <b className="type-label">{said.personName}</b>
          </div>
          <p className="flex flex-wrap items-center gap-2 type-body">
            <span className="text-muted-foreground">{label(said.field)}</span>
            {said.from ? <s className="text-muted-foreground">{shown(said.from)}</s> : null}
            <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
            <b>{shown(said.to)}</b>
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSaid(null)}>{t("notThat")}</Button>
            <Button size="sm" onClick={() => void apply()} disabled={change.pending !== null}>{t("apply")}</Button>
          </div>
        </div>
      ) : null}
      {data.fixes.length > 0 ? (
        <ul className="grid border-t border-border pt-1.5">
          {data.fixes.map((fix) => (
            <li key={fix.id} className="flex min-h-10 items-center gap-2.5 type-body">
              <PersonAvatar name={fix.personName} size="xs" />
              <span className="min-w-0 flex-1">
                <b className="type-label">{fix.personName}</b>
                <span className="text-muted-foreground"> · {label(fix.field)}: </span>
                {fix.from ? <s className="text-muted-foreground">{shown(fix.from)}</s> : null} {shown(fix.to)}
              </span>
              <Button variant="ghost" size="sm" disabled={change.pending !== null}
                onClick={() => void change.run("unfix", (client, version) => client.removeFix(data.id, version, fix.id))}>
                {t("undo")}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
