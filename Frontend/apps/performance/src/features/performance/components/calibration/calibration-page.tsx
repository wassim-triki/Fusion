"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import type { CalibrationCardDto, CalibrationDto, YearDto, YearReleaseDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Spinner } from "@repo/ds/components/ui/spinner";
import { Check, ChevronRight, Undo2 } from "@repo/ds/icons";
import { cn } from "@repo/ds";
import { PersonInitials } from "@repo/performance-ui";
import { Segmented } from "@repo/ds/choice";
import { PageContainer, PageSkeleton } from "@repo/ds/shell";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useCalibration, useCalibrationDecisions } from "../../api/use-calibration";
import { useYear } from "../../api/use-workspace";
import { ContentUnavailable } from "../content-unavailable";
import { day, dayMonth } from "../year/year-words";
import { ReleaseMoment, useReleaseRun } from "../year/year-release";
import { CaseDesk, CaseQueue, GroupDesk, queueOrder } from "./case-desk";
import { CalibrationRound } from "./calibration-round";
import { MiniSpread } from "./calibration-spread";
import { firstName, type FlagActions, type Preview } from "./flag-card";

/**
 * Calibration by exception (D-35, D-70, D-71, D-186): one desk for the flagged reviews (a queue grouped by manager,
 * the open review with what it is judged on, Keep or another level previewed before it's confirmed, a manager's
 * reviews together) and the whole round in one table. The spread sits in the band at the top and moves with each
 * decision; once everything is looked at, results are released from the desk with the Year page's hold (D-72).
 */
export function CalibrationPage({ roundId }: { roundId: string }) {
  const t = useTranslations("calibration.Page");
  const calibration = useCalibration(roundId);
  // A release run here is kept above everything the reload after it may remount, so its pop-up and its card stay.
  const [out, setOut] = useState<Out | null>(null);
  if (calibration.isLoading) return <PageSkeleton rows={4} label={t("loading")} />;
  if (calibration.error) return <ContentUnavailable error={calibration.error} onRetry={calibration.refetch} />;
  if (!calibration.data) return <PageSkeleton rows={4} label={t("loading")} />;
  return <Calibration data={calibration.data} out={out} onOut={setOut} />;
}

type View = "desk" | "round";
/** Results released on this page: how many, when, what went out, and whether its pop-up was closed. */
type Out = { count: number; when: string; release: YearReleaseDto; seen: boolean };

