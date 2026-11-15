"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Alert, AlertDescription, AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger, Button, PersonAvatar, Popover, PopoverContent, PopoverTrigger, Tooltip, TooltipContent,
  TooltipTrigger,
} from "@repo/ds";
import { PageContainer } from "@repo/ds/shell";
import { useQueryClient } from "@tanstack/react-query";
import {
  checkImportFiles, CORE_IMPORT_MAX_FILES, coreImportQueryKeys,
  type ColumnQuestionDto, type CompanyImportDto, type CompanyImportFactDto, type CompanyImportField, type CompanyImportFileDto, type CompanyImportKind,
  type CompanyImportSheetDto,
} from "@repo/api";
import { AlertTriangle, ArrowRight, Building2, Check, ChevronDown, FileX, RotateCcw, Users, X } from "@repo/ds/icons";
import { cn } from "@repo/ds/lib/utils";
import { useImportChange } from "../api/use-company-import";
import { DropZone } from "./import-drop";
import { Faces, FileIcon, ImportHeader, Spark } from "./import-parts";
import { importHref } from "./import-skeleton";
import { SheetView } from "./sheet-view";

type Change = ReturnType<typeof useImportChange>;
type Tab = { file: CompanyImportFileDto; sheet: CompanyImportSheetDto; id: string };

/**
 * What Fusion understood (D-126): the file read in place, one sheet at a time, then how the files fit together.
 * One action: what's left to answer, then on to Review.
 */
export function Understood({ data }: { data: CompanyImportDto }) {
  const t = useTranslations("companyImport.understood");
  const tFiles = useTranslations("companyImport.fileProblem");
  const router = useRouter();
  const queryClient = useQueryClient();
  const change = useImportChange(data.id);
  const [problem, setProblem] = useState<string | null>(null);

  const tabs: Tab[] = data.files.flatMap((file) =>
    file.sheets.filter((sheet) => sheet.kind !== "Unknown").map((sheet) => ({ file, sheet, id: `${file.id}|${sheet.name}` })));
  const open = data.questions.filter((question) => question.answer === null);
  const first = open[0];
  const [picked, setPicked] = useState<string | null>(null);
  // The question in view opens on its column; it shows itself until the person looks elsewhere.
  const [asked, setAsked] = useState<string | null | undefined>(undefined);
  const firstTab = first ? tabs.find((tab) => tab.file.id === first.fileId && tab.sheet.name === first.sheet) : undefined;
  const tab = tabs.find((item) => item.id === picked) ?? firstTab ?? tabs[0];
  const shown = asked === undefined ? (first && first.index >= 0 ? first.key : null) : asked;

  const addFiles = (files: File[]) => {
    if (files.length === 0) return;
    const bad = data.files.length + files.length > CORE_IMPORT_MAX_FILES ? { problem: "many" as const, name: "" } : checkImportFiles(files);
    setProblem(bad ? tFiles(bad.problem, { name: bad.name ?? "", max: CORE_IMPORT_MAX_FILES }) : null);
    if (!bad) void change.run("files", (api, version) => api.addFiles(data.id, version, files));
  };
  const startOver = async () => {
    const done = await change.run("discard", (api, version) => api.discard(data.id, version));
    if (done) {
      await queryClient.invalidateQueries({ queryKey: coreImportQueryKeys.active() });
      router.replace("/import");
    }
  };
  const toQuestion = () => {
    if (!first) return;
    setPicked(firstTab?.id ?? null);
    setAsked(first.key);
  };
  const remove = (file: CompanyImportFileDto) => void change.run("remove", (api, version) => api.removeFile(data.id, version, file.id));
  const replace = async (file: CompanyImportFileDto, files: File[]) => {
    if (await change.run("files", (api, version) => api.addFiles(data.id, version, files)))
      await change.run("remove", (api, version) => api.removeFile(data.id, version, file.id));
  };

  const people = data.counts.people;
  const units = data.counts.units;

  return (
    <PageContainer width="wide" className="pb-12">
      <ImportHeader
        title={t("title", { count: data.files.length })}
        actions={
          <>
            {data.files.length < CORE_IMPORT_MAX_FILES ? <DropZone slim onFiles={addFiles} disabled={change.pending !== null} /> : null}
            <AlertDialog>
              <Tooltip>
                <TooltipTrigger asChild>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="icon-lg" aria-label={t("startOver")}><RotateCcw className="size-4" aria-hidden /></Button>
                  </AlertDialogTrigger>
                </TooltipTrigger>
                <TooltipContent>{t("startOver")}</TooltipContent>
              </Tooltip>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("startOverTitle")}</AlertDialogTitle>
                  <AlertDialogDescription>{t("startOverBody")}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("keep")}</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void startOver()}>{t("startOver")}</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            {open.length > 0 ? (
              <Button variant="outline" size="lg" onClick={toQuestion}>
                {t("questionsLeft", { count: open.length })} <ChevronDown className="size-4" aria-hidden />
              </Button>
            ) : people + units > 0 ? (
              <Button size="lg" asChild>
                <Link href={importHref(data.id, "review")}>
                  {t("review", { people, units, both: people > 0 && units > 0 ? "yes" : "no" })} <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
                </Link>
              </Button>
            ) : null}
          </>
        }
      />
      {problem ?? change.error ? (
        <Alert variant="destructive" className="mb-4">
          <AlertTriangle className="size-4" aria-hidden />
          <AlertDescription>{problem ?? change.error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        {tab ? (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="flex flex-wrap gap-1" role="tablist" aria-label={t("files")}>
                {tabs.map((item) => {
                  const on = item.id === tab.id;
                  const Icon = item.sheet.kind === "Units" ? Building2 : Users;
                  return (
                    <button key={item.id} type="button" role="tab" aria-selected={on} onClick={() => { setPicked(item.id); setAsked(null); }}
                      className={cn("inline-flex items-center gap-2 rounded-control px-3 py-1.5 text-sm text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        on ? "bg-card font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--border)]" : "hover:text-foreground")}>
                      <Icon className="size-4" aria-hidden />
                      {t(`kind.${item.sheet.kind}`)}
                      <span className="font-normal text-muted-foreground">{item.file.format === "csv" ? item.file.name : `${item.file.name} · ${item.sheet.name}`}</span>
                    </button>
                  );
                })}
              </div>
              <ComesIn data={data} tab={tab} />
              {data.files.length > 1 ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon-sm" onClick={() => remove(tab.file)} disabled={change.pending !== null} aria-label={t("removeFile", { name: tab.file.name })}>
                      <X className="size-4" aria-hidden />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t("removeFile", { name: tab.file.name })}</TooltipContent>
                </Tooltip>
              ) : null}
            </div>
            <SheetView key={tab.id} data={data} fileId={tab.file.id} sheet={tab.sheet} change={change} asked={shown} onAsked={setAsked} />
          </>
        ) : null}
        <Unread data={data} change={change} onRemove={data.files.length > 1 ? remove : undefined} onReplace={replace} />
        <Fits data={data} change={change} />
      </div>
    </PageContainer>
  );
}

