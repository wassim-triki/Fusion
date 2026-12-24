"use client";

import { useEffect, useState, type CSSProperties, type Ref } from "react";
import { useTranslations } from "next-intl";
import { useGuidance } from "@repo/api/query";
import { useFusionViewer } from "@repo/api/react";
import {
  AskFusionMark,
  Check,
  HelpCircle,
  RefreshCw,
  Route,
} from "@repo/ds/icons";
import { Kbd } from "@repo/ds/components/ui/kbd";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/ds/components/ui/popover";
import { Switch } from "@repo/ds/components/ui/switch";
import { cn } from "@repo/ds/lib/utils";
import { useAuth } from "../auth-context";
import { useViewAs } from "../view-as";
import type { TourEntry } from "../tours/directory";
import { takeTour, useLearnFusion } from "../tours/learn";
import { useTourBoard } from "../tours/tours";
import { canAskFusion, openAskFusion } from "./ask-fusion-model";

const HUE: Record<TourEntry["module"], string> = {
  home: "var(--primary)",
  core: "var(--identity-2)",
  performance: "var(--identity-1)",
};
const CONFIRM_FOR_MS = 4000;

/** Typing in a field keeps its own "?". */
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/**
 * Help at the sidebar's foot (B-521, D-93's second half): Ask Fusion, then Learn Fusion, every tour the person can
 * take, this page's first, those seen ticked; and their tours' switches, Start my tours over and Offer tours on new
 * pages. "?" opens it.
 */