function Calibration({ data, out, onOut }: { data: CalibrationDto; out: Out | null; onOut: (out: Out) => void }) {
  const t = useTranslations("calibration.Page");
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const view: View = params.get("view") === "round" ? "round" : "desk";
  const show = (next: View) => {
    const query = new URLSearchParams(params.toString());
    if (next === "desk") query.delete("view"); else query.set("view", next);
    router.replace(`${pathname}${query.size ? `?${query}` : ""}`, { scroll: false });
  };
  const year = useYear(data.cycleId);
  const { decide, undo } = useCalibrationDecisions(data.roundId);
  const level = (value: number) => data.scale.find((l) => l.value === value)?.label ?? String(value);

  // Decisions on their way to the server: the review leaves the queue at once, so keeping runs at reading speed.
  const [settling, setSettling] = useState<ReadonlySet<string>>(new Set());
  // Shown in the band, so the presenter sees when every decision has landed: Saving while any is in flight, then Saved.
  const [saving, setSaving] = useState(0);
  // With nothing left to look at, the queue folds to a rail of who was looked at, and the desk takes the width;
  // the rail opens the list again for an Undo.
  const [peek, setPeek] = useState(false);
  const [saved, setSaved] = useState(false);
  const track = async <T,>(work: Promise<T>) => {
    setSaving((n) => n + 1);
    setSaved(false);
    try { return await work; } finally { setSaving((n) => n - 1); }
  };
  useEffect(() => {
    if (saving > 0) return;
    const timer = window.setTimeout(() => setSaved(false), 2500);
    return () => window.clearTimeout(timer);
  }, [saving]);
  useEffect(() => { if (saving === 0) return; return () => setSaved(true); }, [saving]);
  const open = data.flagged.filter((card) => !card.decision && !settling.has(card.reviewId));
  const decided = data.flagged.filter((card) => card.decision);
  const groups = queueOrder(open, data.scale);
  const order = groups.flat();
  const [chosen, setChosen] = useState<string | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const current = data.flagged.find((card) => card.reviewId === chosen) ?? order[0] ?? null;
  const groupCards = group ? groups.find((g) => g[0]!.reviewerEmployeeId === group) ?? null : null;
  const select = (reviewId: string | null) => {
    setChosen(reviewId);
    setGroup(null);
    setChanging(false);
    setPreview(null);
  };

  const undoDecision = (reviewId: string, version: number) =>
    undo.mutateAsync({ reviewId, expectedVersion: version }).catch((error) => reportPerformanceFailure(error, t("couldntUndo")));
  const decideOn = async (card: CalibrationCardDto, rating: number, reason: string | null, said: string) => {
    // On to the next review still to look at straight away; the one just decided folds into Looked at once saved.
    const at = order.findIndex((c) => c.reviewId === card.reviewId);
    select(order[at + 1]?.reviewId ?? order[at - 1]?.reviewId ?? null);
    setSettling((now) => new Set(now).add(card.reviewId));
    try {
      const result = await track(decide.mutateAsync({ reviewId: card.reviewId, rating, reason, expectedVersion: card.version }));
      toast.success(said, result.released ? undefined : { action: { label: t("undo"), onClick: () => void undoDecision(card.reviewId, result.version) } });
    } catch (error) {
      setSettling((now) => { const next = new Set(now); next.delete(card.reviewId); return next; });
      reportPerformanceFailure(error, t("couldntSave"));
    }
  };
  const keep = (card: CalibrationCardDto) => decideOn(card, card.rating, null,
    t("keptToast", { level: level(card.rating), name: firstName(card.name), manager: firstName(card.reviewerName) }));
  const change = (card: CalibrationCardDto, rating: number, reason: string) => decideOn(card, rating, reason,
    t("changedToast", { name: firstName(card.name), level: level(rating), manager: firstName(card.reviewerName) }));
  const keepAll = async (cards: CalibrationCardDto[]) => {
    let done = 0;
    try {
      for (const card of cards) {
        await track(decide.mutateAsync({ reviewId: card.reviewId, rating: card.rating, reason: null, expectedVersion: card.version }));
        done++;
      }
      toast.success(t("keptAllToast", { count: done, manager: firstName(cards[0]!.reviewerName) }));
      select(null);
    } catch (error) {
      reportPerformanceFailure(error, t("couldntSave"));
    }
  };
  const actions: FlagActions = { scale: data.scale, pending: false, onKeep: keep, onChange: change };

  // Keys for a long queue: arrows move, K keeps, C opens another level. Never while typing.
  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined);
  keys.current = (event) => {
    const target = event.target as HTMLElement | null;
    if (event.metaKey || event.ctrlKey || event.altKey || view !== "desk" || groupCards) return;
    if (target?.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
    const at = current ? order.findIndex((c) => c.reviewId === current.reviewId) : -1;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const next = order[at + (event.key === "ArrowDown" ? 1 : -1)];
      if (next) { event.preventDefault(); select(next.reviewId); }
    } else if ((event.key === "k" || event.key === "K") && current && !current.decision && !changing && !settling.has(current.reviewId)) {
      event.preventDefault();
      void keep(current);
    } else if ((event.key === "c" || event.key === "C") && current && !current.decision && !changing) {
      event.preventDefault();
      setChanging(true);
    }
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const resultsOn = year.data?.steps.find((s) => s.phase === "ResultsOut")?.start ?? null;
  const subline = resultsOn
    ? t("roundOut", { cycle: data.cycleName, round: data.roundName, day: day(resultsOn, locale) })
    : t("round", { cycle: data.cycleName, round: data.roundName });
  const inCount = data.ready.count + data.toLookAt.count + data.released;
  const total = data.flagged.length;
  const folded = open.length === 0 && decided.length > 0 && !peek;
  const move = preview && current?.reviewId === preview.reviewId ? { from: current.decision?.rating ?? current.rating, to: preview.to } : null;

  return (
    <PageContainer>
      <div className="grid max-w-[1180px] gap-5">
        <div className="flex flex-wrap items-end gap-4 pt-2">
          <div className="grid gap-1">
            <h1 className="type-display text-foreground">{t("title")}</h1>
            <span className="type-body text-foreground">{subline}</span>
          </div>
          {inCount > 0 ? (
            <Segmented className="ms-auto" tone="views" label={t("views")} value={view} onChange={(v) => { select(chosen); show(v as View); }}
              options={[{ value: "desk", label: open.length ? t("toLookAtCount", { count: open.length }) : t("toLookAt") }, { value: "round", label: t("wholeRound") }]} />
          ) : null}
        </div>

        <section aria-live="polite" className="flex flex-wrap items-center justify-between gap-6 rounded-surface bg-card px-7 py-5">
          <div className="grid min-w-0 flex-1 gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h2 className="type-page-title text-foreground">
              {inCount === 0 ? t("nothingInYet") : total === 0 && data.released ? t("releasedHeadline", { count: data.released })
                : total === 0 ? t("nothingToLookAt", { count: inCount })
                : open.length === total ? t("toLookAtAll", { count: total }) : open.length ? t("openOf", { open: open.length, total }) : t("allLookedAt", { count: total })}
            </h2>
            {saving > 0 ? (
              <span role="status" className="inline-flex items-center gap-2 rounded-full bg-inlay px-3 py-1 type-label text-foreground">
                <Spinner className="size-3.5" />{t("saving", { count: saving })}
              </span>
            ) : saved ? (
              <span role="status" className="inline-flex items-center gap-2 rounded-full bg-success/15 px-3 py-1 type-label text-foreground">
                <Check aria-hidden className="size-3.5 text-success" />{t("saved")}
              </span>
            ) : null}
            </div>
            <p className="type-body text-foreground">
              {data.released ? t("releasedLine", { count: data.released, writing: data.writing.count })
                : inCount === 0 ? t("writingOnly", { count: data.writing.count })
                  : total > 0 && open.length === 0 ? t("allLookedLine", { count: data.writing.count })
                    : t("readyLine", { ready: data.ready.count, writing: data.writing.count })}
            </p>
            {total > 0 ? (
              <div aria-hidden className="mt-1 h-1.5 max-w-[460px] overflow-hidden rounded-full bg-inlay">
                <i className="block h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${(decided.length / total) * 100}%` }} />
              </div>
            ) : null}
          </div>
          {inCount > 0 ? <MiniSpread calibration={data} move={move} /> : null}
        </section>

        {inCount === 0 ? null : view === "round" ? (
          <CalibrationRound data={data} onOpen={(reviewId) => { select(reviewId); show("desk"); }} />
        ) : total === 0 ? (
          <Finish data={data} year={year.isLoading ? undefined : year.data ?? null} out={out} onOut={onOut} />
        ) : (
          <div className={cn("grid items-start gap-5 transition-[grid-template-columns] duration-500 ease-out",
            folded ? "lg:grid-cols-[76px_minmax(0,1fr)]" : "lg:grid-cols-[320px_minmax(0,1fr)]")}>
            {folded ? (
              <DecidedRail decided={decided} out={data.released > 0} onOpen={() => setPeek(true)} />
            ) : (
              <CaseQueue groups={groups} decided={decided} selected={groupCards ? null : current?.reviewId ?? null} group={groupCards ? group : null}
                scale={data.scale} onSelect={select} onGroup={(id) => { select(null); setGroup(id); }}
                onUndo={data.released ? undefined : (card) => void undoDecision(card.reviewId, card.version)}
                onFold={open.length === 0 ? () => { setPeek(false); select(null); } : undefined} />
            )}
            {groupCards ? (
              <GroupDesk cards={groupCards} actions={actions} onKeepAll={keepAll} onOpen={select} />
            ) : current && (!current.decision || chosen) ? (
              <CaseDesk key={current.reviewId} card={current} actions={actions} changing={changing} preview={move ? move.to : null}
                onChanging={(on) => { setChanging(on); if (!on) setPreview(null); }}
                onPreview={(to) => setPreview(to === null ? null : { reviewId: current.reviewId, to })} />
            ) : (
              <Finish data={data} year={year.isLoading ? undefined : year.data ?? null} out={out} onOut={onOut} />
            )}
          </div>
        )}
      </div>
    </PageContainer>
  );
}

