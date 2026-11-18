"use client";

import { useTranslations } from "next-intl";
import { Route, X } from "@repo/ds/icons";
import { Button } from "@repo/ds/components/ui/button";
import { startTour } from "../tours/tour-model";
import { useTourBoard } from "../tours/tours";
import { HelpMenu } from "./help-menu";
import { SetupFoot } from "./setup-foot";

/**
 * The sidebar's foot: a screen's tour on offer while it is, else the company's setup (D-93), which Settings leaves out;
 * Help below them (B-521).
 */
export function SidebarFoot({
  collapsed,
  setup,
}: {
  collapsed: boolean;
  setup: boolean;
}) {
  const { offer, running } = useTourBoard();
  return (
    <div className="grid gap-2">
      {offer && !running ? <TourOfferFoot collapsed={collapsed} /> : setup ? <SetupFoot collapsed={collapsed} /> : null}
      <HelpMenu collapsed={collapsed} />
    </div>
  );
}

/**
 * Show me around (B-518, B-090): on the first visit to a screen with its own tour, the sidebar's foot offers it, never
 * starting it by itself. × is Not now, for good. Nothing while a tour runs or the screen has none.
 */
function TourOfferFoot({ collapsed }: { collapsed: boolean }) {
  const t = useTranslations("auth.tours");
  const { offer } = useTourBoard();
  if (!offer) return null;
  const title = t("offer", { name: offer.name, count: offer.steps });
  const start = () => startTour(offer.tour);

  if (collapsed)
    return (
      <button
        type="button"
        aria-label={`${t("showMeAround")}: ${title}`}
        onClick={start}
        className="mx-auto grid size-10 place-items-center rounded-control text-primary-ink outline-none hover:bg-inlay/60 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Route className="size-[18px]" aria-hidden />
      </button>
    );

  return (
    <section
      aria-label={title}
      className="grid gap-2.5 rounded-control bg-card py-3 ps-3.5 pe-3 ring-1 ring-border"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Route className="size-4 shrink-0 text-primary-ink" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">
          {title}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="-my-1 -me-1 text-muted-foreground"
          aria-label={t("notNow")}
          onClick={offer.dismiss}
        >
          <X aria-hidden />
        </Button>
      </div>
      <Button type="button" size="sm" className="w-full" onClick={start}>
        {t("showMeAround")}
      </Button>
    </section>
  );
}
