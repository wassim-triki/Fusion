"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { fusionAttentionQueryKeys, performanceQueryKeys, type YearDto, type YearPersonDto, type YearReleaseDto } from "@repo/api";
import { useApiQueryClient } from "@repo/api/query";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { ArrowRight, Clock, Send, User, X } from "@repo/ds/icons";
import { AvatarStack } from "@repo/performance-ui";
import { useApis } from "../../api/use-performance";
import { calibrationHref } from "@/lib/performance-routes";
import { buildShellUrl } from "@/lib/shell-url";
import { SpreadBar } from "../calibration/calibration-spread";
import { em } from "./year-next";
import { SeenCard, type SeenCardData } from "./year-round";
import { ResultsOut } from "./year-launched";

const HOLD_MS = 1200;

const BATCH = 8;

export interface ReleaseRun {
  done: number;
  total: number;
}

/**
 * Releases the ready reviews in batches (P5): the count climbs as each batch goes out. `onReleased` hears the count
 * before Performance and Home's work refresh, so the moment can stay on screen as the year moves on.
 */
export function useReleaseRun(year: YearDto, onReleased: (count: number) => void) {
  const { performance } = useApis();
  const cache = useApiQueryClient();
  const [run, setRun] = useState<ReleaseRun | null>(null);
  const start = async () => {
    const move = year.nextMove;
    const release = move?.release;
    if (!move?.roundId || !release) return 0;
    const ids = release.reviewIds;
    let version = release.roundVersion;
    let done = 0;
    setRun({ done: 0, total: ids.length });
    try {
      for (let i = 0; i < ids.length; i += BATCH) {
        const result = await performance.finalizeReviewRound(move.roundId, version, ids.slice(i, i + BATCH));
        version = result.version;
        done += result.finalized.length;
        setRun({ done, total: ids.length });
      }
      onReleased(done);
    } finally {
      setRun(null);
      await Promise.all([
        cache.invalidateQueries({ queryKey: performanceQueryKeys.all() }),
        cache.invalidateQueries({ queryKey: fusionAttentionQueryKeys.all() }),
      ]);
    }
    return done;
  };
  return { run, start };
}

/** The name of the year after this one: "FY2027" becomes "FY2028"; null when the name carries no year. */
function nextYearName(name: string): string | null {
  const match = /^(.*?)(\d{4})$/.exec(name.trim());
  return match ? `${match[1]}${Number(match[2]) + 1}` : null;
}

/**
 * Releasing results as the moment it is (D-72, B-433, D-107, D-187): the people who get their year today as the headline,
 * held to confirm; what goes out, after a look and still being written, the final spread and who it reaches. The same card
 * counts them out while it runs, and once out says what happened and what is next.
 */