/**
 * Everything looked at: the results go out from here, with the same hold as the Year page, when this person may
 * release and the year is at it; otherwise one plain line says what happens next and where.
 */
function Finish({ data, year, out, onOut }: { data: CalibrationDto; year: YearDto | null | undefined; out: Out | null; onOut: (out: Out) => void }) {
  const t = useTranslations("calibration.Page");
  const move = year?.nextMove;
  // The year says whether results go out from here; until it has loaded, say nothing rather than the wrong thing.
  if (year === undefined && data.canRelease && !data.released && !out) return <div aria-busy className="h-40 animate-pulse rounded-surface bg-card" />;
  if (year && (out || (move?.kind === "release" && move.release && move.canMove && data.canRelease))) {
    return <ReleaseHere year={year} out={out} onOut={onOut} />;
  }
  return (
    <section className="grid justify-items-start gap-3 rounded-surface bg-card p-surface">
      <h2 className="type-section-title text-foreground">
        {data.released ? t("outAlready", { count: data.released }) : data.canRelease ? t("releaseOnYear", { count: data.ready.count }) : t("releaseByHr", { count: data.ready.count })}
      </h2>
      {data.canRelease && !data.released ? <Button asChild variant="outline"><Link href="/">{t("openYear")}</Link></Button> : null}
    </section>
  );
}

