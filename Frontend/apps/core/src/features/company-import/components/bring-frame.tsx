"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { Button, PersonAvatar } from "@repo/ds";
import { PageContainer } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import type { CompanyImportDto, WallGroupDto } from "@repo/api";
import { Maximize, RefreshCw, UserPlus } from "@repo/ds/icons";
import { useImportChange } from "../api/use-company-import";
import { Faces } from "./import-parts";

type Count = { key: "people" | "units" | "lines" | "jobs" | "places"; value: number; of?: number };

// Where each count floats: its hue, size, place in the sky (left in %, top in rem), and how it drifts.
const SKY: Record<Count["key"], { hue: number; size: number; left: number; top: number; seconds: number; drift: number }> = {
  people: { hue: 1, size: 15, left: 33, top: 7.5, seconds: 9, drift: 12 },
  units: { hue: 2, size: 11.25, left: 8, top: 3.75, seconds: 7, drift: -10 },
  lines: { hue: 4, size: 11.25, left: 68, top: 3, seconds: 8, drift: 9 },
  jobs: { hue: 3, size: 9.375, left: 14, top: 19.5, seconds: 6, drift: 7 },
  places: { hue: 5, size: 7.5, left: 72, top: 20, seconds: 7.5, drift: -8 },
};

/** A number that rolls to its new value instead of jumping. */
function Rolling({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const begin = from.current;
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 550);
      const next = Math.round(begin + (value - begin) * (1 - (1 - t) ** 3));
      from.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}</>;
}

const FLOAT = "@keyframes import-float{from{transform:translate(0,0)}50%{transform:translate(var(--drift),-14px)}to{transform:translate(calc(var(--drift)*-1),10px)}}";