/** How many come in from the sheet, and who stays out, said once where the rows are counted. */
function ComesIn({ data, tab }: { data: CompanyImportDto; tab: Tab }) {
  const t = useTranslations("companyImport.understood");
  const out = data.leftOut.filter((item) => item.fileName === tab.file.name && item.sheet === tab.sheet.name && item.kind !== "column" && item.kind !== "sheet");
  const names = out.flatMap((item) => item.names);
  return (
    <p className="ms-auto type-meta text-muted-foreground">
      {t(`comeIn.${tab.sheet.kind === "Units" ? "Units" : "People"}`, { count: tab.sheet.count })}
      {out.map((item) => (
        <span key={item.kind}> {t(`stayOut.${item.kind}` as "stayOut.left", { count: item.count, company: data.companyName })}</span>
      ))}
      {names.length > 0 ? (
        <>
          {" "}
          <Popover>
            <PopoverTrigger className="font-semibold text-foreground hover:underline focus-visible:outline-none focus-visible:underline">{t("seeThem")}</PopoverTrigger>
            <PopoverContent align="end" className="grid w-64 gap-2 rounded-inset p-3.5">
              {names.map((name, i) => (
                <span key={`${name}-${i}`} className="flex items-center gap-2 type-label text-foreground"><PersonAvatar name={name} size="xs" />{name}</span>
              ))}
              {out.reduce((sum, item) => sum + item.count, 0) > names.length ? (
                <span className="type-meta text-muted-foreground">{t("andMore", { count: out.reduce((sum, item) => sum + item.count, 0) - names.length })}</span>
              ) : null}
            </PopoverContent>
          </Popover>
        </>
      ) : null}
    </p>
  );
}