function ReleaseHere({ year, out, onOut }: { year: YearDto; out: Out | null; onOut: (out: Out) => void }) {
  const t = useTranslations("calibration.Page");
  const locale = useLocale();
  const release = out?.release ?? year.nextMove!.release!;
  const releasing = useReleaseRun(year, (count) => {
    const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date());
    onOut({ count, when: `${dayMonth(year.today, locale)}, ${time}`, release, seen: false });
  });
  return (
    <ReleaseMoment release={release} yearName={year.name} affected={out?.count ?? year.nextMove?.affected ?? 0} roundId={null} insteadOf={null}
      run={releasing.run} released={out ? { count: out.count, when: out.when } : null} justOut={out ? !out.seen : false}
      onPopupClosed={() => { if (out) onOut({ ...out, seen: true }); }} today={dayMonth(year.today, locale)}
      acknowledged={{ count: 0, faces: [] }} pending={releasing.run !== null}
      onRelease={() => void releasing.start().catch((error) => reportPerformanceFailure(error, t("couldntRelease")))} />
  );
}

/** Everyone looked at, folded to a rail: a tick and the count, their faces stacked; a click opens the list for an Undo. */
function DecidedRail({ decided, out, onOpen }: { decided: CalibrationCardDto[]; out: boolean; onOpen: () => void }) {
  const t = useTranslations("calibration.Page");
  const faces = decided.slice(0, 5);
  return (
    <button type="button" onClick={onOpen} aria-label={t(out ? "railOpenOut" : "railOpen", { count: decided.length })} title={t(out ? "railOpenOut" : "railOpen", { count: decided.length })}
      className="group grid justify-items-center gap-4 rounded-surface bg-card px-2 py-5 text-foreground outline-none transition-colors animate-in fade-in duration-500 hover:bg-inlay/60 focus-visible:ring-2 focus-visible:ring-ring lg:sticky lg:top-4">
      <span className="grid size-10 place-items-center rounded-full bg-success/15">
        <Check aria-hidden className="size-5 text-success" />
      </span>
      <b className="type-section-title tabular-nums">{decided.length}</b>
      <span aria-hidden className="grid justify-items-center">
        {faces.map((card, i) => (
          <PersonInitials key={card.reviewId} name={card.name} id={card.employeeId} size="sm" className={cn("ring-2 ring-card", i > 0 && "-mt-1.5")} />
        ))}
        {decided.length > faces.length ? <span className="-mt-1.5 grid size-8 place-items-center rounded-full bg-inlay type-meta-strong ring-4 ring-card">+{decided.length - faces.length}</span> : null}
      </span>
      <span className="grid size-8 place-items-center rounded-full bg-inlay transition-colors group-hover:bg-primary-tint group-hover:text-primary-ink">
        {out ? <ChevronRight aria-hidden className="size-4 rtl:rotate-180" /> : <Undo2 aria-hidden className="size-4" />}
      </span>
    </button>
  );
}
