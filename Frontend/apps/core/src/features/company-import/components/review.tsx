"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { Alert, AlertDescription, Button, DatePicker, Input, PersonAvatar, Spinner } from "@repo/ds";
import { PageContainer, ProgressSegments } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import type { AgainChangeDto, CheckDto, CompanyImportDto, CompanyImportSaidDto } from "@repo/api";
import { AlertTriangle, ArrowRight, Briefcase, Building2, Check, ChevronLeft } from "@repo/ds/icons";
import { useImportApi, useImportChange } from "../api/use-company-import";
import { ImportHeader, Spark, useFieldLabel } from "./import-parts";
import { JobsGrid } from "./chart-views";
import { ImportUnits } from "./import-units";
import { importHref } from "./import-skeleton";
import { useCheckWords } from "./check-words";
import { Changes, ImportChart } from "./import-chart";

type Tab = "people" | "units" | "jobs" | "changed";
type Change = ReturnType<typeof useImportChange>;

/**
 * Before they come in (D-127, D-128, B-602): what the files make, before it comes in, as the org chart will show it.
 * Questions sit on the cards they're about and in the dock that opens the checklist; units, jobs and what changed are
 * the chart's other views; the button names what comes in.
 */
export function Review({ data }: { data: CompanyImportDto }) {
  const t = useTranslations("companyImport.chart");
  const format = useFormatter();
  const router = useRouter();
  const change = useImportChange(data.id);
  const [tab, setTab] = useState<Tab>("people");
  const [ask, setAsk] = useState(0);
  const left = data.checks.filter((check) => check.answer === null).length;
  const again = data.again;
  // Importing again: the company had more than its administrator before these files.
  const reimport = again !== null && again.unchanged + again.changed.length > 1;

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
    { key: "people", label: t("tab.people"), count: data.counts.people },
    { key: "units", label: t("tab.units"), count: data.chart.units.length },
    { key: "jobs", label: t("tab.jobs"), count: data.counts.jobs, spark: data.chart.jobs.some((job) => job.familySuggested) },
    { key: "changed", label: t("tab.changed"), count: changedCount > 0 ? changedCount : null },
  ];
  const views = (
    <div className="flex h-10 items-center gap-0.5 rounded-control border bg-popover p-1 shadow-overlay" role="tablist" aria-label={t("views")}>
      {tabs.map((item) => (
        <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} onClick={() => setTab(item.key)}
          className={cn("inline-flex h-full items-center gap-1.5 rounded-control-sm px-2.5 text-sm text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            tab === item.key ? "bg-inlay font-semibold text-foreground" : "hover:text-foreground")}>
          {item.label}
          {item.count !== null ? <span className="tabular-nums text-muted-foreground">{item.count}</span> : null}
          {item.spark ? <Spark /> : null}
        </button>
      ))}
    </div>
  );

  return (
    <PageContainer width="wide" className="pb-8">
      <ImportHeader
        title={t("title", { company: data.companyName })}
        under={reimport && again ? (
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
            <Button variant="ghost" size="lg" className="text-muted-foreground" asChild><Link href={`/import/${data.id}`}><ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />{t("back")}</Link></Button>
            {left > 0 ? (
              <Button variant="outline" size="lg" onClick={() => { setTab("people"); setAsk(ask + 1); }}>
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

      {tab === "people" ? (
        <ImportChart data={data} change={change} settle={<Settle data={data} change={change} />} views={views} ask={ask} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <div className="justify-self-start">{views}</div>
          {tab === "units" ? <ImportUnits data={data} /> : null}
          {tab === "jobs" ? <JobsGrid data={data} change={change} /> : null}
          {tab === "changed" ? <Changed data={data} change={change} /> : null}
        </div>
      )}
    </PageContainer>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-surface bg-card px-[1.375rem] py-10 text-center type-body text-muted-foreground">{children}</p>;
}

// ---------- things to settle ----------

/**
 * Before they come in (D-128, B-601): every check as one row of the same kind, done or not: who or what it's about,
 * the question in plain words, its answers as buttons (Fusion's suggestion first, with the sparkle). A done row goes
 * quiet with its answer and Change, which opens its answers again.
 */
export function Settle({ data, change }: { data: CompanyImportDto; change: Change }) {
  const t = useTranslations("companyImport.settle");
  const words = useCheckWords(data);
  const [reopened, setReopened] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const checks = data.checks;
  if (checks.length === 0) return null;
  const done = checks.filter((check) => check.answer !== null).length;
  const answer = async (check: CheckDto, value: string) => {
    setReopened(null);
    setSending(`${check.key}|${value}`);
    await change.run("answer", (api, version) => api.answer(data.id, version, check.key, value));
    setSending(null);
  };
  // Open rows first, in the files' order; done ones after.
  const ordered = [...checks].sort((a, b) => Number(a.answer !== null) - Number(b.answer !== null));

  const mark = (check: CheckDto) => {
    const name = words.person(check.subject)?.name ?? (check.count === 1 && PERSON_KINDS.has(check.kind) ? check.title : null);
    if (name) return <PersonAvatar name={name} size="md" />;
    const Icon = check.kind === "sameJob" || check.kind === "noTitle" ? Briefcase : Building2;
    return <span className="grid size-9 shrink-0 place-items-center rounded-full bg-inlay text-muted-foreground"><Icon className="size-4" aria-hidden /></span>;
  };

  return (
    <section className={cn("grid gap-1 rounded-surface bg-card px-[1.375rem] pt-5 pb-2", done < checks.length && "shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--primary)_45%,transparent)]")}
      aria-labelledby="settle-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="settle-title" className="type-section-title text-foreground">{t("title")}</h2>
        <ProgressSegments done={done} total={checks.length} label={t("done", { done, total: checks.length })} />
      </div>
      <ul className="grid">
        {ordered.map((check) => {
          const open = check.answer === null || reopened === check.key;
          const chosen = check.options.find((option) => option.key === check.answer);
          const titles = check.kind === "sameJob" ? (check.title ?? "").split(" · ") : [];
          return (
            <li key={check.key} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2.5 border-t border-border py-3.5 first:border-t-0 md:grid-cols-[auto_minmax(0,1fr)_auto]">
              {open ? mark(check) : <span className="grid size-9 place-items-center"><Check className="size-4 text-success" aria-hidden /></span>}
              <div className="grid min-w-0 gap-1">
                <p className={cn("type-label", open ? "font-semibold text-foreground" : "text-muted-foreground")}>
                  {words.title(check)}
                  {!open && chosen ? <b className="font-medium text-foreground"> · {words.option(check, chosen.key, chosen.label, chosen.from)}</b> : null}
                </p>
                {open && titles.length > 1 ? (
                  <span className="flex flex-wrap gap-1.5">
                    {titles.map((title) => <span key={title} className="rounded-full bg-inlay px-2.5 py-0.5 type-meta text-foreground">{title}</span>)}
                  </span>
                ) : open && words.person(check.subject) ? (
                  <span className="type-meta text-muted-foreground">{[words.person(check.subject)!.title, words.person(check.subject)!.unit].filter(Boolean).join(" · ")}</span>
                ) : null}
              </div>
              {open ? (
                <div className="col-span-2 flex flex-wrap gap-2 md:col-span-1 md:justify-end">
                  {[...check.options].sort((a, b) => Number(b.lean) - Number(a.lean)).map((option) => (
                    <Button key={option.key} size="sm" variant={(check.answer === null ? option.lean : option.key === check.answer) ? "default" : "outline"}
                      disabled={change.pending !== null} onClick={() => (option.key === check.answer ? setReopened(null) : void answer(check, option.key))}>
                      {sending === `${check.key}|${option.key}` ? <Spinner className="size-3.5" /> : option.lean ? <Spark className={(check.answer === null ? option.lean : option.key === check.answer) ? "text-primary-foreground" : undefined} /> : null}
                      {words.option(check, option.key, option.label, option.from)}
                    </Button>
                  ))}
                </div>
              ) : (
                <Button variant="ghost" size="sm" className="col-span-2 justify-self-start text-muted-foreground md:col-span-1 md:justify-self-end"
                  onClick={() => setReopened(check.key)} disabled={change.pending !== null} aria-label={t("changeOne", { what: words.title(check) })}>
                  {t("change")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Checks about one person, named in the check's title when the chart has no key for them. */
const PERSON_KINDS = new Set<CheckDto["kind"]>(["noStart", "noTitle", "notInFile", "unitMissing"]);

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