/** Files and sheets Fusion couldn't read as people or units: what's wrong and the one thing to do. */
function Unread({ data, change, onRemove, onReplace }: {
  data: CompanyImportDto; change: Change; onRemove?: (file: CompanyImportFileDto) => void; onReplace: (file: CompanyImportFileDto, files: File[]) => Promise<void>;
}) {
  const t = useTranslations("companyImport.understood");
  const tBad = useTranslations("companyImport.badFile");
  const bad = data.files.filter((file) => file.problem);
  const unknown = data.files.flatMap((file) => file.sheets.filter((sheet) => sheet.kind === "Unknown").map((sheet) => ({ file, sheet })));
  if (bad.length === 0 && unknown.length === 0) return null;
  return (
    <section className="rounded-surface bg-card px-[1.375rem] py-1.5">
      {bad.map((file) => (
        <div key={file.id} className="flex flex-wrap items-center gap-3 border-b border-border py-3 last:border-b-0">
          <FileX className={cn("size-4 shrink-0", file.sheets.length === 0 ? "text-destructive" : "text-warning")} aria-hidden />
          <p className="min-w-0 flex-1 type-body text-foreground"><b className="font-semibold">{file.name}</b> <span className="text-muted-foreground">· {tBad(file.problem!)}</span></p>
          {file.problem !== "format" ? <ReplaceFile disabled={change.pending !== null} onFiles={(files) => void onReplace(file, files)} /> : null}
          {onRemove ? <Button variant="ghost" size="sm" onClick={() => onRemove(file)} disabled={change.pending !== null}>{tBad("remove")}</Button> : null}
        </div>
      ))}
      {unknown.map(({ file, sheet }) => (
        <div key={`${file.id}|${sheet.name}`} className="flex flex-wrap items-center gap-3 border-b border-border py-3 last:border-b-0">
          <FileIcon format={file.format} className="shrink-0 text-muted-foreground" />
          <p className="min-w-0 flex-1 type-body text-foreground">
            {t.rich("unknownSheet", { sheet: sheet.name, count: sheet.rows, b: (chunks) => <b className="font-semibold">{chunks}</b> })}
          </p>
          {(["People", "Units"] as const).map((kind: CompanyImportKind) => (
            <Button key={kind} variant="outline" size="sm" disabled={change.pending !== null}
              onClick={() => void change.run("kind", (api, version) => api.answer(data.id, version, `kind|${file.id.replaceAll("-", "")}|${sheet.name}`, kind))}>
              {t(`readAs.${kind as "People" | "Units"}`)}
            </Button>
          ))}
        </div>
      ))}
    </section>
  );
}

function ReplaceFile({ disabled, onFiles }: { disabled: boolean; onFiles: (files: File[]) => void }) {
  const t = useTranslations("companyImport.badFile");
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => input.current?.click()} disabled={disabled}>{t("replace")}</Button>
      <input ref={input} type="file" accept=".csv,.xlsx" className="sr-only" tabIndex={-1} aria-hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) onFiles(files.slice(0, 1));
        }} />
    </>
  );
}

/** A file's own column name, as a chip. */
function Chip({ children }: { children: ReactNode }) {
  return <span className="type-code truncate rounded-detail bg-inlay px-2 py-0.5 text-xs text-foreground">{children}</span>;
}

/** One column pointing at another: "Reports to" finds "Emp No". */
function Wire() {
  return <span aria-hidden className="relative h-[1.5px] w-8 shrink-0 bg-input after:absolute after:-end-px after:-top-[3px] after:size-[7px] after:rounded-full after:bg-input" />;
}

const FOUND_BY: Record<string, CompanyImportField> = { number: "employeeNumber", reference: "personId", email: "workEmail", name: "fullName", head: "unitHead" };

