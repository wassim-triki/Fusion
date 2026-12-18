"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePhotos } from "@repo/api/query";
import { Button } from "@repo/ds/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@repo/ds/components/ui/dialog";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { ArrowRight, Rocket, Send } from "@repo/ds/icons";
import { buildShellUrl } from "@/lib/shell-url";
import { daysFromToday, formatDateParts } from "@repo/ds/lib/dates";

/** Someone the launch reached, as the moment draws them around the rocket. */
export interface LaunchedFace {
  id: string;
  name: string;
  photoUrl: string | null;
  hue: string | undefined;
}

/**
 * The moment after the hold (B-715): the year is live. Over a soft band the rocket lifts off in a burst of confetti in
 * the company's colours while the people it reached pop in around it and drift; the year's name, the count of people
 * told ticking up, and what now runs: the days until goals are agreed, and when reviews open. HR leaves when they choose.
 */
export function YearLaunched({
  open,
  name,
  people,
  faces,
  planningEndsOn,
  reviewOpensOn,
  hues,
  onOpenYear,
  onClose,
}: {
  open: boolean;
  name: string;
  people: number;
  faces: LaunchedFace[];
  planningEndsOn: string;
  reviewOpensOn: string;
  hues: string[];
  onOpenYear: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="w-[min(32rem,calc(100vw-2rem))] max-w-none gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        <Moment
          name={name}
          people={people}
          faces={faces}
          planningEndsOn={planningEndsOn}
          reviewOpensOn={reviewOpensOn}
          hues={hues}
          onOpenYear={onOpenYear}
        />
      </DialogContent>
    </Dialog>
  );
}

/** The dialog's inside, mounted as it opens, so the counts and the burst start with it. */
function Moment({
  name,
  people,
  faces,
  planningEndsOn,
  reviewOpensOn,
  hues,
  onOpenYear,
}: {
  name: string;
  people: number;
  faces: LaunchedFace[];
  planningEndsOn: string;
  reviewOpensOn: string;
  hues: string[];
  onOpenYear: () => void;
}) {
  const t = useTranslations("year.YearSetup.launched");
  const locale = useLocale();
  const days = Math.max(0, daysFromToday(planningEndsOn.slice(0, 10)) ?? 0);
  // "11 Jan": the moment speaks in days and months; the year is the one just launched.
  const short = (iso: string) =>
    formatDateParts(
      `${iso.slice(0, 10)}T12:00:00Z`,
      { day: "numeric", month: "short", timeZone: "UTC" },
      "–",
      locale
    );
  const told = useCount(people, 500, 900);
  const left = useCount(days, 700, 800);

  return (
    <>
      <Stage faces={faces} hues={hues} />
      <div className="grid justify-items-center gap-2 px-8 pt-6 text-center">
        <DialogTitle className="type-display text-foreground">
          {t("title", { name })}
        </DialogTitle>
        <DialogDescription className="type-body text-foreground">
          {t("told", { count: told })}
        </DialogDescription>
      </div>
      <div className="mx-6 mt-6 grid grid-cols-2 gap-3">
        <Fact label={t("goalsLabel", { day: short(planningEndsOn) })}>
          <span className="tabular-nums">{left}</span>{" "}
          {t("days", { count: days })}
        </Fact>
        <Fact label={t("reviewsLabel")}>{short(reviewOpensOn)}</Fact>
      </div>
      <div className="p-6">
        <Button size="lg" className="w-full" onClick={onOpenYear}>
          {t("open")}
          <ArrowRight className="size-4 rtl:rotate-180" />
        </Button>
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-1 rounded-control bg-inlay px-5 py-4">
      <span className="type-control-strong text-foreground/75">{label}</span>
      <span className="type-display text-foreground">{children}</span>
    </div>
  );
}

/** A number that counts up from zero after `delay` ms, over `duration` ms, easing out. */
function useCount(to: number, delay: number, duration: number) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start - delay) / duration));
      setValue(Math.round(to * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, delay, duration]);
  return value;
}

