"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePhotos } from "@repo/api/query";
import { Button } from "@repo/ds/components/ui/button";
import { DialogDescription, DialogTitle } from "@repo/ds/components/ui/dialog";
import { MomentDialog, MomentFact as Fact, MomentStage, useCountUp as useCount, type MomentFace } from "@repo/ds/moment";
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
    <MomentDialog open={open} onClose={onClose}>
        <Moment
          name={name}
          people={people}
          faces={faces}
          planningEndsOn={planningEndsOn}
          reviewOpensOn={reviewOpensOn}
          hues={hues}
          onOpenYear={onOpenYear}
        />
    </MomentDialog>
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
      <MomentStage faces={useFaces(faces)} hues={hues} icon={<Rocket className="size-10" />} />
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

/** The faces with their photos loaded, as the shared stage draws them. */
function useFaces(faces: LaunchedFace[]): MomentFace[] {
  const photos = usePhotos(faces.map((f) => f.photoUrl));
  return faces.map((f) => ({ id: f.id, name: f.name, hue: f.hue, photo: f.photoUrl ? photos.get(f.photoUrl) : null }));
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
    <MomentDialog open={open} onClose={onClose}>
      <OutMoment count={count} lookedAt={lookedAt} changed={changed} stillWriting={stillWriting} faces={faces} />
    </MomentDialog>
  );
}

function OutMoment({ count, lookedAt, changed, stillWriting, faces }: { count: number; lookedAt: number; changed: number; stillWriting: number; faces: LaunchedFace[] }) {
  const t = useTranslations("year.Release.out");
  const out = useCount(count, 500, 900);
  return (
    <>
      <MomentStage faces={useFaces(faces)} icon={<Send className="size-10" />} />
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