export function HelpMenu({ collapsed, triggerRef }: { collapsed: boolean; triggerRef?: Ref<HTMLButtonElement> }) {
  const t = useTranslations("auth.help");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key !== "?" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        typing(event.target)
      )
        return;
      event.preventDefault();
      setOpen((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          ref={triggerRef}
          type="button"
          aria-label={collapsed ? t("help") : undefined}
          className={cn(
            "relative flex w-full items-center gap-3 rounded-control px-2.5 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
            open
              ? "bg-inlay text-foreground"
              : "text-muted-foreground hover:bg-inlay/60 hover:text-foreground",
            collapsed && "justify-center"
          )}
        >
          <HelpCircle className="size-4 shrink-0" aria-hidden />
          {!collapsed ? (
            <>
              <span className="flex-1 truncate text-start">{t("help")}</span>
              <Kbd>?</Kbd>
            </>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        className="grid max-h-[min(42rem,calc(100vh-6rem))] w-93 max-w-[calc(100vw-1rem)] gap-1.5 overflow-auto px-4 pt-2.5 pb-3"
        aria-label={t("help")}
      >
        {open ? <HelpBody onDone={() => setOpen(false)} /> : null}
      </PopoverContent>
    </Popover>
  );
}

function HelpBody({ onDone }: { onDone: () => void }) {
  const t = useTranslations("auth.help");
  const tt = useTranslations("auth.tours");
  const { viewer } = useFusionViewer();
  const { user } = useAuth();
  const viewing = useViewAs();
  const learn = useLearnFusion();
  const { running } = useTourBoard();
  const { guidance, update } = useGuidance({
    enabled: Boolean(user?.tenantId) && !viewing,
  });
  const [startedOver, setStartedOver] = useState(false);
  const canAsk = canAskFusion(viewer, Boolean(viewing));

  useEffect(() => {
    if (!startedOver) return;
    const timer = window.setTimeout(
      () => setStartedOver(false),
      CONFIRM_FOR_MS
    );
    return () => window.clearTimeout(timer);
  }, [startedOver]);

  const take = (entry: TourEntry, here: boolean) => {
    onDone();
    takeTour(entry, here);
  };
  const name = (entry: TourEntry) => tt(`names.${entry.name}` as never);
  const total = learn.all.length;

  const row = (entry: TourEntry, here: boolean) => {
    const seen = learn.seen(entry.id);
    const Icon = entry.icon;
    const hue = here ? "var(--primary)" : HUE[entry.module];
    return (
      <button
        key={entry.id}
        type="button"
        onClick={() => take(entry, here)}
        disabled={running === entry.id}
        className={cn(
          "-mx-2 flex min-h-11 items-center gap-3 rounded-inset px-2 py-1.5 text-start outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
          here && "bg-inlay"
        )}
      >
        <span
          style={{ "--h": hue } as CSSProperties}
          className="grid size-7 shrink-0 place-items-center rounded-detail bg-[color:color-mix(in_oklab,var(--h)_15%,var(--inlay))] text-[color:var(--h)]"
        >
          <Icon className="size-[15px]" aria-hidden />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {name(entry)}
        </span>
        {here && running !== entry.id ? (
          <span className="inline-flex h-7 items-center rounded-full bg-primary px-3 text-[13px] font-semibold text-primary-foreground">
            {tt("showMeAround")}
          </span>
        ) : seen ? (
          <span className="inline-flex items-center gap-1 type-meta text-muted-foreground">
            <Check className="size-3.5 text-success" aria-hidden />
            {t("seen")}
          </span>
        ) : (
          <span className="type-meta text-muted-foreground tabular-nums">
            {t("steps", { count: entry.steps })}
          </span>
        )}
      </button>
    );
  };
  const group = (label: string, entries: TourEntry[], here = false) =>
    entries.length ? (
      <div className="grid gap-0.5" role="group" aria-label={label}>
        <p className="pt-1.5 pb-0.5 type-meta text-muted-foreground">{label}</p>
        {entries.map((entry) => row(entry, here))}
      </div>
    ) : null;

  const startOver = () => {
    update((current) => ({
      ...current,
      tours: {},
      active: null,
      toursOff: false,
    }));
    setStartedOver(true);
  };

  return (
    <>
      {canAsk ? (
        <>
          <button
            type="button"
            onClick={() => {
              onDone();
              openAskFusion();
            }}
            className="-mx-2 flex items-center gap-2.5 rounded-inset px-2 py-1.5 text-start text-sm font-medium outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="grid size-[18px] place-items-center rounded-full bg-primary text-primary-foreground">
              <AskFusionMark className="size-3" aria-hidden />
            </span>
            <span className="flex-1">{t("askFusion")}</span>
            <Kbd>Ctrl J</Kbd>
          </button>
          <div className="h-px bg-border" />
        </>
      ) : null}

      <div className="flex items-baseline justify-between gap-3 pt-2">
        <p className="text-[15.5px] font-semibold">{t("learn")}</p>
        {total ? (
          <span className="type-meta text-muted-foreground tabular-nums">
            {t("seenCount", { seen: learn.seenCount, total })}
          </span>
        ) : null}
      </div>
      {learn.pending ? (
        <div className="grid gap-1.5" aria-busy>
          {[0.8, 0.6, 0.7].map((w) => (
            <div
              key={w}
              className="h-9 rounded-inset bg-foreground/[0.06]"
              style={{ width: `${w * 100}%` }}
            />
          ))}
        </div>
      ) : total ? (
        <div className="grid gap-1">
          {group(t("onThisPage"), learn.here, true)}
          {group(t("fusion"), learn.home)}
          {group(t("core"), learn.core)}
          {group(t("performance"), learn.performance)}
        </div>
      ) : (
        <p className="py-1 text-sm text-muted-foreground">{t("none")}</p>
      )}

      <div className="mt-1 h-px bg-border" />
      <button
        type="button"
        onClick={startOver}
        className="-mx-2 flex items-center gap-2.5 rounded-inset px-2 py-1.5 text-start text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        {startedOver ? (
          <Check className="size-4 text-success" aria-hidden />
        ) : (
          <RefreshCw className="size-4 text-muted-foreground" aria-hidden />
        )}
        <span className="flex-1" aria-live="polite">
          {startedOver ? t("startedOver") : t("startOver")}
        </span>
      </button>
      <label className="-mx-2 flex cursor-pointer items-center gap-2.5 rounded-inset px-2 py-1.5 text-sm hover:bg-accent">
        <Route className="size-4 text-muted-foreground" aria-hidden />
        <span className="flex-1">{t("offerTours")}</span>
        <Switch
          checked={!guidance.toursOff}
          onCheckedChange={(on) =>
            update((current) => ({ ...current, toursOff: !on }))
          }
        />
      </label>
    </>
  );
}