/** The counts as bubbles that float (D-129): big while bringing in, compact beside the title once done. */
function Bubbles({ counts, compact }: { counts: Count[]; compact?: boolean }) {
  const t = useTranslations("companyImport.bring");
  const scale = compact ? 0.52 : 1;
  return (
    <div className={cn("relative w-full", compact ? "h-[15.5rem]" : "h-[32.5rem]")} aria-live="polite">
      <style>{FLOAT}</style>
      {counts.map((count) => {
        const at = SKY[count.key];
        const size = at.size * scale;
        return (
          <div key={count.key}
            className="absolute grid place-content-center rounded-full border-[1.5px] border-[color:color-mix(in_oklab,var(--hue)_55%,transparent)] bg-[color:color-mix(in_oklab,var(--hue)_16%,var(--card))] text-center"
            style={{
              "--hue": `var(--identity-${at.hue})`, "--drift": `${at.drift * scale}px`, width: `${size}rem`, height: `${size}rem`,
              insetInlineStart: `${compact ? at.left * 0.92 : at.left}%`, top: `${at.top * (compact ? 0.48 : 1)}rem`,
              animation: `import-float ${at.seconds}s ease-in-out infinite alternate`, transition: "width 700ms ease, height 700ms ease",
            } as CSSProperties}>
            <b className="font-editorial font-medium leading-none tabular-nums text-foreground" style={{ fontSize: `${size * 0.34}rem` }}><Rolling value={count.value} /></b>
            <small className={cn("text-muted-foreground", compact ? "text-[0.6875rem]" : "text-[0.8125rem]")}>
              {count.of === undefined ? t(`counts.${count.key}`, { count: count.value }) : t(`of.${count.key}` as "of.people", { count: count.of })}
            </small>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Bringing in and done (D-129), one split frame: the title and the counts on the left, on the right the bubbles
 * while people are created, then the top of the company's chart as the proof. One action once it's in: invite.
 */
export function BringFrame({ data }: { data: CompanyImportDto }) {
  const t = useTranslations("companyImport.bring");
  const tStop = useTranslations("companyImport.stopped");
  const done = data.status === "BroughtIn";
  const stopped = data.status === "Stopped" ? data.stopped : null;
  const result = data.result;
  const progress = data.progress;
  const phase = progress?.phase ?? "waiting";
  const past = (...phases: string[]) => phases.includes(phase);
  const people = data.counts.people;
  const lines = data.counts.reportingLines;
  const created = past("lines", "saving") ? people : (progress?.people ?? 0);

  // Seen bringing in, then done: the big bubbles glide into their place beside the title (FLIP), the rest fades in.
  // Opened once already done, the page simply shows the result.
  const sawRunning = useRef(!done);
  if (!done) sawRunning.current = true;
  const morph = done && sawRunning.current;
  const big = useRef<HTMLDivElement>(null);
  const small = useRef<HTMLDivElement>(null);
  const bigRect = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    if (!done) {
      bigRect.current = big.current?.getBoundingClientRect() ?? null;
      return;
    }
    const target = small.current;
    const from = bigRect.current;
    if (!morph || !target || !from) return;
    bigRect.current = null;
    const to = target.getBoundingClientRect();
    const scale = from.width / to.width;
    target.style.transformOrigin = "0 0";
    target.style.transition = "none";
    target.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      target.style.transition = "transform 1100ms cubic-bezier(0.65, 0, 0.35, 1)";
      target.style.transform = "none";
    }));
  });
  const enter = (delay: number) => (morph ? { className: "animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-both duration-700", style: { animationDelay: `${delay}ms` } } : { className: "", style: undefined });

  const counts: Count[] = done && result
    ? [
        { key: "people", value: result.people }, { key: "units", value: result.units }, { key: "lines", value: result.reportingLines },
        { key: "jobs", value: result.jobs }, { key: "places", value: result.places },
      ]
    : [
        { key: "people", value: created, of: people },
        { key: "units", value: past("waiting", "units") ? 0 : data.counts.newUnits },
        { key: "lines", value: past("saving") ? lines : (progress?.reportingLines ?? 0), of: lines },
        { key: "jobs", value: past("waiting", "units", "jobs") ? 0 : data.counts.jobs },
        { key: "places", value: past("waiting", "units", "jobs") ? 0 : data.counts.places },
      ];

  const title = done ? t("doneTitle", { company: data.companyName })
    : stopped ? (stopped.row ? tStop("title", { row: stopped.row }) : tStop("titleLines"))
    : t("title", { company: data.companyName });

  return (
    <PageContainer width="wide" className="pb-8">
      <div className="grid min-h-[calc(100dvh-10.5rem)] items-center gap-[2.125rem] lg:grid-cols-[20.625rem_minmax(0,1fr)]" aria-busy={!done && !stopped}>
        <div className="grid gap-[1.375rem]">
          <h1 key={done ? "done" : "running"} className={cn("text-balance font-editorial text-[2.625rem] font-medium leading-[1.1] tracking-[-0.015em] text-foreground", enter(0).className)}>{title}</h1>
          {done && result ? (
            <>
              <div ref={small} className="relative z-10"><Bubbles counts={counts} compact /></div>
              <div className={cn("grid gap-[1.375rem]", enter(900).className)} style={enter(900).style}>
              {result.changed + result.ended > 0 ? (
                <p className="type-body text-muted-foreground">
                  {[result.changed > 0 ? t("changed", { count: result.changed }) : null, result.ended > 0 ? t("ended", { count: result.ended }) : null].filter(Boolean).join(" · ")}
                </p>
              ) : null}
              {result.people > 0 ? (
                <Button size="lg" className="h-[2.875rem] justify-self-start px-[1.375rem] text-[0.9375rem]" asChild>
                  <Link href="/people?invite=1"><UserPlus className="size-4" aria-hidden /> {t("invite", { count: result.people })}</Link>
                </Button>
              ) : (
                <Button size="lg" className="h-[2.875rem] justify-self-start px-[1.375rem] text-[0.9375rem]" asChild>
                  <Link href="/organization">{t("fullChart")}</Link>
                </Button>
              )}
              </div>
            </>
          ) : (
            <>
              <dl className="grid gap-2.5">
                {counts.map((count) => (
                  <div key={count.key} className="flex items-baseline gap-3">
                    <dd className="w-[4.625rem] text-end font-editorial text-3xl font-medium tabular-nums text-foreground"><Rolling value={count.value} /></dd>
                    <dt className="text-muted-foreground">
                      {count.of === undefined ? t(`counts.${count.key}`, { count: count.value }) : t(`of.${count.key}` as "of.people", { count: count.of })}
                    </dt>
                  </div>
                ))}
              </dl>
              {stopped ? <Stopped data={data} stopped={stopped} /> : <p className="text-muted-foreground">{t("leave")}</p>}
            </>
          )}
        </div>
        {done ? <div className={enter(500).className} style={enter(500).style}><TopOfChart data={data} /></div> : <div ref={big}><Bubbles counts={counts} /></div>}
      </div>
    </PageContainer>
  );
}

/** Stopped partway (D-29): what isn't in yet, nobody invited, and Try again from the row. */
function Stopped({ data, stopped }: { data: CompanyImportDto; stopped: NonNullable<CompanyImportDto["stopped"]> }) {
  const t = useTranslations("companyImport.stopped");
  const change = useImportChange(data.id);
  return (
    <div className="grid gap-3">
      <p className="text-muted-foreground">{t("meta")} {t("notYetValue", { count: stopped.peopleLeft })}. {t("nobodyInvited")}</p>
      <Button size="lg" className="justify-self-start" onClick={() => void change.run("resume", (api, version) => api.resume(data.id, version))} disabled={change.pending !== null}>
        <RefreshCw className="size-4" aria-hidden /> {stopped.row ? t("retry", { row: stopped.row }) : t("retryLines")}
      </Button>
      {change.error ? <p className="type-meta text-destructive">{change.error}</p> : null}
    </div>
  );
}

const TOP_UNITS = 6;

/** The proof: the company at the top, the units under it with who leads them and their people's faces. */
function TopOfChart({ data }: { data: CompanyImportDto }) {
  const t = useTranslations("companyImport.bring");
  const root = data.wall.find((group) => group.root);
  const under = data.wall.filter((group) => !group.root);
  const shown = under.length > TOP_UNITS ? under.slice(0, TOP_UNITS - 1) : under;
  const rest = under.slice(shown.length);
  const head = root?.head ?? root?.people[0] ?? null;

  return (
    <section aria-label={t("chart")}
      className="relative grid min-h-[32.5rem] content-center justify-items-center overflow-hidden rounded-surface px-5 py-12 shadow-[inset_0_0_0_1px_var(--border)] [background-image:radial-gradient(circle,var(--border)_1.2px,transparent_1.4px)] [background-size:22px_22px]">
      <Button variant="ghost" size="sm" className="absolute end-2.5 top-2" asChild>
        <Link href="/organization"><Maximize className="size-3.5" aria-hidden /> {t("fullChart")}</Link>
      </Button>
      <div className="flex w-[15rem] items-center gap-2.5 rounded-inset bg-card px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--border)]">
        {head ? <PersonAvatar name={head} size="md" /> : null}
        <span className="grid min-w-0">
          <b className="truncate font-editorial text-[0.9375rem] font-medium text-foreground">{data.companyName}</b>
          {head ? <small className="truncate text-xs text-muted-foreground">{head}</small> : null}
        </span>
      </div>
      {shown.length > 0 ? (
        <>
          <span className="h-6 w-[1.5px] bg-input" aria-hidden />
          <div className="flex w-full items-start justify-center gap-3">
            {shown.map((group, i) => <UnitColumn key={group.name} group={group} first={i === 0} last={i === shown.length - 1 && rest.length === 0} />)}
            {rest.length > 0 ? (
              <UnitColumn first={false} last group={{ name: t("moreUnits", { count: rest.length }), count: rest.reduce((sum, group) => sum + group.count, 0), people: rest.flatMap((group) => group.people.slice(0, 3)), head: null, root: false }} />
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

function UnitColumn({ group, first, last }: { group: WallGroupDto; first: boolean; last: boolean }) {
  return (
    <div className="relative grid min-w-0 max-w-[12.5rem] flex-1 justify-items-center pt-5">
      {/* The line down from the company: across to the neighbours, then down to this unit. */}
      <span aria-hidden className={cn("absolute top-0 h-[1.5px] bg-input", first ? "start-1/2 end-[-0.375rem]" : last ? "start-[-0.375rem] end-1/2" : "inset-x-[-0.375rem]", first && last && "hidden")} />
      <span aria-hidden className="absolute start-1/2 top-0 h-5 w-[1.5px] bg-input" />
      <div className="grid w-full gap-2 rounded-inset bg-card px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--border)]">
        <b className="truncate font-editorial text-sm font-medium text-foreground">{group.name}</b>
        <span className="flex items-center gap-1.5">
          <Faces names={group.people.slice(0, 3)} />
          <span className="ms-auto type-meta tabular-nums text-muted-foreground">{group.count}</span>
        </span>
        {group.head ? <small className="truncate text-[0.71875rem] text-muted-foreground">{group.head}</small> : null}
      </div>
      {group.people.length > 3 ? (
        <div className="mt-3 flex flex-wrap justify-center gap-1.5" aria-hidden>
          {group.people.slice(3, 15).map((name, i) => <PersonAvatar key={`${name}-${i}`} name={name} size="xs" />)}
          {group.count > 15 ? <span className="grid h-6 place-items-center rounded-full bg-card px-2 type-meta tabular-nums text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">+{group.count - 15}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
