"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import type { CalibrationCardDto, CalibrationDto, CalibrationPersonDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { ArrowRight } from "@repo/ds/icons";
import { PageContainer, PageSkeleton } from "@repo/ds/shell";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useCalibration, useCalibrationDecisions, useCalibrationEveryone } from "../../api/use-calibration";
import { useYear } from "../../api/use-workspace";
import { ContentUnavailable } from "../content-unavailable";
import { em } from "../year/year-next";
import { day } from "../year/year-words";
import { CalibrationManagers } from "./calibration-managers";
import { CalibrationPlot } from "./calibration-plot";
import { CalibrationSpread } from "./calibration-spread";
import { FlagList, firstName, type FlagActions } from "./flag-card";

/**
 * Calibration by exception (D-35, D-70, D-71, D-186): the spread of the round's levels, then only the flagged reviews,
 * each with why, kept in one click or changed with a reason; the rest are ready as rated. By manager sets each manager's
 * average against everyone's; Everyone puts each rating against the goals' grade. Releasing results happens on the
 * Year page, previewed in place (D-72).
 */
export function CalibrationPage({ roundId }: { roundId: string }) {
  const t = useTranslations("calibration.Page");
  const calibration = useCalibration(roundId);
  if (calibration.isLoading) return <PageSkeleton rows={4} label={t("loading")} />;
  if (calibration.error) return <ContentUnavailable error={calibration.error} onRetry={calibration.refetch} />;
  if (!calibration.data) return <PageSkeleton rows={4} label={t("loading")} />;
  return <Calibration data={calibration.data} />;
}

function Calibration({ data }: { data: CalibrationDto }) {
  const t = useTranslations("calibration.Page");
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const view: View = params.get("view") === "everyone" ? "everyone" : params.get("view") === "manager" ? "manager" : "flagged";
  const year = useYear(data.cycleId);
  const everyone = useCalibrationEveryone(data.roundId, view === "everyone");
  const { decide, undo } = useCalibrationDecisions(data.roundId);
  const level = (value: number) => data.scale.find((l) => l.value === value)?.label ?? String(value);
  const show = (next: View) => {
    const query = new URLSearchParams(params.toString());
    if (next === "flagged") query.delete("view"); else query.set("view", next);
    router.replace(`${pathname}${query.size ? `?${query}` : ""}`, { scroll: false });
  };

  const open = data.flagged.filter((card) => !card.decision);
  const decided = data.flagged.filter((card) => card.decision);
  const undoDecision = (reviewId: string, version: number) =>
    undo.mutateAsync({ reviewId, expectedVersion: version }).catch((error) => reportPerformanceFailure(error, t("couldntUndo")));
  const decideOn = async (reviewId: string, rating: number, reason: string | null, said: string, version: number) => {
    try {
      const result = await decide.mutateAsync({ reviewId, rating, reason, expectedVersion: version });
      toast.success(said, result.released ? undefined : { action: { label: t("undo"), onClick: () => void undoDecision(reviewId, result.version) } });
    } catch (error) {
      reportPerformanceFailure(error, t("couldntSave"));
    }
  };
  const keep = (card: CalibrationCardDto) => decideOn(card.reviewId, card.rating, null,
    t("keptToast", { level: level(card.rating), name: firstName(card.name), manager: firstName(card.reviewerName) }), card.version);
  const change = (card: { reviewId: string; name: string; reviewerName: string; version: number }, rating: number, reason: string) =>
    decideOn(card.reviewId, rating, reason, t("changedToast", { name: firstName(card.name), level: level(rating), manager: firstName(card.reviewerName) }), card.version);
  const actions: FlagActions = { scale: data.scale, pending: decide.isLoading, onKeep: keep, onChange: change };

  const resultsOn = year.data?.steps.find((s) => s.phase === "ResultsOut")?.start ?? null;
  const inCount = data.ready.count + data.toLookAt.count + data.released;
  const allReady = inCount > 0 && open.length === 0;
  const subline = resultsOn
    ? t("roundOut", { cycle: data.cycleName, round: data.roundName, day: day(resultsOn, locale) })
    : t("round", { cycle: data.cycleName, round: data.roundName });
  const kept = decided.filter((card) => card.decision!.kept).length;
  const down = decided.filter((card) => !card.decision!.kept && card.decision!.rating < card.rating).length;
  const up = decided.length - kept - down;
  const decidedRows = decided.length ? (
    <div className="grid gap-1">
      {decided.map((card) => (
        <DecidedRow key={card.reviewId} card={card} level={level} onUndo={() => void undoDecision(card.reviewId, card.version)} />
      ))}
    </div>
  ) : null;

  return (
    <PageContainer>
      <div className="grid max-w-[1120px] gap-[18px]">
        <div className="flex items-end gap-4 pt-2">
          <div className="grid gap-1">
            <h1 className="type-display text-foreground">{t("title")}</h1>
            <span className="text-muted-foreground">{subline}</span>
          </div>
          {view === "flagged" && allReady ? (
            <Button variant="outline" className="ms-auto" onClick={() => show("everyone")}>{t("lookAtEveryone")}</Button>
          ) : (
            <div role="tablist" aria-label={t("views")} className="ms-auto inline-flex rounded-control bg-inlay p-[3px]">
              <ViewTab on={view === "flagged"} onClick={() => show("flagged")}>
                {open.length ? t("toLookAtCount", { count: open.length }) : t("toLookAt")}
              </ViewTab>
              <ViewTab on={view === "manager"} onClick={() => show("manager")}>{t("byManager")}</ViewTab>
              <ViewTab on={view === "everyone"} onClick={() => show("everyone")}>{t("everyone")}</ViewTab>
            </div>
          )}
        </div>

        {view === "everyone" ? (
          <>
            <CalibrationSpread calibration={data} />
            {everyone.error ? <ContentUnavailable error={everyone.error} onRetry={everyone.refetch} />
              : !everyone.data ? <PageSkeleton rows={3} label={t("loading")} />
                : <CalibrationPlot calibration={data} everyone={everyone.data} pending={decide.isLoading}
                    onChange={(person: CalibrationPersonDto, rating, reason) => change(person, rating, reason)} />}
          </>
        ) : view === "manager" ? (
          <>
            <CalibrationSpread calibration={data} />
            {data.managers.length ? <CalibrationManagers calibration={data} actions={actions} /> : <NextCard title={t("nothingInYet")} />}
          </>
        ) : inCount === 0 ? (
          <NextCard title={t("nothingInYet")} />
        ) : allReady ? (
          <>
            <NextCard eyebrow={t("yourNextStep")} title={t.rich("allReady", { count: inCount, em })}
              action={data.canRelease && data.ready.count > 0 ? (
                <Button asChild><Link href="/?release=1">{t("release")}<ArrowRight aria-hidden className="size-4" /></Link></Button>
              ) : null}>
              {decided.length ? (
                <div className="flex flex-wrap gap-x-8 gap-y-1 type-subsection-title text-foreground">
                  <span>{t("lookedAt", { count: decided.length, kept, changed: decided.length - kept })}</span>
                  {decided.length > kept ? <span>{t("changes", { down, up })}</span> : null}
                </div>
              ) : null}
              {data.writing.count ? (
                <span className="flex items-center gap-2 type-body text-muted-foreground">
                  <AvatarStack names={data.writing.people.map((p) => p.name)} ids={data.writing.people.map((p) => p.employeeId)} size="sm" max={2} />
                  {t("stillWritingGoOut", { count: data.writing.count })}
                </span>
              ) : null}
            </NextCard>
            <CalibrationSpread calibration={data} />
            {decidedRows}
          </>
        ) : (
          <>
            <CalibrationSpread calibration={data} />
            <NextCard eyebrow={t("checkedAsTheyCame")} title={t.rich("headline", { count: open.length, ready: data.ready.count, em })} />
            {decidedRows}
            <FlagList cards={open} actions={actions} />
          </>
        )}
      </div>
    </PageContainer>
  );
}

