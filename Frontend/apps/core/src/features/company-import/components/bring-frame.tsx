"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@repo/ds";
import { PageContainer } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import type { CompanyImportDto } from "@repo/api";
import { ArrowRight, RefreshCw, UserPlus } from "@repo/ds/icons";
import { setupStepTourHref, useCompanySetup } from "@repo/auth";
import { useImportChange } from "../api/use-company-import";
import { LandedChart } from "./landed-chart";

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

/**
 * The counts as bubbles that float (D-129). Each fills from the bottom as its part is done (B-604): people and
 * reporting lines by how many are in, the rest once Fusion has them.
 */
function Bubbles({ counts }: { counts: Count[] }) {
  const t = useTranslations("companyImport.bring");
  return (
    <div className="relative h-[32.5rem] w-full" aria-live="polite">
      <style>{FLOAT}</style>
      {counts.map((count) => {
        const at = SKY[count.key];
        const filled = count.of === undefined ? (count.value > 0 ? 1 : 0) : count.of > 0 ? Math.min(1, count.value / count.of) : 0;
        return (
          <div key={count.key} data-bubble={count.key}
            className="absolute grid place-content-center overflow-hidden rounded-full border-[1.5px] border-[color:color-mix(in_oklab,var(--hue)_55%,transparent)] bg-[color:color-mix(in_oklab,var(--hue)_8%,var(--card))] text-center"
            style={{
              "--hue": `var(--identity-${at.hue})`, "--drift": `${at.drift}px`, width: `${at.size}rem`, height: `${at.size}rem`,
              insetInlineStart: `${at.left}%`, top: `${at.top}rem`, animation: `import-float ${at.seconds}s ease-in-out infinite alternate`,
            } as CSSProperties}>
            <span aria-hidden data-fill className="absolute inset-x-0 bottom-0 bg-[color:color-mix(in_oklab,var(--hue)_26%,var(--card))] transition-[height] duration-700 ease-out"
              style={{ height: `${filled * 100}%` }} />
            <b data-num className="relative font-editorial font-medium leading-none tabular-nums text-foreground" style={{ fontSize: `${at.size * 0.34}rem` }}><Rolling value={count.value} /></b>
            <small data-label className="relative text-[0.8125rem] text-muted-foreground">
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

  // While the company is being set up, its rules come before its people are invited; an import later on goes straight to them.
  const setup = useCompanySetup();
  const rolesNext = setup.show && !setup.guide.steps.find((step) => step.key === "roles")?.done;

  // Seen bringing in, then done (B-604): each bubble flies down into its number under the chart, shrinking and losing
  // its circle on the way; the chart's cards land meanwhile. Opened once already done, the page simply shows the result.
  const sawRunning = useRef(!done);
  if (!done) sawRunning.current = true;
  const morph = done && sawRunning.current;
  const big = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const bubbles = useRef<Map<string, { rect: DOMRect; num: DOMRect; html: string }>>(new Map());
  useLayoutEffect(() => {
    if (!done) {
      bubbles.current = new Map([...(big.current?.querySelectorAll<HTMLElement>("[data-bubble]") ?? [])].map((node) =>
        [node.dataset.bubble!, { rect: node.getBoundingClientRect(), num: node.querySelector("[data-num]")!.getBoundingClientRect(), html: node.outerHTML }]));
      return;
    }
    const seen = bubbles.current;
    if (!morph || !line.current || seen.size === 0) return;
    bubbles.current = new Map();
    const stats = new Map([...line.current.querySelectorAll<HTMLElement>("[data-stat]")].map((node) => [node.dataset.stat!, node]));
    const ease = "cubic-bezier(0.65, 0, 0.35, 1)";
    for (const [key, from] of seen) {
      const holder = document.createElement("div");
      holder.innerHTML = from.html;
      const bubble = holder.firstElementChild as HTMLElement;
      // Pinned exactly where it floated: the copy keeps its colours and size, not its place in the old layout.
      Object.assign(bubble.style, {
        position: "fixed", left: `${from.rect.left}px`, top: `${from.rect.top}px`, insetInlineStart: "", right: "", width: `${from.rect.width}px`,
        height: `${from.rect.height}px`, margin: "0", animation: "none", zIndex: "60", pointerEvents: "none",
      });
      document.body.appendChild(bubble);
      const stat = stats.get(key);
      const target = stat?.querySelector<HTMLElement>("[data-num]");
      if (!stat || !target) {
        bubble.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.8)" }], { duration: 600, easing: "ease-out", fill: "forwards" })
          .finished.then(() => bubble.remove(), () => bubble.remove());
        continue;
      }
      const to = target.getBoundingClientRect();
      const k = to.height / from.num.height;
      // Scale around the number, so the number is what lands.
      const ox = from.num.left + from.num.width / 2 - from.rect.left;
      const oy = from.num.top + from.num.height / 2 - from.rect.top;
      const dx = to.left + to.width / 2 - (from.num.left + from.num.width / 2);
      const dy = to.top + to.height / 2 - (from.num.top + from.num.height / 2);
      bubble.style.transformOrigin = `${ox}px ${oy}px`;
      const fly = bubble.animate(
        [{ transform: "translate(0,0) scale(1)" }, { transform: `translate(${dx}px,${dy}px) scale(${k})` }],
        { duration: 1100, easing: ease, fill: "forwards" },
      );
      bubble.animate(
        [{ backgroundColor: getComputedStyle(bubble).backgroundColor, borderColor: getComputedStyle(bubble).borderColor }, { backgroundColor: "transparent", borderColor: "transparent" }],
        { duration: 800, delay: 250, easing: "ease-out", fill: "forwards" },
      );
      for (const part of bubble.querySelectorAll<HTMLElement>("[data-fill], [data-label]"))
        part.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: 150, easing: "ease-out", fill: "forwards" });
      stat.animate([{ opacity: 0 }, { opacity: 0, offset: 0.88 }, { opacity: 1 }], { duration: 1250, easing: "linear" });
      fly.finished.then(() => bubble.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "forwards" }).finished)
        .then(() => bubble.remove(), () => bubble.remove());
    }
  });
  const enter = (delay: number) => (morph ? { className: "animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-both duration-700", style: { animationDelay: `${delay}ms` } } : { className: "", style: undefined });

  const counts: Count[] = done && result
    ? [
        { key: "people", value: result.people }, { key: "units", value: result.units },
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

  if (done && result) {
    const stats: { key: Count["key"]; value: number }[] = [
      { key: "people", value: result.people }, { key: "units", value: result.units }, { key: "jobs", value: result.jobs }, { key: "places", value: result.places },
    ];
    return (
      <PageContainer width="wide" className="pb-8">
        <section className="chart-dots grid min-h-[calc(100dvh-10.5rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-2 rounded-surface bg-section px-7 pt-7 pb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className={enter(0).className} style={enter(0).style}>
              <h1 className="text-balance font-editorial text-[2.5rem] font-medium leading-[1.1] tracking-[-0.015em] text-foreground">{title}</h1>
              {result.fileNames.length ? <p className="mt-2 type-body text-muted-foreground">{t("from", { files: result.fileNames.join(", ") })}</p> : null}
            </div>
            <Button variant="ghost" className="text-muted-foreground" asChild>
              <Link href="/organization/org-chart">{t("fullChart")} <ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
            </Button>
          </div>
          <LandedChart enter={morph} />
          <div ref={line} className="flex flex-wrap items-center gap-x-7 gap-y-3">
            {stats.map((stat) => (
              <span key={stat.key} data-stat={stat.key} className="inline-flex items-baseline gap-1.5">
                <b data-num className="font-editorial text-[1.75rem] font-medium leading-none tabular-nums text-foreground">{stat.value}</b>
                <span className="text-muted-foreground">{t(`counts.${stat.key}`, { count: stat.value })}</span>
              </span>
            ))}
            {result.changed + result.ended > 0 ? (
              <span className={cn("type-meta text-muted-foreground", enter(1100).className)} style={enter(1100).style}>
                {[result.changed > 0 ? t("changed", { count: result.changed }) : null, result.ended > 0 ? t("ended", { count: result.ended }) : null].filter(Boolean).join(" · ")}
              </span>
            ) : null}
            <span className="flex-1" />
            <Button size="lg" className={cn("h-[2.875rem] px-[1.375rem] text-[0.9375rem]", enter(1200).className, setup.guide.pending && "invisible")} style={enter(1200).style} asChild>
              {rolesNext
                ? <a href={setupStepTourHref("roles")}>{t("roles")} <ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></a>
                : result.people > 0
                ? <Link href="/people/invite"><UserPlus className="size-4" aria-hidden /> {t("invite", { count: result.people })}</Link>
                : <Link href="/organization/org-chart">{t("fullChart")}</Link>}
            </Button>
          </div>
        </section>
      </PageContainer>
    );
  }

  // Bringing in (B-604): the done page's own frame, so nothing moves but the bubbles, which carry the counts and fill as
  // their part is done; the foot keeps the line's height, where the numbers land once it's in.
  return (
    <PageContainer width="wide" className="pb-8">
      <section className="chart-dots grid min-h-[calc(100dvh-10.5rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-2 rounded-surface bg-section px-7 pt-7 pb-6" aria-busy={!stopped}>
        <div>
          <h1 className="text-balance font-editorial text-[2.5rem] font-medium leading-[1.1] tracking-[-0.015em] text-foreground">{title}</h1>
          {stopped ? <div className="mt-3"><Stopped data={data} stopped={stopped} /></div> : <p className="mt-2 type-body text-muted-foreground">{t("leave")}</p>}
        </div>
        <div ref={big} className="mx-auto grid w-full max-w-[56rem] content-center"><Bubbles counts={counts} /></div>
        <div className="h-[2.875rem]" aria-hidden />
      </section>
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
      <Button size="lg" className="justify-self-start" onClick={() => void change.run("resume", (api, version) => api.resume(data.id, version))} pending={change.pending === "resume"} disabled={change.pending !== null}>
        <RefreshCw className="size-4" aria-hidden /> {stopped.row ? t("retry", { row: stopped.row }) : t("retryLines")}
      </Button>
      {change.error ? <p className="type-meta text-destructive">{change.error}</p> : null}
    </div>
  );
}
