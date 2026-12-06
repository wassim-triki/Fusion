"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Input } from "@repo/ds";
import { cn } from "@repo/ds/lib/utils";
import type { ChartJobDto, CompanyImportDto } from "@repo/api";
import { Check, Pencil } from "@repo/ds/icons";
import type { useImportChange } from "../api/use-company-import";
import { Spark } from "./import-parts";

/**
 * Jobs grouped into their families, each with its level and how many hold it. A family Fusion suggested carries the
 * sparkle (B-245); any job moves to another family, or a new one, from its row.
 */
export function JobsGrid({ data, change }: { data: CompanyImportDto; change: ReturnType<typeof useImportChange> }) {
  const t = useTranslations("companyImport.chart");
  const [naming, setNaming] = useState<string | null>(null);
  const [name, setName] = useState("");
  const families = useMemo(() => {
    const map = new Map<string, ChartJobDto[]>();
    for (const job of data.chart.jobs) {
      const key = job.family ?? "";
      map.set(key, [...(map.get(key) ?? []), job]);
    }
    return [...map.entries()]
      .map(([family, jobs]) => ({ family, jobs: jobs.sort((a, b) => b.count - a.count || a.title.localeCompare(b.title)) }))
      .sort((a, b) => (a.family === "" ? 1 : b.family === "" ? -1 : b.jobs.length - a.jobs.length));
  }, [data.chart.jobs]);
  const names = families.map((item) => item.family).filter(Boolean);
  const move = (job: ChartJobDto, family: string | null) =>
    void change.run("family", (api, version) => api.answer(data.id, version, `family|${job.key}`, family));
  const saveName = (job: ChartJobDto) => {
    if (name.trim()) move(job, name.trim());
    setNaming(null);
    setName("");
  };

  return (
    <div className={cn("grid gap-3", families.length > 1 && "md:grid-cols-2")}>
      {families.map(({ family, jobs }) => (
        <section key={family} className="grid content-start rounded-surface bg-card px-[1.375rem] pb-2 pt-4">
          <div className="flex items-center gap-2 pb-2">
            <h3 className="type-section-title text-foreground">{family || (families.length > 1 ? t("noFamily") : t("allJobs"))}</h3>
            {jobs.some((job) => job.familySuggested) ? <Spark /> : null}
            <span className="ms-auto type-meta text-muted-foreground">{t("jobs", { count: jobs.length })}</span>
          </div>
          {jobs.map((job) => (
            <div key={job.key} className="grid min-h-10 grid-cols-[minmax(0,1fr)_auto_2rem_1.75rem] items-center gap-2.5 border-t border-border type-body">
              {naming === job.key ? (
                <form className="col-span-4 flex items-center gap-2 py-1" onSubmit={(event) => { event.preventDefault(); saveName(job); }}>
                  <Input autoFocus value={name} maxLength={80} onChange={(event) => setName(event.target.value)} placeholder={t("familyName")} aria-label={t("familyName")} className="h-8" />
                  <Button type="submit" size="sm" disabled={!name.trim() || change.pending !== null}>{t("moveThere", { title: job.title })}</Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setNaming(null)}>{t("cancel")}</Button>
                </form>
              ) : (
                <>
                  <span className="min-w-0 truncate">
                    {job.title}
                    {job.titles.length > 1 ? <span className="type-meta text-muted-foreground"> · {t("fromTitles", { count: job.titles.length })}</span> : null}
                    {job.checks.length > 0 ? <span className="type-meta text-primary-ink"> · {t("lookAlike")}</span> : null}
                  </span>
                  {job.level ? <span className="inline-grid h-[1.125rem] place-items-center rounded-detail bg-inlay px-1.5 type-meta-strong text-muted-foreground">{job.level}</span> : <span />}
                  <span className="text-end tabular-nums text-muted-foreground">{job.count}</span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild disabled={change.pending !== null}>
                      <Button variant="ghost" size="icon-sm" aria-label={t("changeFamily", { title: job.title })}><Pencil className="size-3.5" aria-hidden /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
                      <DropdownMenuLabel>{t("familyOf", { title: job.title })}</DropdownMenuLabel>
                      {names.map((item) => (
                        <DropdownMenuItem key={item} onSelect={() => move(job, item)}>
                          {item === job.family ? <Check className="size-4" aria-hidden /> : <span className="size-4" />}
                          {item}
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => { setName(""); setNaming(job.key); }}><span className="size-4" />{t("newFamily")}</DropdownMenuItem>
                      {job.family && !job.familySuggested ? <DropdownMenuItem onSelect={() => move(job, null)}><span className="size-4" />{t("fusionsFamily")}</DropdownMenuItem> : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
