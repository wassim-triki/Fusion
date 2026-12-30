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
  type ColumnQuestionDto, type CompanyImportDto, type CompanyImportFileDto, type CompanyImportKind,
  type CompanyImportSheetDto,
} from "@repo/api";
import { AlertTriangle, ArrowRight, Building2, Check, ChevronDown, FileX, RotateCcw, Users, X } from "@repo/ds/icons";
import { cn } from "@repo/ds/lib/utils";
import { useImportChange } from "../api/use-company-import";
import { DropZone } from "./import-drop";
import { FitsFlow } from "./fits-flow";
import { Faces, FileIcon, ImportHeader } from "./import-parts";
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
  const remove = (file: CompanyImportFileDto) => void change.run(`remove|${file.id}`, (api, version) => api.removeFile(data.id, version, file.id));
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
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="lg" className="text-muted-foreground"><RotateCcw className="size-4" aria-hidden />{t("startOver")}</Button>
              </AlertDialogTrigger>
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
          <SheetView key={tab.id} data={data} fileId={tab.file.id} sheet={tab.sheet} change={change} asked={shown} onAsked={setAsked}
            foot={<StaysOut data={data} tab={tab} />}
            head={
              // The file as the table's own tab strip, the spreadsheet way: each file, its sheets, then another file (B-603).
              <div className="mb-1 flex flex-wrap items-center gap-1.5 border-b border-border pb-3" role="tablist" aria-label={t("files")}>
                {data.files.filter((file) => tabs.some((item) => item.file.id === file.id)).map((file, i) => (
                  <div key={file.id} className="flex flex-wrap items-center gap-1">
                    {i > 0 ? <span aria-hidden className="mx-2 h-5 w-px bg-border" /> : null}
                    <span className="inline-flex items-center gap-2 pe-2 type-label font-semibold text-foreground">
                      <span className="grid size-7 place-items-center rounded-detail bg-success-subtle text-success"><FileIcon format={file.format} /></span>
                      {file.name}
                      {data.files.length > 1 ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={() => remove(file)} pending={change.pending === `remove|${file.id}`} disabled={change.pending !== null} aria-label={t("removeFile", { name: file.name })}>
                              <X className="size-3.5" aria-hidden />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>{t("removeFile", { name: file.name })}</TooltipContent>
                        </Tooltip>
                      ) : null}
                    </span>
                    {tabs.filter((item) => item.file.id === file.id).map((item) => {
                      const on = item.id === tab.id;
                      const Icon = item.sheet.kind === "Units" ? Building2 : Users;
                      return (
                        <button key={item.id} type="button" role="tab" aria-selected={on} onClick={() => { setPicked(item.id); setAsked(null); }}
                          className={cn("inline-flex h-[2.125rem] items-center gap-2 rounded-control-sm px-3 text-sm text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            on ? "bg-inlay font-semibold text-foreground" : "hover:text-foreground")}>
                          <Icon className="size-4" aria-hidden />
                          {t(`kind.${item.sheet.kind}`)}
                          <span className="font-normal tabular-nums text-muted-foreground">{item.sheet.count}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
                {data.files.length < CORE_IMPORT_MAX_FILES ? <span className="ms-auto"><DropZone slim onFiles={addFiles} disabled={change.pending !== null} /></span> : null}
              </div>
            } />
        ) : null}
        <Unread data={data} change={change} onRemove={data.files.length > 1 ? remove : undefined} onReplace={replace} />
        <Fits data={data} change={change} />
      </div>
    </PageContainer>
  );
}

/** Who stays out of the sheet, at the table's foot: their faces and how many; open, why and who (B-603). */
function StaysOut({ data, tab }: { data: CompanyImportDto; tab: Tab }) {
  const t = useTranslations("companyImport.understood");
  const out = data.leftOut.filter((item) => item.fileName === tab.file.name && item.sheet === tab.sheet.name && item.kind !== "column" && item.kind !== "sheet");
  if (out.length === 0) return null;
  const names = out.flatMap((item) => item.names);
  const total = out.reduce((sum, item) => sum + item.count, 0);
  const label = out.length === 1 ? t(`outShort.${out[0]!.kind}` as "outShort.left", { count: total }) : t("outShort.many", { count: total });
  return (
    <Popover>
      <PopoverTrigger className="inline-flex h-[1.875rem] items-center gap-2 rounded-full bg-inlay pe-3 ps-1 text-[0.8125rem] text-foreground hover:ring-1 hover:ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-primary-tint">
        {names.length ? <Faces names={names.slice(0, 3)} className="[&>*]:ring-inlay" /> : null}
        {label}
      </PopoverTrigger>
      <PopoverContent align="start" className="grid w-72 gap-2.5 rounded-inset p-3.5">
        {out.map((item) => (
          <p key={item.kind} className="type-meta text-muted-foreground">{t(`stayOut.${item.kind}` as "stayOut.left", { count: item.count, company: data.companyName })}</p>
        ))}
        {names.map((name, i) => (
          <span key={`${name}-${i}`} className="flex items-center gap-2 type-label text-foreground"><PersonAvatar name={name} size="xs" />{name}</span>
        ))}
        {total > names.length ? <span className="type-meta text-muted-foreground">{t("andMore", { count: total - names.length })}</span> : null}
      </PopoverContent>
    </Popover>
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
          {onRemove ? <Button variant="ghost" size="sm" onClick={() => onRemove(file)} pending={change.pending === `remove|${file.id}`} disabled={change.pending !== null}>{tBad("remove")}</Button> : null}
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
              pending={change.pending === `kind|${file.id}|${sheet.name}|${kind}`}
              onClick={() => void change.run(`kind|${file.id}|${sheet.name}|${kind}`, (api, version) => api.answer(data.id, version, `kind|${file.id.replaceAll("-", "")}|${sheet.name}`, kind))}>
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

/** How the files fit together: units, managers, jobs, the viewer, places, and what the person already answered. */
function Fits({ data, change }: { data: CompanyImportDto; change: Change }) {
  const t = useTranslations("companyImport.across");
  const tQuestion = useTranslations("companyImport.question");
  const tNone = useTranslations("companyImport.noManagers");
  const answer = (question: ColumnQuestionDto, value: string | null) => void change.run(question.key, (api, version) => api.answer(data.id, version, question.key, value));
  const rows: { key: string; icon: ReactNode; title: ReactNode; detail?: ReactNode; end?: ReactNode }[] = [];
  const icon = (Icon: typeof Users) => <Icon className="size-4" aria-hidden />;

  // What the person already answered that isn't a column's meaning stays here, with Change.
  for (const question of data.questions) {
    if (question.kind === "noManagers")
      rows.push({
        key: question.key,
        icon: icon(question.answer !== null ? Check : Users),
        title: question.answer !== null ? tNone("done") : tNone("title"),
        end: question.answer !== null
          ? <Button variant="ghost" size="sm" onClick={() => answer(question, null)} pending={change.pending === question.key} disabled={change.pending !== null}>{tQuestion("change")}</Button>
          : <Button variant="outline" size="sm" onClick={() => answer(question, "without")} pending={change.pending === question.key} disabled={change.pending !== null}>{tNone("without")}</Button>,
      });
    else if (question.kind === "dates" && question.answer !== null)
      rows.push({
        key: question.key,
        icon: icon(Check),
        title: tQuestion(question.answer === "mdy" ? "dates.monthFirstDone" : "dates.dayFirstDone", { header: question.header }),
        end: <Button variant="ghost" size="sm" onClick={() => answer(question, null)} pending={change.pending === question.key} disabled={change.pending !== null}>{tQuestion("change")}</Button>,
      });
  }

  return (
    <>
      <FitsFlow data={data} />
      {rows.length ? (
        <section className="grid rounded-surface bg-card px-[1.375rem] py-1.5" aria-label={t("answered")}>
          {rows.map((row) => (
            <div key={row.key} className="flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0">
              <span className="grid size-7 shrink-0 place-items-center text-muted-foreground">{row.icon}</span>
              <span className="min-w-0 flex-1 type-label text-foreground">{row.title}</span>
              {row.end}
            </div>
          ))}
        </section>
      ) : null}
    </>
  );
}