/** Where the faces sit around the rocket: an ellipse, the centre left clear, a little jitter so it reads as a crowd. */
const SPOTS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 2 ? 0.12 : -0.08);
  const reach = i % 3 === 0 ? 1 : i % 3 === 1 ? 0.78 : 0.9;
  return {
    x: 50 + Math.cos(angle) * 40 * reach,
    y: 50 + Math.sin(angle) * 36 * reach,
    big: i % 4 === 0,
  };
});

/** The band: faces pop in and drift, the rocket disc lands and bobs, two rings spread, confetti bursts and falls. */
function Stage({ faces, hues, icon }: { faces: LaunchedFace[]; hues: string[]; icon?: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const shown = faces.slice(0, SPOTS.length);
  const photos = usePhotos(shown.map((f) => f.photoUrl));

  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    const all = <T extends HTMLElement>(selector: string) => [
      ...root.querySelectorAll<T>(selector),
    ];
    root.querySelector<HTMLElement>("[data-disc]")?.animate?.(
      [
        { transform: "scale(0.3) translateY(30px)", opacity: 0 },
        { transform: "scale(1.1) translateY(-4px)", opacity: 1, offset: 0.65 },
        { transform: "scale(1) translateY(0)", opacity: 1 },
      ],
      { duration: 620, easing: "cubic-bezier(.2,.9,.3,1.25)", fill: "both" }
    );
    root
      .querySelector<HTMLElement>("[data-rocket]")
      ?.animate?.(
        [
          { transform: "translateY(2px) rotate(-3deg)" },
          { transform: "translateY(-4px) rotate(3deg)" },
        ],
        {
          duration: 900,
          delay: 620,
          direction: "alternate",
          iterations: Infinity,
          easing: "ease-in-out",
        }
      );
    all("[data-ring]").forEach((ring, i) =>
      ring.animate?.(
        [
          { transform: "scale(1)", opacity: 0.5 },
          { transform: "scale(2.6)", opacity: 0 },
        ],
        {
          duration: 1300,
          delay: 320 + i * 320,
          easing: "ease-out",
          fill: "both",
        }
      )
    );
    all("[data-face]").forEach((face, i) => {
      face.animate?.(
        [
          { transform: "scale(0)", opacity: 0 },
          { transform: "scale(1.15)", opacity: 1, offset: 0.7 },
          { transform: "scale(1)", opacity: 1 },
        ],
        { duration: 420, delay: 380 + i * 55, easing: "ease-out", fill: "both" }
      );
      face.firstElementChild?.animate?.(
        [{ transform: "translateY(-3px)" }, { transform: "translateY(3px)" }],
        {
          duration: 1800 + (i % 5) * 260,
          delay: (i % 7) * 140,
          direction: "alternate",
          iterations: Infinity,
          easing: "ease-in-out",
        }
      );
    });
    all("[data-confetti]").forEach((bit, i, list) => {
      const angle = -Math.PI / 2 + (i / list.length - 0.5) * Math.PI * 1.7;
      const reach = 90 + ((i * 37) % 110);
      const dx = Math.cos(angle) * reach,
        dy = Math.sin(angle) * reach * 0.8;
      const spin = (i % 2 ? 1 : -1) * (360 + ((i * 53) % 360));
      bit.animate?.(
        [
          { transform: "translate(0,0) rotate(0) scale(0.4)", opacity: 1 },
          {
            transform: `translate(${dx}px, ${dy}px) rotate(${spin / 2}deg) scale(1)`,
            opacity: 1,
            offset: 0.35,
          },
          {
            transform: `translate(${dx * 1.25}px, ${dy + 190}px) rotate(${spin}deg) scale(0.9)`,
            opacity: 0,
          },
        ],
        {
          duration: 1700 + (i % 4) * 180,
          delay: 260 + (i % 6) * 30,
          easing: "cubic-bezier(.2,.7,.4,1)",
          fill: "both",
        }
      );
    });
  }, []);

  const colours = hues.length ? hues : ["var(--primary)"];
  return (
    <div
      ref={stage}
      aria-hidden
      className="relative h-[200px] overflow-hidden bg-[color-mix(in_oklab,var(--primary)_10%,var(--card))]"
    >
      {shown.map((face, i) => {
        const spot = SPOTS[i]!;
        return (
          <span
            key={face.id}
            data-face
            className="absolute -translate-x-1/2 -translate-y-1/2 opacity-0"
            style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
          >
            <span className="block rounded-full ring-2 ring-card">
              <PersonAvatar
                name={face.name}
                photo={face.photoUrl ? photos.get(face.photoUrl) : null}
                hue={face.hue}
                size={spot.big ? "md" : "sm"}
              />
            </span>
          </span>
        );
      })}
      <div className="absolute left-1/2 top-1/2 grid size-[92px] -translate-x-1/2 -translate-y-1/2 place-items-center">
        {[0, 1].map((i) => (
          <span
            key={i}
            data-ring
            className="absolute inset-0 rounded-full border-2 border-primary opacity-0"
          />
        ))}
        {Array.from({ length: 30 }, (_, i) => (
          <span
            key={i}
            data-confetti
            className={
              i % 3
                ? "absolute h-2.5 w-1.5 rounded-detail opacity-0"
                : "absolute size-2 rounded-full opacity-0"
            }
            style={{ background: colours[i % colours.length] }}
          />
        ))}
        <span
          data-disc
          className="relative grid size-[92px] place-items-center rounded-full bg-primary text-primary-foreground opacity-0 shadow-[0_10px_30px_color-mix(in_oklab,var(--primary)_45%,transparent)]"
        >
          <span data-rocket className="block">
            {icon ?? <Rocket className="size-10" />}
          </span>
        </span>
      </div>
    </div>
  );
}

