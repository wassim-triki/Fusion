"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
  PersonAvatar, Popover, PopoverAnchor, PopoverContent,
} from "@repo/ds";
import { cn } from "@repo/ds/lib/utils";
import {
  coreImportQueryKeys, PEOPLE_FIELDS, UNIT_FIELDS,
  type ColumnQuestionDto, type CompanyImportDto, type CompanyImportField, type CompanyImportSheetDto, type ReadColumnDto, type SheetRowDto,
} from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { ArrowRight, Check, ChevronDown, FileSpreadsheet, Pencil } from "@repo/ds/icons";
import { useImportApi, type useImportChange } from "../api/use-company-import";
import { Spark, useFieldLabel } from "./import-parts";

type Change = ReturnType<typeof useImportChange>;

/** The name a row carries, for the face beside it. */
function nameOf(sheet: CompanyImportSheetDto, row: SheetRowDto): string | null {
  const cell = (field: CompanyImportField) => {
    const column = sheet.columns.find((item) => item.field === field);
    return column ? row.cells[column.index]?.trim() || null : null;
  };
  return cell("fullName") ?? ([cell("firstName"), cell("lastName")].filter(Boolean).join(" ") || null);
}

/**
 * The file read in place (D-126): the person's own table, each column headed by what Fusion reads it as over the
 * file's header. A question sits on its column; left-out columns are dimmed; any heading opens the meanings to pick.
 */