export function ReleaseMoment({ release, yearName, affected, roundId, insteadOf, run, released, justOut, onPopupClosed, acknowledged, today, pending, caret, onRelease, onCancel }: {
  release: YearReleaseDto;
  yearName: string;
  affected: number;
  roundId: string | null;
  /** "Today instead of Thu 19 Nov" when results were due another day. */
  insteadOf: string | null;
  run: ReleaseRun | null;
  /** After: how many went out, and when. */
  released: { count: number; when: string } | null;
  /** Released on this page a moment ago, in a moment mounted afresh for after: the pop-up opens with it. */
  justOut?: boolean;
  /** The pop-up closed: a caller that remounts the moment keeps it closed. */
  onPopupClosed?: () => void;
  /** After: who has acknowledged their result so far. */
  acknowledged: { count: number; faces: YearPersonDto[] };
  /** Today's date, as the eyebrow says it. */
  today: string;
  pending: boolean;
  caret?: ReactNode;
  onRelease: () => void;
  /** Not now: a round X beside the hold; none when the moment is the next step itself. */
  onCancel?: () => void;
}) {
  const t = useTranslations("year.Release");
  const phase = released ? "after" : run ? "running" : "before";
  // The moment after: a pop-up, as after the year's launch, only when the release ran on this page just now.
  const ran = useRef(false);
  if (run) ran.current = true;
  const [popped, setPopped] = useState(Boolean(justOut));
  useEffect(() => { if (released && ran.current) setPopped(true); }, [released]);
  const out = released ? released.count : run ? run.done : affected;
  const share = phase === "running" && run ? run.done / Math.max(1, run.total) : 1;
  const kept = release.lookedAt.filter((d) => d.kept).length;
  const next = nextYearName(yearName);
  const cards: SeenCardData[] = [];
  if (release.examplePerson)
    cards.push({ key: "person", person: { name: release.examplePerson.name, id: release.examplePerson.employeeId },
      title: t("seen.person", { name: release.examplePerson.name }), body: t("seen.personBody") });
  if (release.exampleManager)
    cards.push({ key: "manager", person: { name: release.exampleManager.name, id: release.exampleManager.employeeId },
      title: t("seen.manager", { name: release.exampleManager.name }), body: t("seen.managerBody", { count: release.exampleManager.reports }) });
  cards.push({ key: "you", icon: <span className="grid size-7 place-items-center rounded-full bg-card text-muted-foreground"><User aria-hidden className="size-4" /></span>,
    title: t("seen.you"), body: t("seen.youBody") });
  const columns = [
    { key: "ready", number: out, label: t("ready"), when: t("eachTold"), bar: phase === "running", faces: release.asRatedFaces },
    release.lookedAt.length ? { key: "look", number: release.lookedAt.length, label: t("afterALook"),
      when: t("lookedAtSplit", { kept, changed: release.lookedAt.length - kept }) } : null,
    release.toLookAt ? { key: "toLook", number: release.toLookAt, label: t("toLookAt"), when: t("whenLookedAt"),
      action: roundId ? <Button asChild variant="outline" className="justify-self-start"><Link href={calibrationHref(roundId)}>{t("lookAt", { count: release.toLookAt })}</Link></Button> : null } : null,
    { key: "writing", number: release.stillWriting, label: t("stillWriting"), when: release.stillWriting ? t("whenSubmitted") : t("everyReviewIn"),
      faces: release.stillWritingFaces },
  ].filter((c) => c !== null);

  return (
    <div className="grid gap-3">
      <section aria-live="polite" className="relative grid gap-[26px] rounded-surface bg-card px-9 pt-8 pb-7 animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
        {caret}
        <div className="flex items-start gap-7">
          <div className="grid flex-1 gap-2.5">
            <span className="type-eyebrow text-primary-ink">
              {phase === "after" ? released!.when : phase === "running" ? t("releasing") : t("eyebrow", { day: today })}
            </span>
            <h2 className="type-moment text-balance text-foreground">
              {phase === "before" ? t.rich("headline", { count: affected, em })
                : phase === "running" ? <><span className="tabular-nums text-success">{run!.done}</span> {t("ofOut", { total: run!.total })}</>
                  : t.rich("areOut", { count: released!.count, em: (chunks) => <em className="not-italic text-success">{chunks}</em> })}
            </h2>
            {phase === "before" && insteadOf ? (
              <span className="inline-flex items-center gap-2 type-body text-muted-foreground"><Clock aria-hidden className="size-4" />{insteadOf}</span>
            ) : phase === "running" ? (
              <span className="inline-flex items-center gap-2 type-body text-muted-foreground"><Clock aria-hidden className="size-4" />{t("keepOpen")}</span>
            ) : null}
          </div>
          {phase === "before" ? (
            <div className="flex shrink-0 items-center gap-2.5 pt-[22px]">
              <HoldButton label={t("hold", { count: affected })} disabled={pending} onHeld={onRelease} />
              {onCancel ? (
                <Button variant="outline" size="icon" className="size-[52px] rounded-full text-muted-foreground" aria-label={t("notNow")} title={t("notNow")} onClick={onCancel}>
                  <X aria-hidden className="size-[18px]" />
                </Button>
              ) : null}
            </div>
          ) : phase === "running" ? (
            <div className="grid w-[260px] shrink-0 justify-items-end gap-2.5">
              <span className="type-section-title tabular-nums text-foreground">{t("toGo", { count: run!.total - run!.done })}</span>
              <Bar share={share} />
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-2.5 pt-[22px]">
              <Button asChild variant="outline" size="lg">
                <a href={buildShellUrl("/core/insights/performance").toString()}>{t("seeHowItEnded")}<ArrowRight aria-hidden className="size-4" /></a>
              </Button>
            </div>
          )}
        </div>

        {phase === "after" ? (
          <div className="grid grid-cols-3 border-t border-border">
            <Column first number={released!.count} label={t("released")} when={t("toldByEmail")}><Bar share={1} /></Column>
            <Column number={acknowledged.count} label={t("acknowledgedSoFar")}>
              <Bar share={acknowledged.count / Math.max(1, released!.count)} />
              <Faces people={acknowledged.faces} />
            </Column>
            <div className="grid content-start gap-1.5 border-s border-border ps-7 pt-[22px] pb-1">
              <span className="type-moment text-foreground">{next ?? t("nextYear")}</span>
              <b className="mt-1 type-subsection-title text-foreground">{t("yourNextStep")}</b>
              <span className="type-body text-muted-foreground">{t("setUpNext")}</span>
              <Button asChild className="mt-3 justify-self-start"><Link href="/year/setup">{next ? t("setUpYear", { year: next }) : t("setUpNextYear")}</Link></Button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid border-t border-border" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
              {columns.map((c, i) => (
                <Column key={c.key} first={i === 0} number={c.number} label={c.label} when={c.when}>
                  {c.bar ? <Bar share={share} /> : null}
                  {"action" in c ? c.action : null}
                  {"faces" in c && c.faces && (c.key !== "ready" || phase === "running") ? <Faces people={c.faces} /> : null}
                </Column>
              ))}
            </div>
            {release.spread.some((l) => l.count > 0) ? (
              <div className="grid gap-3">
                <h3 className="type-section-title text-foreground">{t("spread")}</h3>
                <SpreadBar levels={release.spread} />
              </div>
            ) : null}
            <div className="grid gap-3">
              <h3 className="type-section-title text-foreground">{t("reaches")}</h3>
              <div className="grid gap-3 md:grid-cols-3">{cards.map((card) => <SeenCard key={card.key} card={card} />)}</div>
            </div>
          </>
        )}
      </section>
      {released ? (
        <ResultsOut open={popped} count={released.count} lookedAt={release.lookedAt.length} changed={release.lookedAt.length - kept}
          stillWriting={release.stillWriting} faces={release.asRatedFaces.map((p) => ({ id: p.employeeId, name: p.name, photoUrl: null, hue: undefined }))}
          onClose={() => { setPopped(false); onPopupClosed?.(); }} />
      ) : null}
      {phase === "before" && roundId ? (
        <div className="flex items-center gap-3 rounded-surface bg-card px-9 py-4">
          <span className="type-control-strong text-foreground">{t("calibration", { looked: release.lookedAt.length, changed: release.lookedAt.length - kept })}</span>
          <Link href={calibrationHref(roundId)} className="ms-auto inline-flex items-center gap-1 type-control-strong text-primary-ink hover:underline">
            {t("calibrationLink")}<ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function Bar({ share }: { share: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-inlay">
      <i className="block h-full rounded-full bg-success transition-[width] duration-300" style={{ width: `${share * 100}%` }} />
    </div>
  );
}

function Column({ number, label, when, first = false, children }: { number: number; label: string; when?: string; first?: boolean; children?: ReactNode }) {
  return (
    <div className={cn("grid content-start gap-1.5 pt-[22px] pb-1", first ? "pe-7" : "border-s border-border px-7 last:pe-0")}>
      <span className="flex items-baseline gap-2.5">
        <span className="type-moment tabular-nums text-foreground">{number}</span>
        <b className="type-subsection-title text-foreground">{label}</b>
      </span>
      {when ? <span className="type-body text-muted-foreground">{when}</span> : null}
      {children ? <div className="mt-3 grid gap-3">{children}</div> : null}
    </div>
  );
}

/** Press and hold to confirm something final: the fill runs while held; letting go early stops it. */
function HoldButton({ label, disabled, onHeld }: { label: string; disabled: boolean; onHeld: () => void }) {
  const [held, setHeld] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHeld(false);
  };
  const start = () => {
    if (disabled || timer.current) return;
    setHeld(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHeld(false);
      onHeld();
    }, HOLD_MS);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <Button size="lg" disabled={disabled} aria-label={label}
      className="relative h-[52px] w-[270px] justify-center overflow-hidden px-[26px] type-body select-none touch-none"
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(event) => { if ((event.key === "Enter" || event.key === " ") && !event.repeat) { event.preventDefault(); start(); } }}
      onKeyUp={(event) => { if (event.key === "Enter" || event.key === " ") stop(); }}
      onContextMenu={(event) => event.preventDefault()}>
      <i aria-hidden className={cn("absolute inset-0 origin-left bg-black/15 ease-linear rtl:origin-right",
        held ? "scale-x-100 transition-transform" : "scale-x-0 transition-none")} style={{ transitionDuration: held ? `${HOLD_MS}ms` : undefined }} />
      <span className="relative inline-flex items-center gap-2"><Send aria-hidden className="size-4" />{label}</span>
    </Button>
  );
}

function Faces({ people }: { people: YearPersonDto[] }) {
  return people.length ? <AvatarStack names={people.map((p) => p.name)} ids={people.map((p) => p.employeeId)} size="md" max={4} /> : null;
}
