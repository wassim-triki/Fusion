"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Input, PersonAvatar } from "@repo/ds";
import { cn } from "@repo/ds/lib/utils";
import type { ChartJobDto, ChartUnitDto, CompanyImportDto } from "@repo/api";
import { Check, Pencil } from "@repo/ds/icons";
import type { useImportChange } from "../api/use-company-import";
import { Spark } from "./import-parts";

function Tag({ tone, children }: { tone: "warning" | "primary" | "success"; children: string }) {
  return (
    <span
      className={cn(
        "absolute -top-2.5 end-2.5 rounded-full border bg-card px-2 type-meta-strong leading-[1.125rem]",
        tone === "warning" && "border-warning/50 text-warning",
        tone === "primary" && "border-primary-ring text-primary-ink",
        tone === "success" && "border-success/50 text-success",
      )}
    >
      {children}
    </span>
  );
}
/** Units as a tree: the top, the units under it side by side, and everything below each listed under it. */
export function UnitsTree({ data }: { data: CompanyImportDto }) {
  const t = useTranslations("companyImport.chart");
  const units = data.chart.units;
  const children = useMemo(() => {
    const map = new Map<string, ChartUnitDto[]>();
    for (const unit of units) if (unit.parentKey) map.set(unit.parentKey, [...(map.get(unit.parentKey) ?? []), unit]);
    return map;
  }, [units]);
  const root = units.find((unit) => unit.key === data.chart.rootKey) ?? units.find((unit) => !unit.parentKey);
  if (!root) return <p className="grid min-h-40 place-items-center type-body text-muted-foreground">{t("noUnits")}</p>;

  const below = (key: string, depth = 0): { unit: ChartUnitDto; depth: number }[] =>
    (children.get(key) ?? []).flatMap((unit) => [{ unit, depth }, ...below(unit.key, depth + 1)]);
  const total = (key: string): number => (children.get(key) ?? []).reduce((sum, unit) => sum + unit.count + total(unit.key), 0);
  const tops = children.get(root.key) ?? [];

  return (
    <div className="grid justify-items-center overflow-x-auto px-4 pb-16 pt-7">
      <UnitNode unit={root} total={root.count + total(root.key)} wide />
      {tops.length > 0 ? <span className="h-5 w-px bg-input" /> : null}
      <div className="flex items-start gap-5 border-t border-input pt-5">
        {tops.map((top) => (
          <div key={top.key} className="grid gap-2.5">
            <UnitNode unit={top} total={top.count + total(top.key)} wide />
            {below(top.key).map(({ unit, depth }) => (
              <div key={unit.key} style={{ paddingInlineStart: `${Math.min(depth, 4) * 0.875}rem` }}>
                <UnitNode unit={unit} total={unit.count + total(unit.key)} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function UnitNode({ unit, total, wide }: { unit: ChartUnitDto; total: number; wide?: boolean }) {
  const t = useTranslations("companyImport.chart");
  const flagged = unit.checks.length > 0;
  return (
    <div className={cn("relative grid gap-2 rounded-surface border border-transparent bg-card p-3", wide ? "w-56" : "w-[12.5rem]", flagged && "border-dashed border-warning/60", unit.added && "border-success/50")}>
      {flagged ? <Tag tone="warning">{t("toSettle")}</Tag> : unit.added ? <Tag tone="success">{t("new")}</Tag> : null}
      <span className="grid gap-0.5">
        <span className="type-label text-foreground">{unit.name}</span>
        <span className="type-meta text-muted-foreground">{unit.existing ? t("inFusion") : unit.type ?? t("unit")}</span>
      </span>
      <span className="flex items-center gap-2 border-t border-border pt-2 type-meta text-muted-foreground">
        {unit.headName ? <PersonAvatar name={unit.headName} size="xs" /> : null}
        <span className="min-w-0 flex-1 truncate">{unit.headName ?? ""}</span>
        <span className="tabular-nums text-foreground">{total}</span>
      </span>
    </div>
  );
}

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