type View = "flagged" | "manager" | "everyone";

function ViewTab({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="tab" aria-selected={on} onClick={onClick}
      className={cn("rounded-inset px-3.5 py-1.5 type-body transition-colors", on ? "bg-card font-semibold text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
      {children}
    </button>
  );
}

function NextCard({ eyebrow, title, action, children }: { eyebrow?: string; title: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <section aria-live="polite" className="grid gap-4 rounded-surface bg-card px-[26px] py-6 animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
      <div className="flex items-start justify-between gap-[18px]">
        <div className="grid gap-2">
          {eyebrow ? <span className="type-meta text-muted-foreground">{eyebrow}</span> : null}
          <h2 className="type-metric text-foreground">{title}</h2>
        </div>
        {action ? <div className="flex shrink-0 items-center gap-2.5">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

function DecidedRow({ card, level, onUndo }: { card: CalibrationCardDto; level: (value: number) => string; onUndo: () => void }) {
  const t = useTranslations("calibration.Page");
  const decision = card.decision!;
  return (
    <div className="flex items-center gap-3 rounded-inset bg-card py-3 pe-[18px] ps-3.5 animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
      <PersonInitials name={card.name} id={card.employeeId} size="md" />
      <b className="type-subsection-title text-foreground">{card.name}</b>
      <span className="type-body text-foreground">{decision.kept ? t("kept", { level: level(card.rating) }) : t("fromTo", { from: level(card.rating), to: level(decision.rating) })}</span>
      {decision.reason ? <q className="truncate font-serif type-control text-muted-foreground">{decision.reason}</q> : null}
      <span className="ms-auto shrink-0 type-body text-muted-foreground">{t("managerTold", { name: firstName(card.reviewerName) })}</span>
      <button type="button" onClick={onUndo} className="shrink-0 type-subsection-title text-primary-ink hover:underline">{t("undo")}</button>
    </div>
  );
}