/**
 * The moment after a release, in the same grammar as the launch: the people it reached pop in around the disc, the
 * count of results out ticks up, what was looked at and what is still being written, and where to see how it ended.
 */
export function ResultsOut({ open, count, lookedAt, changed, stillWriting, faces, onClose }: {
  open: boolean;
  count: number;
  lookedAt: number;
  changed: number;
  stillWriting: number;
  faces: LaunchedFace[];
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent showCloseButton={false} className="w-[min(32rem,calc(100vw-2rem))] max-w-none gap-0 overflow-hidden p-0 sm:max-w-none">
        <OutMoment count={count} lookedAt={lookedAt} changed={changed} stillWriting={stillWriting} faces={faces} />
      </DialogContent>
    </Dialog>
  );
}

function OutMoment({ count, lookedAt, changed, stillWriting, faces }: { count: number; lookedAt: number; changed: number; stillWriting: number; faces: LaunchedFace[] }) {
  const t = useTranslations("year.Release.out");
  const out = useCount(count, 500, 900);
  return (
    <>
      <Stage faces={faces} hues={[]} icon={<Send className="size-10" />} />
      <div className="grid justify-items-center gap-2 px-8 pt-6 text-center">
        <DialogTitle className="type-display text-foreground">{t("title", { count: out })}</DialogTitle>
        <DialogDescription className="type-body text-foreground">{t("told")}</DialogDescription>
      </div>
      <div className="mx-6 mt-6 grid grid-cols-2 gap-3">
        <Fact label={t("lookedAtLabel")}>{t("lookedAt", { count: lookedAt, changed })}</Fact>
        <Fact label={t("writingLabel")}>{stillWriting}</Fact>
      </div>
      <div className="p-6">
        <Button asChild size="lg" className="w-full">
          <a href={buildShellUrl("/core/insights/performance").toString()}>{t("seeHow")}<ArrowRight className="size-4 rtl:rotate-180" /></a>
        </Button>
      </div>
    </>
  );
}