export function SheetView({ data, fileId, sheet, change, asked, onAsked, head, foot }: {
  data: CompanyImportDto; fileId: string; sheet: CompanyImportSheetDto; change: Change;
  /** The files and sheets as the card's tab strip; who stays out at its foot (B-603). */
  head?: ReactNode; foot?: ReactNode;
  /** The question open on this sheet, if the person is looking at one. */
  asked: string | null; onAsked: (key: string | null) => void;
}) {
  const t = useTranslations("companyImport.sheet");
  const label = useFieldLabel();
  const api = useImportApi();
  const [all, setAll] = useState(false);
  const fields = sheet.kind === "Units" ? UNIT_FIELDS : PEOPLE_FIELDS;
  const faded = (column: ReadColumnDto) => column.state === "out" || column.state === "empty";
  const questions = data.questions.filter((question) => question.fileId === fileId && question.sheet === sheet.name && question.index >= 0 && question.answer === null);
  const questionAt = (index: number) => questions.find((question) => question.index === index);
  const nameColumn = sheet.columns.find((column) => column.field === "fullName") ?? sheet.columns.find((column) => column.field === "firstName");

  const everyRow = useApiQuery(
    coreImportQueryKeys.rows(data.id, fileId, sheet.name),
    useCallback((signal: AbortSignal) => api.rows(data.id, fileId, sheet.name, signal), [api, data.id, fileId, sheet.name]),
    { enabled: all },
  );
  const rows = all && everyRow.data ? everyRow.data : sheet.preview;
  // An open question's column may sit past the table's right edge: bring it into view so its card isn't cut off.
  useEffect(() => {
    if (asked) document.querySelector(`[data-question="${CSS.escape(asked)}"]`)?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [asked]);

  const choose = (column: ReadColumnDto, field: CompanyImportField | null) =>
    void change.run("column", (client, version) => client.setColumn(data.id, version, { fileId, sheet: sheet.name, index: column.index, field }));

  return (
    <section className="rounded-surface bg-card px-[1.125rem] pb-1.5 pt-3" aria-label={sheet.name}>
      {head}
      <div className={cn("overflow-x-auto", all && "max-h-[34rem] overflow-y-auto")}>
        <table className="w-full min-w-max border-separate border-spacing-0 text-[0.8125rem]">
          <thead>
            <tr>
              {sheet.columns.map((column) => {
                const question = questionAt(column.index);
                return (
                  <th key={column.index} className={cn("sticky top-0 z-[1] min-w-24 border-b border-border bg-card px-1 pb-2.5 pt-1 text-start align-bottom font-normal", faded(column) && "opacity-45")}>
                    {question ? (
                      <Popover open={asked === question.key} onOpenChange={(open) => onAsked(open ? question.key : null)}>
                        <PopoverAnchor asChild>
                          <button type="button" data-question={question.key} onClick={() => onAsked(asked === question.key ? null : question.key)}
                            className="flex w-full min-w-0 items-center gap-1.5 whitespace-nowrap rounded-detail bg-primary-tint px-1.5 py-1 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            <FileColumn header={column.header ?? t("noHeader")} />
                            <Becomes><span className="truncate">{t("ask", { field: label(question.kind === "dates" ? (column.field ?? "startDate") : question.lean) })}</span></Becomes>
                          </button>
                        </PopoverAnchor>
                        <PopoverContent align="center" sideOffset={10} collisionPadding={16} className="grid w-[25rem] gap-3 rounded-inset p-[1.125rem]" onOpenAutoFocus={(event) => event.preventDefault()}>
                          <ColumnQuestion question={question} sheet={sheet} count={data.questions.filter((item) => item.answer === null).length} change={change} id={data.id} />
                        </PopoverContent>
                      </Popover>
                    ) : (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild disabled={change.pending !== null}>
                          <button type="button" aria-label={t("change", { header: column.header ?? "" })}
                            className="flex w-full min-w-0 items-center gap-1.5 whitespace-nowrap rounded-detail px-1.5 py-1 text-start transition-colors hover:bg-inlay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            <FileColumn header={column.header ?? t("noHeader")} />
                            <Becomes>
                              <span className="truncate">{column.state === "empty" ? t("empty") : label(column.field ?? "out")}</span>
                              {column.state === "ai" ? <Spark className="size-3" /> : null}
                            </Becomes>
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
                          <DropdownMenuLabel>{t("what", { header: column.header ?? "" })}</DropdownMenuLabel>
                          {fields.map((field) => (
                            <DropdownMenuItem key={field} onSelect={() => choose(column, field)}>
                              {column.field === field ? <Check className="size-4" aria-hidden /> : <span className="size-4" />}
                              {label(field)}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => choose(column, "out")}>
                            {column.field === null && column.state === "out" ? <Check className="size-4" aria-hidden /> : <span className="size-4" />}
                            {t("leaveOut")}
                          </DropdownMenuItem>
                          {column.state === "person" ? <DropdownMenuItem onSelect={() => choose(column, null)}><span className="size-4" />{t("fusionsReading")}</DropdownMenuItem> : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.row}>
                {sheet.columns.map((column) => {
                  const value = row.cells[column.index];
                  const name = column.index === nameColumn?.index ? nameOf(sheet, row) : null;
                  return (
                    <td key={column.index} className={cn("h-10 max-w-56 border-b border-border px-2.5 text-foreground", faded(column) && "opacity-45")}>
                      {faded(column) ? (
                        <span aria-hidden className="text-muted-foreground">····</span>
                      ) : questionAt(column.index) ? (
                        <span className="type-code -mx-1 block truncate rounded-detail bg-primary-tint px-1.5 py-1">{value || "–"}</span>
                      ) : name ? (
                        <span className="flex min-w-0 items-center gap-2"><PersonAvatar name={name} size="xs" /><span className="truncate">{value}</span></span>
                      ) : (
                        <span className={cn("block truncate", !value && "text-muted-foreground")}>{value || "–"}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex min-h-[2.625rem] flex-wrap items-center gap-3 py-1 type-meta text-muted-foreground">
        <span className="tabular-nums">{t("rows", { shown: rows.length, count: sheet.rows })}</span>
        {sheet.rows > sheet.preview.length ? (
          <Button pending={everyRow.isLoading} variant="ghost" size="sm" onClick={() => setAll(!all)} disabled={all && everyRow.isLoading} className="text-foreground">
            {all ? t("fewer") : t("all")} <ChevronDown className={cn("size-3.5 transition-transform", all && "rotate-180")} aria-hidden />
          </Button>
        ) : null}
        {foot}
        <span className="ms-auto inline-flex items-center gap-1.5"><Pencil className="size-3.5" aria-hidden />{t("hint")}</span>
      </div>
    </section>
  );
}

/** A date like 01/03/2021 read both ways, as people say it ("1 March", "January 3"); null when it doesn't parse. */
function useDateReads(example: string | undefined) {
  const locale = useLocale();
  const parts = example?.split(/[/.-]/).map(Number);
  if (!parts || parts.length !== 3 || parts.some((part) => !Number.isInteger(part) || part < 1)) return null;
  const [a, b, year] = parts as [number, number, number];
  if (a > 12 || b > 12) return null;
  const say = (month: number, day: number) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(Date.UTC(year < 100 ? 2000 + year : year, month - 1, day));
  return { short: example!.slice(0, 5), dayFirst: say(b, a), monthFirst: say(a, b) };
}

/** A half-recognised header, or dates that read two ways: asked on the column, Fusion's suggestion first with the sparkle. */
function ColumnQuestion({ question, sheet, count, change, id }: { question: ColumnQuestionDto; sheet: CompanyImportSheetDto; count: number; change: Change; id: string }) {
  const t = useTranslations("companyImport.question");
  const answer = (value: string) => void change.run(`answer|${value}`, (api, version) => api.answer(id, version, question.key, value));
  const dates = question.kind === "dates";
  const reads = useDateReads(dates ? question.values[0] : undefined);
  // The values as people carry them: a few rows of the file, each with its face.
  const held = sheet.preview
    .map((row) => ({ name: nameOf(sheet, row), value: row.cells[question.index]?.trim() }))
    .filter((item): item is { name: string | null; value: string } => Boolean(item.value))
    .slice(0, 5);
  const examples = held.length > 0 ? held : question.values.slice(0, 5).map((value) => ({ name: null, value }));

  return (
    <>
      <span className="type-eyebrow text-primary-ink">{t("count", { count })}</span>
      <p className="font-editorial text-xl font-medium leading-tight text-foreground">
        {dates ? t("dates.title", { header: question.header }) : t("title", { header: question.header, field: t(`phrase.${question.lean}` as never) })}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {examples.map((item, i) => (
          <span key={i} className="inline-flex items-center gap-2 rounded-detail bg-inlay px-2.5 py-1.5 type-meta text-foreground">
            {item.name ? <><PersonAvatar name={item.name} size="xs" className="size-5" />{item.name.split(" ")[0]}<ArrowRight className="size-3 text-muted-foreground" aria-hidden /></> : null}
            <b className="type-code text-xs font-medium">{item.value}</b>
          </span>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button pending={change.pending === `answer|${dates ? "dmy" : question.lean}`} onClick={() => answer(dates ? "dmy" : question.lean)} disabled={change.pending !== null}>
          <Spark className="text-primary-foreground" /> {dates ? (reads ? t("dates.dayFirstAs", { date: reads.short, reads: reads.dayFirst }) : t("dates.dayFirst")) : t("yes", { field: t(`phrase.${question.lean}` as never) })}
        </Button>
        <Button pending={change.pending === `answer|${dates ? "mdy" : "out"}`} variant="outline" onClick={() => answer(dates ? "mdy" : "out")} disabled={change.pending !== null}>
          {dates ? (reads ? t("dates.monthFirstAs", { date: reads.short, reads: reads.monthFirst }) : t("dates.monthFirst")) : t("out", { header: question.header })}
        </Button>
      </div>
    </>
  );
}

/** The column as it reads in their file: a spreadsheet cell, so it never reads as Fusion's; Fusion's field follows on the same line. */
function FileColumn({ header }: { header: string }) {
  return (
    <span className="flex min-w-0 shrink items-center gap-1.5 rounded-detail border border-border bg-inlay px-1.5 py-0.5 text-muted-foreground">
      <FileSpreadsheet aria-hidden className="size-3.5 shrink-0" />
      <span className="type-code truncate text-xs">{header}</span>
    </span>
  );
}

/** What Fusion makes of that column, after the arrow. */
function Becomes({ children }: { children: ReactNode }) {
  return (
    <b className="flex min-w-0 shrink-0 items-center gap-1 font-semibold text-foreground">
      <ArrowRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-180" />
      {children}
    </b>
  );
}
