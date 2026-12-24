"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "@repo/ds/toast";
import { useLocale, useTranslations } from "next-intl";
import type { CalibrationCardDto, CalibrationDto, YearDto, YearReleaseDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Segmented } from "@repo/ds/choice";
import { PageContainer } from "@repo/ds/shell";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useCalibration, useCalibrationDecisions } from "../../api/use-calibration";
import { useYear } from "../../api/use-workspace";
import { ContentUnavailable } from "../content-unavailable";
import { dayMonth } from "../year/year-words";
import { ReleaseMoment, useReleaseRun } from "../year/year-release";
import { CalibrationRound } from "./calibration-round";
import { CalibrationSkeleton } from "./calibration-skeleton";
import { CaseStrip, caseGroups } from "./case-strip";
import { CaseView } from "./case-view";
import { firstName, type FlagActions } from "./flag-card";

/**
 * Calibration by exception (D-35, D-70, D-193): each rating that stands out as a tile across the top, and one at a
 * time the question it raises, with both sides under it. A decision shows its result in place, then leads to the next
 * one; after the last, the same space sends the results out with the Year page's hold (D-72).
 */
export function CalibrationPage({ roundId }: { roundId: string }) {
  const t = useTranslations("calibration.Page");
  const calibration = useCalibration(roundId);
  // A release run here is kept above everything the reload after it may remount, so its pop-up and its card stay.
  const [out, setOut] = useState<Out | null>(null);
  if (calibration.isLoading) return <CalibrationSkeleton label={t("loading")} />;
  if (calibration.error) return <ContentUnavailable error={calibration.error} onRetry={calibration.refetch} />;
  if (!calibration.data) return <CalibrationSkeleton label={t("loading")} />;
  return <Calibration data={calibration.data} out={out} onOut={setOut} />;
}

type View = "desk" | "round";
/** Results released on this page: how many, when, what went out, and whether its pop-up was closed. */
type Out = { count: number; when: string; release: YearReleaseDto; seen: boolean };

