"use client";

import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { CompanyImportDto, CompanyImportField } from "@repo/api";
import { PersonAvatar, cn } from "@repo/ds";
import { Spark } from "./import-parts";

/** Where each of the files' meanings lands in Fusion: people, units, managers, jobs, places. */
const LANDS: Partial<Record<CompanyImportField, number>> = {
  employeeNumber: 0, personId: 0, firstName: 0, lastName: 0, fullName: 0, preferredName: 0, workEmail: 0, startDate: 0, endDate: 0, status: 0,
  unit: 1, unitCode: 1, unitName: 1, parentUnit: 1, unitType: 1, unitHead: 1,
  manager: 2,
  jobTitle: 3, jobLevel: 3, jobFamily: 3,
  place: 4,
};
const HUE = ["var(--identity-1)", "var(--identity-2)", "var(--identity-3)", "var(--identity-4)", "var(--identity-5)"];

interface Source { key: string; header: string; sample: string | null; to: number | null; ai: boolean }

/**
 * How the files became Fusion (B-600): every column of the files, with a value from the viewer's row, wired to what
 * Fusion made of it; the columns left out say so. Hovering a column or a result follows its wires.
 */
export function FitsFlow({ data }: { data: CompanyImportDto }) {
  const t = useTranslations("companyImport.across");
  const sources = useMemo(() => {
    const list: Source[] = [];
    for (const file of data.files)
      for (const sheet of file.sheets) {
        if (sheet.kind === "Unknown") continue;
        const row = sheet.preview.find((item) => item.me) ?? sheet.preview[0];
        for (const column of sheet.columns) {
          if (column.state === "empty") continue;
          const to = column.field && column.state !== "out" ? LANDS[column.field] ?? null : null;
          list.push({ key: `${file.id}|${sheet.name}|${column.index}`, header: column.header ?? "", sample: row?.cells[column.index] ?? null, to, ai: column.state === "ai" });
        }
      }
    return list;
  }, [data.files]);
  const used = sources.filter((source) => source.to !== null);
  const out = sources.filter((source) => source.to === null);

  const people = data.chart.people;
  const faces = [...people].sort((a, b) => b.totalCount - a.totalCount).slice(0, 6);
  const root = data.chart.units.find((unit) => unit.key === data.chart.rootKey);
  const underRoot = data.chart.units.filter((unit) => unit.parentKey === data.chart.rootKey).length;
  const managers = data.facts.find((fact) => fact.kind === "managers");
  const top = managers?.names[0] ?? null;
  const families = countBy(data.chart.jobs.map((job) => [job.family, job.count] as const));
  const places = countBy(people.map((person) => [person.place, 1] as const));
  const you = people.find((person) => person.you);
  const suggested = data.chart.jobs.some((job) => job.familySuggested);

  const results: { title: string; count: number; body: ReactNode }[] = [
    {
      title: t("people"),
      count: people.length,
      body: (
        <>
          <span className="flex">{faces.map((face) => <span key={face.key} className="-ms-1.5 rounded-full ring-2 ring-inlay first:ms-0"><PersonAvatar name={face.name} size="xs" /></span>)}</span>
          {people.length > faces.length ? <span className="type-meta text-muted-foreground">+{people.length - faces.length}</span> : null}
        </>
      ),
    },
    { title: t("units"), count: data.chart.units.length, body: root ? <span className="type-meta text-muted-foreground">{t("under", { count: underRoot, name: root.name })}</span> : null },
    {
      title: t("managers"),
      count: managers?.count ?? 0,
      body: top ? (
        <>
          <PersonAvatar name={top} size="xs" />
          <span className="type-meta text-muted-foreground">{t("atTop", { name: top })}{managers && managers.of > managers.count ? ` · ${t("without", { count: managers.of - managers.count })}` : ""}</span>
        </>
      ) : null,
    },
    { title: t("jobs"), count: data.chart.jobs.length, body: <Pills items={families.map(([name]) => name)} more={(count) => t("more", { count })} /> },
    { title: t("places"), count: places.length, body: <Pills items={places.map(([name, count]) => `${name} ${count}`)} more={(count) => t("more", { count })} /> },
  ];

  const box = useRef<HTMLDivElement>(null);
  const [wires, setWires] = useState<{ d: string; to: number }[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  useLayoutEffect(() => {
    const frame = box.current;
    if (!frame) return;
    const draw = () => {
      const at = frame.getBoundingClientRect();
      const ends = [...frame.querySelectorAll<HTMLElement>("[data-result]")].map((node) => node.getBoundingClientRect());
      setWires([...frame.querySelectorAll<HTMLElement>("[data-to]")].flatMap((node) => {
        const to = Number(node.dataset.to);
        const a = node.getBoundingClientRect();
        const b = ends[to];
        if (!b || !a.width) return [];
        const x1 = a.right - at.left, y1 = a.top + a.height / 2 - at.top, x2 = b.left - at.left, y2 = b.top + b.height / 2 - at.top, mid = (x1 + x2) / 2;
        return [{ d: `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`, to }];
      }));
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [sources, data.chart]);

  return (
    <section className="grid gap-4 rounded-surface bg-card px-[1.375rem] pt-5 pb-6" aria-labelledby="fits-title">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="fits-title" className="type-section-title text-foreground">{t("title")}</h2>
        <span className="type-meta text-muted-foreground">{t("summary", { columns: sources.length, used: used.length, out: out.length })}</span>
      </div>
      <div ref={box} className="relative grid grid-cols-[minmax(0,15rem)_minmax(3rem,1fr)_minmax(0,22rem)] items-start max-md:grid-cols-1" onMouseLeave={() => setLit(null)}>
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible max-md:hidden">
          {wires.map((wire, index) => (
            <path key={index} d={wire.d} fill="none" stroke={HUE[wire.to]} strokeWidth={2}
              className="transition-opacity" opacity={lit === null ? 0.45 : lit === wire.to ? 0.9 : 0.08} />
          ))}
        </svg>
        <div className="relative grid gap-1.5">
          <Heading>{t("yourFile")}</Heading>
          {used.map((source) => (
            <div key={source.key} data-to={source.to} onMouseEnter={() => setLit(source.to)}
              className={cn("flex min-w-0 items-center gap-2 rounded-control-sm bg-inlay px-2.5 py-1.5 transition-opacity", lit !== null && lit !== source.to && "opacity-40")}>
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: HUE[source.to!] }} />
              <span className="type-code shrink-0 text-xs text-foreground">{source.header}</span>
              {source.sample ? <span className="min-w-0 truncate type-meta text-muted-foreground">{source.sample}</span> : null}
              {source.ai ? <Spark className="ms-auto size-3 shrink-0" /> : null}
            </div>
          ))}
          {out.length ? (
            <>
              <Heading className="mt-2.5">{t("leftOut")}</Heading>
              {out.map((source) => (
                <div key={source.key} className="flex min-w-0 items-center gap-2 rounded-control-sm px-2.5 py-1.5 shadow-[inset_0_0_0_1px_var(--border)]">
                  <span className="type-code shrink-0 text-xs text-muted-foreground line-through">{source.header}</span>
                  {source.sample ? <span className="min-w-0 truncate type-meta text-muted-foreground">{source.sample}</span> : null}
                </div>
              ))}
            </>
          ) : null}
        </div>
        <div />
        <div className="relative grid gap-2 max-md:mt-4">
          <Heading>{t("inFusion")}</Heading>
          {results.map((result, index) => (
            <div key={result.title} data-result onMouseEnter={() => setLit(index)}
              className={cn("grid gap-2 rounded-control bg-inlay px-3.5 py-3 transition-[opacity,box-shadow]", lit !== null && lit !== index && "opacity-40")}
              style={lit === index ? { boxShadow: `0 0 0 2px ${HUE[index]}` } : undefined}>
              <span className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums" style={{ color: HUE[index] }}>{result.count}</span>
                <span className="type-label font-semibold text-foreground">{result.title}</span>
                {index === 3 && suggested ? <Spark className="size-3" /> : null}
              </span>
              {result.body ? <span className="flex min-w-0 flex-wrap items-center gap-2">{result.body}</span> : null}
            </div>
          ))}
          {you ? (
            <div className="mt-1 flex items-center gap-2.5 rounded-control px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--border)]">
              <PersonAvatar name={you.name} size="sm" />
              <span className="grid">
                <span className="type-label font-semibold text-foreground">{t("you", { row: you.from.split(" · ").at(-1) ?? "" })}</span>
                <span className="type-meta text-muted-foreground">{t("youDetail")}</span>
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Heading({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase", className)}>{children}</span>;
}

/** Four names, then how many more. */
function Pills({ items, more }: { items: string[]; more: (count: number) => string }) {
  return (
    <>
      {items.slice(0, 4).map((item) => <span key={item} className="rounded-full bg-card px-2 py-0.5 type-meta text-foreground">{item}</span>)}
      {items.length > 4 ? <span className="type-meta text-muted-foreground">{more(items.length - 4)}</span> : null}
    </>
  );
}

/** Totals per name, largest first; nameless ones dropped. */
function countBy(pairs: (readonly [string | null, number])[]): [string, number][] {
  const totals = new Map<string, number>();
  for (const [name, count] of pairs) if (name) totals.set(name, (totals.get(name) ?? 0) + count);
  return [...totals].sort((a, b) => b[1] - a[1]);
}
