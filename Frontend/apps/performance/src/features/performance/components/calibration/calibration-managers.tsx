"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { CalibrationCardDto, CalibrationDto, CalibrationManagerDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Check, ChevronDown } from "@repo/ds/icons";
import { AsyncButton } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { FlowSection } from "../year/step-flow";
import { ChangeForm, LevelMark, firstName, useFlagWords, type FlagActions } from "./flag-card";

type FlagKind = CalibrationCardDto["flag"]["kind"];

/** A manager's one flag: how they rate against everyone if they lean, else what their flagged reviews mostly share. */
function leaning(cards: CalibrationCardDto[]): FlagKind | null {
  const kinds = cards.map((c) => c.flag.kind);
  const lean = kinds.find((k) => k === "ratesHigh" || k === "ratesLow");
  if (lean) return lean;
  const counts = new Map<FlagKind, number>();
  for (const k of kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/**
 * By manager (D-186): each manager's average rating against everyone's on a short track, how many of their reviews are
 * still to look at, and, opened, those reviews to keep or change in place.
 */
export function CalibrationManagers({ calibration, actions }: { calibration: CalibrationDto; actions: FlagActions }) {
  const t = useTranslations("calibration.Managers");
  const locale = useLocale();
  const one = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const scale = [...calibration.scale].sort((a, b) => a.value - b.value);
  const lowest = scale[0]?.value ?? 1;
  const span = Math.max(1, (scale[scale.length - 1]?.value ?? 1) - lowest);
  const along = (average: number) => `${Math.max(0, Math.min(1, (average - lowest) / span)) * 100}%`;
  const firstWithFlags = calibration.managers.find((m) => m.toLookAt > 0)?.employeeId ?? null;
  const open = chosen === undefined ? firstWithFlags : chosen;
  const average = calibration.everyoneAverage;

  return (
    <FlowSection title={t("title")} right={average === null ? undefined : t("against", { average: one.format(average) })}>
      <div className="-mx-6 grid">
        {calibration.managers.map((manager) => {
          const cards = calibration.flagged.filter((c) => c.reviewerEmployeeId === manager.employeeId);
          const toLook = cards.filter((c) => !c.decision);
          const isOpen = open === manager.employeeId && toLook.length > 0;
          const kind = leaning(cards);
          return (
            <div key={manager.employeeId} className="border-t border-border first:border-t-0">
              <ManagerRow manager={manager} kind={kind} expandable={toLook.length > 0} isOpen={isOpen} average={one.format(manager.average)}
                dot={along(manager.average)} tick={average === null ? null : along(average)}
                onToggle={() => setChosen(isOpen ? null : manager.employeeId)} />
              {isOpen ? (
                <div className="grid gap-2 px-6 pb-4 ps-[72px] animate-in fade-in-0 duration-200">
                  {toLook.map((card) => <ManagerFlag key={card.reviewId} card={card} actions={actions} />)}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </FlowSection>
  );
}

function ManagerRow({ manager, kind, expandable, isOpen, average, dot, tick, onToggle }: {
  manager: CalibrationManagerDto;
  kind: FlagKind | null;
  expandable: boolean;
  isOpen: boolean;
  average: string;
  dot: string;
  tick: string | null;
  onToggle: () => void;
}) {
  const t = useTranslations("calibration.Managers");
  return (
    <button type="button" aria-expanded={expandable ? isOpen : undefined} disabled={!expandable} onClick={onToggle}
      className={cn("grid w-full grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_48px_minmax(0,1fr)_minmax(0,0.8fr)_16px] items-center gap-4 px-6 py-3.5 text-start transition-colors",
        expandable && "hover:bg-inlay/50")}>
      <span className="flex min-w-0 items-center gap-3">
        <PersonInitials name={manager.name} id={manager.employeeId} size="md" />
        <span className="grid min-w-0">
          <b className="truncate type-subsection-title text-foreground">{manager.name}</b>
          <span className="truncate type-body text-muted-foreground">
            {manager.team ? t("teamPeople", { team: manager.team, count: manager.people }) : t("people", { count: manager.people })}
          </span>
        </span>
      </span>
      <span className="relative h-1.5 rounded-full bg-inlay" aria-hidden>
        {tick ? <i className="absolute -top-[5px] block h-4 w-0.5 rounded-full bg-foreground" style={{ insetInlineStart: tick }} /> : null}
        <i className="absolute top-1/2 block size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_0_3px_var(--card)] rtl:translate-x-1/2" style={{ insetInlineStart: dot }} />
      </span>
      <b className="type-subsection-title tabular-nums text-foreground">{average}</b>
      <span className="type-subsection-title text-warning">{kind ? t(`flag.${kind}`) : null}</span>
      <span className="type-body text-foreground">{manager.toLookAt > 0 ? t("toLookAt", { count: manager.toLookAt }) : t("ready")}</span>
      {expandable ? <ChevronDown aria-hidden className={cn("size-4 text-muted-foreground transition-transform", isOpen && "rotate-180")} /> : <span />}
    </button>
  );
}

/** One of a manager's flagged people, with why, the level, and Keep or Change in place. */
function ManagerFlag({ card, actions }: { card: CalibrationCardDto; actions: FlagActions }) {
  const t = useTranslations("calibration.FlagCard");
  const words = useFlagWords(actions.scale);
  const [changing, setChanging] = useState(false);
  return (
    <div className="grid gap-3 rounded-inset bg-inlay px-4 py-3">
      <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)_auto_auto] items-center gap-4">
        <span className="flex min-w-0 items-center gap-2.5">
          <PersonInitials name={card.name} id={card.employeeId} size="sm" />
          <b className="truncate type-subsection-title text-foreground">{card.name}</b>
        </span>
        <span className="type-body text-foreground">{words.full(card)}</span>
        <LevelMark value={card.rating} scale={actions.scale} />
        <span className="flex items-center gap-2">
          <AsyncButton variant="outline" size="sm" pending={actions.pending} aria-label={t("keepFor", { name: firstName(card.name), level: words.level(card.rating) })} onClick={() => void actions.onKeep(card)}>
            <Check aria-hidden className="size-4" />{t("keepShort")}
          </AsyncButton>
          <Button variant="outline" size="sm" aria-label={t("changeFor", { name: firstName(card.name) })} onClick={() => setChanging((on) => !on)}>{t("changeShort")}</Button>
        </span>
      </div>
      {changing ? <ChangeForm card={card} actions={actions} onCancel={() => setChanging(false)} /> : null}
    </div>
  );
}