/** How the files fit together: units, managers, jobs, the viewer, places, and what the person already answered. */
function Fits({ data, change }: { data: CompanyImportDto; change: Change }) {
  const t = useTranslations("companyImport.across");
  const tQuestion = useTranslations("companyImport.question");
  const tNone = useTranslations("companyImport.noManagers");
  const facts = new Map<string, CompanyImportFactDto>(data.facts.map((fact) => [fact.kind, fact]));
  const header = (kind: CompanyImportKind, ...fields: CompanyImportField[]) => {
    for (const field of fields)
      for (const file of data.files)
        for (const sheet of file.sheets)
          if (sheet.kind === kind) {
            const column = sheet.columns.find((item) => item.field === field);
            if (column?.header) return column.header;
          }
    return null;
  };
  const you = data.chart.people.find((person) => person.you);
  const answer = (question: ColumnQuestionDto, value: string | null) => void change.run("answer", (api, version) => api.answer(data.id, version, question.key, value));
  const rows: { key: string; lead: ReactNode; text: ReactNode; end?: ReactNode }[] = [];

  const units = facts.get("units");
  if (units) {
    const from = header("People", "unit");
    const to = header("Units", "unitCode", "unitName");
    rows.push({
      key: "units",
      lead: <>{from ? <Chip>{from}</Chip> : null}{from && to ? <Wire /> : null}{to ? <Chip>{to}</Chip> : null}</>,
      text: units.count === units.of ? t("unitsAll", { file: units.detail ?? "" }) : t("unitsBut", { file: units.detail ?? "", count: units.of - units.count }),
      end: units.count < units.of ? <span className="rounded-full bg-primary-tint px-2.5 py-1 type-meta-strong text-primary-ink">{t("inReview")}</span> : undefined,
    });
  }
  const fromPeople = facts.get("unitsFromPeople");
  if (fromPeople)
    rows.push({ key: "unitsFromPeople", lead: header("People", "unit") ? <Chip>{header("People", "unit")}</Chip> : null, text: t("unitsFromPeople", { count: fromPeople.count }), end: <Quiet>{t("unitsFromPeopleDetail", { company: data.companyName })}</Quiet> });
  const root = facts.get("rootAdded");
  if (root) rows.push({ key: "rootAdded", lead: header("Units", "parentUnit") ? <Chip>{header("Units", "parentUnit")}</Chip> : null, text: t("rootAdded", { count: root.count, company: root.detail ?? data.companyName }) });

  const managers = facts.get("managers");
  if (managers) {
    const from = header("People", "manager");
    const to = managers.detail ? header(managers.detail === "head" ? "Units" : "People", FOUND_BY[managers.detail] ?? "employeeNumber") : null;
    rows.push({
      key: "managers",
      lead: <>{from ? <Chip>{from}</Chip> : null}{from && to ? <Wire /> : null}{to ? <Chip>{to}</Chip> : null}</>,
      text: [t("managers", { count: managers.count, of: managers.of }),
        managers.names.length === 1 ? t("top", { name: managers.names[0]! }) : managers.names.length > 1 ? t("tops", { count: managers.of - managers.count }) : null].filter(Boolean).join(". "),
      end: managers.names.length > 0 ? <Faces names={managers.names} /> : undefined,
    });
  }
  const jobs = facts.get("jobs");
  if (jobs) {
    const title = header("People", "jobTitle");
    const suggested = data.chart.jobs.some((job) => job.familySuggested);
    rows.push({
      key: "jobs",
      lead: <>{suggested ? <Spark className="size-4" /> : null}{title ? <Chip>{title}</Chip> : null}</>,
      text: jobs.detail ? t("jobsFamilies", { titles: jobs.of, count: jobs.count, families: Number(jobs.detail) }) : t("jobs", { titles: jobs.of, count: jobs.count }),
      end: jobs.names.length > 0 ? <Quiet>{jobs.names.join(", ")}</Quiet> : undefined,
    });
  }
  if (you) rows.push({ key: "you", lead: <PersonAvatar name={you.name} size="xs" />, text: t("you", { name: you.name, row: you.from.split(" · ").at(-1) ?? "" }), end: <Quiet>{t("youDetail")}</Quiet> });
  const places = facts.get("places");
  if (places) rows.push({ key: "places", lead: header("People", "place") ? <Chip>{header("People", "place")}</Chip> : null, text: t("places", { count: places.count }), end: <Quiet>{places.names.slice(0, 6).join(", ")}</Quiet> });

  // What the person already answered that isn't a column's meaning stays here, with Change.
  for (const question of data.questions) {
    if (question.kind === "noManagers")
      rows.push({
        key: question.key,
        lead: question.answer !== null ? <Check className="size-4 text-muted-foreground" aria-hidden /> : null,
        text: question.answer !== null ? tNone("done") : tNone("title"),
        end: question.answer !== null
          ? <Button variant="ghost" size="sm" onClick={() => answer(question, null)} disabled={change.pending !== null}>{tQuestion("change")}</Button>
          : <Button variant="outline" size="sm" onClick={() => answer(question, "without")} disabled={change.pending !== null}>{tNone("without")}</Button>,
      });
    else if (question.kind === "dates" && question.answer !== null)
      rows.push({
        key: question.key,
        lead: <Chip>{question.header}</Chip>,
        text: tQuestion(question.answer === "mdy" ? "dates.monthFirstDone" : "dates.dayFirstDone", { header: question.header }),
        end: <Button variant="ghost" size="sm" onClick={() => answer(question, null)} disabled={change.pending !== null}>{tQuestion("change")}</Button>,
      });
  }

  if (rows.length === 0) return null;
  return (
    <section className="rounded-surface bg-card px-[1.375rem] py-1.5" aria-label={t("title")}>
      {rows.map((row) => (
        <div key={row.key} className="flex min-h-[2.875rem] items-center gap-2.5 border-b border-border py-2 last:border-b-0">
          <span className="flex w-[14.375rem] shrink-0 items-center gap-2">{row.lead}</span>
          <span className="min-w-0 flex-1 text-sm text-foreground">{row.text}</span>
          {row.end}
        </div>
      ))}
    </section>
  );
}

function Quiet({ children }: { children: ReactNode }) {
  return <span className="max-w-[26rem] truncate type-meta text-muted-foreground">{children}</span>;
}