function Calibration({ data, out, onOut }: { data: CalibrationDto; out: Out | null; onOut: (out: Out) => void }) {
  const t = useTranslations("calibration.Page");
  const params = useSearchParams();
  const view: View = params.get("view") === "round" ? "round" : "desk";
  const show = (next: View) => {
    const query = new URLSearchParams(params.toString());
    if (next === "desk") query.delete("view"); else query.set("view", next);
    // The data is already here, so the address changes without asking the server for the page again.
    window.history.replaceState(null, "", `${window.location.pathname}${query.size ? `?${query}` : ""}`);
  };
  const year = useYear(data.cycleId);
  const { decide, decideAll, undo } = useCalibrationDecisions(data.roundId);

  // Decisions sent and not yet back in the round's data.
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set());
  const mark = (ids: string[], on: boolean) => setSent((now) => {
    const next = new Set(now);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    return next;
  });
  const saving = new Set(data.flagged.filter((c) => !c.decision && sent.has(c.reviewId)).map((c) => c.reviewId));
  const groups = caseGroups(data.flagged, data.scale);
  const order = groups.flatMap((group) => group.cards);
  const open = order.filter((card) => !card.decision && !saving.has(card.reviewId));
  // Whoever was picked stays open through their decision, so its result is seen; otherwise the first one to check.
  const [chosen, setChosen] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);
  const current = order.find((card) => card.reviewId === chosen) ?? open[0] ?? null;
  const select = (reviewId: string | null) => {
    setChosen(reviewId);
    setChanging(false);
    setPreview(null);
  };
  const after = current ? order.findIndex((card) => card.reviewId === current.reviewId) : -1;
  const next = open.find((card) => order.indexOf(card) > after) ?? open.find((card) => card.reviewId !== current?.reviewId) ?? null;

  const save = async (card: CalibrationCardDto, rating: number, reason: string | null) => {
    setChosen(card.reviewId);
    mark([card.reviewId], true);
    try {
      await decide.mutateAsync({ reviewId: card.reviewId, rating, reason, expectedVersion: card.version });
      const said = { level: data.scale.find((l) => l.value === rating)?.label ?? String(rating), name: firstName(card.name), manager: firstName(card.reviewerName) };
      toast.success(rating === card.rating ? t("keptToast", said) : t("changedToast", said));
      setChanging(false);
      setPreview(null);
    } catch (error) {
      mark([card.reviewId], false);
      reportPerformanceFailure(error, t("couldntSave"));
    }
  };
  const undoDecision = async (card: CalibrationCardDto) => {
    mark([card.reviewId], false);
    try { await undo.mutateAsync({ reviewId: card.reviewId, expectedVersion: card.version }); }
    catch (error) { reportPerformanceFailure(error, t("couldntUndo")); }
  };
  const keepAll = async (cards: CalibrationCardDto[]) => {
    mark(cards.map((card) => card.reviewId), true);
    const { saved, error } = await decideAll.mutateAsync(cards.map((card) => ({ reviewId: card.reviewId, rating: card.rating, reason: null, expectedVersion: card.version })));
    if (error) {
      mark(cards.slice(saved).map((card) => card.reviewId), false);
      reportPerformanceFailure(error, t("couldntSave"));
      return;
    }
    toast.success(t("keptAllToast", { count: saved, manager: firstName(cards[0]!.reviewerName) }));
    select(null);
  };
  const actions: FlagActions = {
    scale: data.scale, pending: current ? saving.has(current.reviewId) : false,
    onKeep: (card) => save(card, card.rating, null), onChange: save,
  };

  const inCount = data.ready.count + data.toLookAt.count + data.released;
  const total = data.flagged.length;
  return (
    <PageContainer>
      <div className="grid max-w-[1180px] gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <h1 className="type-display text-foreground">{t("title")}</h1>
          {inCount > 0 ? (
            <Segmented tone="views" label={t("views")} value={view} onChange={(v) => show(v as View)}
              options={[{ value: "desk", label: t("toCheck") }, { value: "round", label: t("wholeRound") }]} />
          ) : null}
        </div>

        {inCount === 0 ? (
          <Plain title={t("nothingInYet")} body={t("writingOnly", { count: data.writing.count })} />
        ) : view === "round" ? (
          <CalibrationRound data={data} onOpen={(reviewId) => { select(reviewId); show("desk"); }} />
        ) : (
          <>
            {total > 0 ? <CaseStrip groups={groups} scale={data.scale} selected={current?.reviewId ?? null} saving={saving} onSelect={select} onKeepAll={(cards) => void keepAll(cards)} /> : null}
            {current ? (
              <CaseView key={current.reviewId} card={current} actions={actions} changing={changing} preview={preview} onChanging={setChanging} onPreview={setPreview}
                undoing={undo.isLoading} onUndo={data.released ? undefined : () => void undoDecision(current)}
                next={next ? { label: t("next", { name: firstName(next.name) }), pending: false, go: () => select(next.reviewId) } : { label: t("toResults"), pending: saving.size > 0, go: () => select(null) }} />
            ) : (
              <Finish data={data} year={year.isLoading ? undefined : year.data ?? null} out={out} onOut={onOut} />
            )}
          </>
        )}
      </div>
    </PageContainer>
  );
}

/** A page with nothing to decide: what is true now, and the way on if there is one. */
function Plain({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <section className="grid justify-items-start gap-3 rounded-surface bg-card p-surface">
      <h2 className="type-page-title text-foreground">{title}</h2>
      {body ? <p className="type-body text-foreground">{body}</p> : null}
      {children}
    </section>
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
    <Plain title={data.released ? t("outAlready", { count: data.released }) : data.flagged.length === 0 ? t("nothingToLookAt", { count: data.ready.count })
      : data.canRelease ? t("releaseOnYear", { count: data.ready.count }) : t("releaseByHr", { count: data.ready.count })}>
      {data.canRelease && !data.released ? <Button asChild variant="outline"><Link href="/">{t("openYear")}</Link></Button> : null}
    </Plain>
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
    <ReleaseMoment release={release} yearName={year.name} affected={out?.count ?? year.nextMove?.affected ?? 0} roundId={null} resuming={year.phase === "ResultsOut"} insteadOf={null}
      run={releasing.run} released={out ? { count: out.count, when: out.when } : null} justOut={out ? !out.seen : false}
      onPopupClosed={() => { if (out) onOut({ ...out, seen: true }); }} today={dayMonth(year.today, locale)}
      acknowledged={{ count: 0, faces: [] }} pending={releasing.run !== null}
      onRelease={() => void releasing.start().catch((error) => reportPerformanceFailure(error, t("couldntRelease")))} />
  );
}
