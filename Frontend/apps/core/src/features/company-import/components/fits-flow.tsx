"use client";

import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { CompanyImportDto } from "@repo/api";
import { PersonAvatar, cn } from "@repo/ds";

/**
 * What the file becomes (B-756): one sentence with the company's facts, then its top drawn as people, the head
 * joined to the leaders under them with their teams' sizes. Hovering a leader follows their line to the top.
 */
export function FitsFlow({ data }: { data: CompanyImportDto }) {
  const t = useTranslations("companyImport.across");
  const locale = useLocale();
  const { people, units, jobs, rootKey } = data.chart;

  const top = useMemo(() => {
    const roots = people.filter((person) => person.managerKey === null);
    return roots.sort((a, b) => b.totalCount - a.totalCount)[0] ?? null;
  }, [people]);
  const leaders = useMemo(
    () => (top ? people.filter((person) => person.managerKey === top.key).sort((a, b) => b.totalCount - a.totalCount) : []),
    [people, top],
  );
  // The first level that splits: a file whose company sits inside itself has one unit under the top.
  const divisions = useMemo(() => {
    let parent = rootKey, under = units.filter((unit) => unit.parentKey === parent);
    for (let step = 0; under.length === 1 && step < units.length; step++) [parent, under] = [under[0]!.key, units.filter((unit) => unit.parentKey === under[0]!.key)];
    return under.length || 1;
  }, [units, rootKey]);
  const places = data.chart.places.length ? data.chart.places : [...new Set(people.map((person) => person.place).filter((place): place is string => !!place))];
  const out = data.files.flatMap((file) => file.sheets.flatMap((sheet) => sheet.columns.filter((column) => column.state === "out" && column.header).map((column) => column.header!)));
  const list = (items: string[]) => new Intl.ListFormat(locale, { type: "conjunction" }).format(items.length > 3 ? [...items.slice(0, 2), t("more", { count: items.length - 2 })] : items);
  const fact = (chunks: ReactNode) => <span className="rounded-control-sm bg-primary-tint px-2 whitespace-nowrap text-primary-ink [box-decoration-break:clone]">{chunks}</span>;
  const kept = (chunks: ReactNode) => <span className="rounded-control-sm bg-inlay px-2 text-foreground [box-decoration-break:clone]">{chunks}</span>;
  const largest = leaders[0]?.totalCount || 1;

  const box = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<{ base: string; each: string[] } | null>(null);
  const [lit, setLit] = useState<number | null>(null);
  useLayoutEffect(() => {
    const frame = box.current;
    if (!frame) return;
    const draw = () => {
      const at = frame.getBoundingClientRect();
      const head = frame.querySelector<HTMLElement>("[data-head]")?.getBoundingClientRect();
      const faces = [...frame.querySelectorAll<HTMLElement>("[data-face]")].map((node) => node.getBoundingClientRect());
      // One row only: a wrapped row (narrow screens) is shown without lines.
      if (!head || !faces.length || faces.some((face) => Math.abs(face.top - faces[0]!.top) > 2)) return setLines(null);
      const x0 = head.left + head.width / 2 - at.left, y0 = head.bottom - at.top + 10, y1 = faces[0]!.top - at.top - 8, mid = Math.round((y0 + y1) / 2), r = 12;
      const xs = faces.map((face) => face.left + face.width / 2 - at.left);
      const left = xs[0]!, right = xs.at(-1)!;
      // One trunk and one rail; the outer drops turn with a soft corner, the inner ones meet the rail straight.
      let base = `M${x0} ${y0}V${mid}`;
      if (xs.length === 1) base += `H${left}V${y1}`;
      else {
        base += `M${left} ${y1}V${mid + r}Q${left} ${mid} ${left + r} ${mid}H${right - r}Q${right} ${mid} ${right} ${mid + r}V${y1}`;
        xs.slice(1, -1).forEach((x) => (base += `M${x} ${mid}V${y1}`));
      }
      const each = xs.map((x, index) => {
        const dir = Math.sign(x - x0), edge = xs.length > 1 && (index === 0 || index === xs.length - 1);
        return `M${x0} ${y0}V${mid}${edge ? `H${x - dir * r}Q${x} ${mid} ${x} ${mid + r}` : `H${x}`}V${y1}`;
      });
      setLines({ base, each });
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [leaders]);

  return (
    <section className="grid gap-7 rounded-surface bg-card px-7 pt-6 pb-7" aria-labelledby="fits-title">
      <div className="grid gap-4">
        <h2 id="fits-title" className="font-editorial text-xl font-medium text-foreground">{t("title")}</h2>
        <p className="font-editorial text-[1.625rem] leading-[1.55] font-medium text-pretty text-foreground max-md:text-xl">
          {t.rich(top ? "lead" : "leadNoTop", { people: people.length, units: divisions, top: top?.name ?? "", f: fact })}
          {places.length ? <> {t.rich(jobs.length ? "work" : "workNoJobs", { places: list(places), jobs: jobs.length, f: fact })}</> : null}
          {out.length ? <> {t.rich("out", { what: list(out), count: out.length, k: kept })}</> : null}
        </p>
      </div>

      {top && leaders.length ? (
        <div ref={box} className="relative" onMouseLeave={() => setLit(null)}>
          {lines ? (
            <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
              <path d={lines.base} fill="none" strokeWidth={1.5} strokeLinecap="round" className="stroke-border" />
              {lit !== null && lines.each[lit] ? <path d={lines.each[lit]} fill="none" strokeWidth={1.5} strokeLinecap="round" className="stroke-foreground" /> : null}
            </svg>
          ) : null}
          <div className={cn("relative mx-auto flex w-max flex-col items-center text-center", lines ? "mb-12" : "mb-6")}>
            <span className="rounded-full ring-[5px] ring-card"><PersonAvatar name={top.name} size="xl" /></span>
            <span className="mt-2.5 text-base font-semibold text-foreground">{top.name}{top.you ? ` ${t("you")}` : ""}</span>
            <span className="type-meta text-foreground">{top.title}</span>
            <span data-head className="mt-2 type-meta text-foreground">{t.rich("count", { count: top.totalCount, b: (chunks) => <b className="font-semibold tabular-nums">{chunks}</b> })}</span>
          </div>
          <div className="relative grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, 9rem), 1fr))` }}>
            {leaders.map((leader, index) => (
              <div key={leader.key} onMouseEnter={() => setLit(index)}
                className="group flex flex-col items-center rounded-control px-1.5 pt-1 pb-2.5 text-center transition-colors hover:bg-inlay">
                <span data-face className={cn("rounded-full transition-shadow", leader.you ? "shadow-[0_0_0_2px_var(--color-primary),0_0_0_7px_var(--color-card)] group-hover:shadow-[0_0_0_2px_var(--color-primary),0_0_0_7px_var(--color-inlay)]" : "shadow-[0_0_0_5px_var(--color-card)] group-hover:shadow-[0_0_0_5px_var(--color-inlay)]")}>
                  <PersonAvatar name={leader.name} size="lg" />
                </span>
                <span className="mt-2.5 type-label font-semibold text-foreground">{leader.name}{leader.you ? ` ${t("you")}` : ""}</span>
                <span className="mt-0.5 type-meta text-foreground">{leader.unitKey === rootKey ? leader.title : leader.unit}</span>
                <span className="mt-auto flex flex-col items-center gap-2 pt-3.5 type-meta text-foreground">
                  <span>{t.rich("count", { count: leader.totalCount, b: (chunks) => <b className="font-semibold tabular-nums">{chunks}</b> })}</span>
                  <span aria-hidden className="h-[3px] w-[4.75rem] overflow-hidden rounded-full bg-border">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${(leader.totalCount / largest) * 100}%` }} />
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
