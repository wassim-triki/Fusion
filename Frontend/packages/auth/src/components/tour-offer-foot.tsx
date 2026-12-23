"use client";

import { useCallback, useId, useLayoutEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Route, X } from "@repo/ds/icons";
import { Button } from "@repo/ds/components/ui/button";
import { useCompanySetup } from "../company-setup";
import { startTour, type TourOffer } from "../tours/tour-model";
import { useTourBoard } from "../tours/tours";
import { HelpMenu } from "./help-menu";
import { SetupFoot } from "./setup-foot";

/**
 * The sidebar's foot: the company's setup on every page until it's put away (D-93, B-756), Settings too as two of its
 * steps are there; else a screen's tour on offer. Help below them (B-521).
 */
export function SidebarFoot({
  collapsed,
}: {
  collapsed: boolean;
}) {
  const { offer, running } = useTourBoard();
  const setup = useCompanySetup();
  const help = useRef<HTMLButtonElement>(null);
  const focusHelp = useCallback(() => help.current?.focus(), []);
  return (
    <div className="grid gap-2">
      {setup.show || setup.finished ? <SetupFoot collapsed={collapsed} /> : offer && !running ? <TourOfferFoot offer={offer} collapsed={collapsed} focusHelp={focusHelp} /> : null}
      <HelpMenu collapsed={collapsed} triggerRef={help} />
    </div>
  );
}

/**
 * Show me around (B-518, B-090): on the first visit to a screen with its own tour, the sidebar's foot offers it, never
 * starting it by itself. × is Not now, for good. Nothing while a tour runs or the screen has none.
 */
function TourOfferFoot({ offer, collapsed, focusHelp }: {
  offer: TourOffer;
  collapsed: boolean;
  focusHelp: () => void;
}) {
  const t = useTranslations("auth.tours");
  const titleId = useId();
  const region = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = region.current;
    return () => {
      if (element?.contains(document.activeElement)) focusHelp();
    };
  }, [collapsed, focusHelp]);
  const dismiss = () => {
    focusHelp();
    offer.dismiss();
  };
  const title = t("offer", { name: offer.name, count: offer.steps });
  const start = () => {
    focusHelp();
    startTour(offer.tour);
  };

  if (collapsed)
    return (
      <section ref={region} aria-label={title} className="grid justify-items-center">
        <button
          type="button"
          aria-label={`${t("showMeAround")}: ${title}`}
          title={`${t("showMeAround")}: ${title}`}
          onClick={start}
          className="mx-auto grid size-10 place-items-center rounded-control text-primary-ink outline-none hover:bg-inlay/60 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Route className="size-[18px]" aria-hidden />
        </button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t("notNow")} title={t("notNow")} onClick={dismiss}>
          <X aria-hidden />
        </Button>
      </section>
    );

  return (
    <section
      ref={region}
      aria-label={title}
      className="grid gap-2.5 rounded-control bg-card py-3 ps-3.5 pe-3 ring-1 ring-border"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Route className="size-4 shrink-0 text-primary-ink" aria-hidden />
        <span id={titleId} className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">
          {title}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="-my-1 -me-1 text-muted-foreground"
          aria-label={t("notNow")}
          onClick={dismiss}
        >
          <X aria-hidden />
        </Button>
      </div>
      <Button type="button" size="sm" className="w-full" aria-describedby={titleId} onClick={start}>
        {t("showMeAround")}
      </Button>
    </section>
  );
}
