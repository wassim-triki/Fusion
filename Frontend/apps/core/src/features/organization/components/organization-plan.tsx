"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { OrganizationChangeDto, OrgChartDto, OrgChartPersonDto, WorkforceChangeDto } from "@repo/api";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Skeleton, cn } from "@repo/ds";
import { useFormat } from "@repo/ds/lib/use-format";
import { AlertTriangle, ArrowRight, Network, Plus } from "@repo/ds/icons";
import { CancelChangeDialog, changeDay, useDescribeChange } from "@/features/people/changes/coming-up";
import { Monogram } from "@/features/people/components/workforce-ui";
import { addDays, dayIndex } from "@/features/org-chart/model/org-chart-model";
import { useOrganizationEvents } from "./organization-words";
import { useOrganizationMutations, useOrganizationUnit } from "../api/use-organization";

/** A planned change as Plan shows it: its day on the chart, who or what moves, from and to. */
interface PlanCard {
  key: string;
  /** The day the chart shows it. */
  day: string;
  /** The day written on it (a leaver's last day). */
  shownDay: string;
  who: { name: string; photoUrl: string | null } | null;
  unit: string | null;
  title: string;
  from: string | null;
  to: string | null;
  plannedBy: string | null;
  person: WorkforceChangeDto | null;
  unitChange: OrganizationChangeDto | null;
}

function usePlanCards(people: WorkforceChangeDto[], units: OrganizationChangeDto[], today: string, photos: ReadonlyMap<string, string | null>): PlanCard[] {
  const describe = useDescribeChange();
  const events = useOrganizationEvents();
  return useMemo(() => {
    const cards: PlanCard[] = [
      ...people.filter((change) => change.effectiveDate > today).map((change): PlanCard => {
        const d = change.details;
        const [from, to] = d.managerChanged ? [d.managerFrom?.displayName ?? null, d.managerTo?.displayName ?? null]
          : d.unitChanged ? [d.unitFrom, d.unitTo]
          : d.titleChanged ? [d.titleFrom, d.titleTo]
          : [null, null];
        return {
          key: `p-${change.id}`,
          day: change.effectiveDate,
          shownDay: changeDay(change),
          who: { name: change.person.displayName, photoUrl: photos.get(change.person.employeeKey) ?? null },
          unit: null,
          title: `${change.person.displayName} · ${describe(change)}`,
          from,
          to,
          plannedBy: change.createdBy,
          person: change,
          unitChange: null,
        };
      }),
      ...units.filter((change) => !change.isCancelled && change.effectiveDate > today).map((change): PlanCard => {
        const moved = change.before?.parent?.id !== change.after?.parent?.id;
        return {
          key: `u-${change.id}`,
          day: change.effectiveDate,
          shownDay: change.effectiveDate,
          who: null,
          unit: change.unitName,
          title: `${change.unitName} · ${events.label(change)}`,
          from: moved ? change.before?.parent?.name ?? null : change.before?.name ?? null,
          to: moved ? change.after?.parent?.name ?? null : change.after?.name ?? null,
          plannedBy: null,
          person: null,
          unitChange: change,
        };
      }),
    ];
    return cards.sort((a, b) => a.shownDay.localeCompare(b.shownDay) || a.title.localeCompare(b.title));
  }, [people, units, today, photos, describe, events]);
}

/** First days of the months from today to `last` (six at least). */
function monthsAhead(today: string, last: string): string[] {
  const [y, m] = today.split("-").map(Number) as [number, number];
  const months: string[] = [];
  for (let i = 1; ; i++) {
    const day = new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 10);
    months.push(day);
    if (i >= 6 && day > last) return months;
    if (i > 36) return months;
  }
}

/**
 * Organization's Plan (D-131): the months ahead as a line, a marker per planned change, and a card per change with its
 * day, what moves, from and to, who planned it, See the chart that day and Cancel it. With nothing planned, the chart
 * fades behind one move drawn mid-way, and Plan a change.
 */
export function OrganizationPlan({
  people, units, today, loading, query, chart, canPlan, canCancel, canCancelUnits, onSeeDay, onPlan,
}: {
  people: WorkforceChangeDto[];
  units: OrganizationChangeDto[];
  today: string;
  loading: boolean;
  /** The header's search: cards whose words contain it. */
  query: string;
  /** Today's chart, for the faded chart behind "Nothing planned". */
  chart: OrgChartDto | undefined;
  canPlan: boolean;
  canCancel: boolean;
  /** Units' planned changes are the structure's managers' to cancel. */
  canCancelUnits: boolean;
  onSeeDay: (day: string) => void;
  onPlan: () => void;
}) {
  const t = useTranslations("organization.plan");
  const format = useFormat();
  const photos = useMemo(() => new Map((chart?.people ?? []).map((person) => [person.employeeKey, person.photoUrl])), [chart]);
  const all = usePlanCards(people, units, today, photos);
  const needle = query.trim().toLocaleLowerCase();
  const cards = needle ? all.filter((card) => [card.title, card.from, card.to].some((words) => words?.toLocaleLowerCase().includes(needle))) : all;
  const [cancelling, setCancelling] = useState<WorkforceChangeDto | null>(null);
  const [cancellingUnit, setCancellingUnit] = useState<OrganizationChangeDto | null>(null);

  if (loading) {
    return (
      <div className="grid gap-5 p-5" aria-busy>
        <Skeleton className="h-[106px] rounded-surface" />
        <div className="grid grid-cols-2 gap-5"><Skeleton className="h-64 rounded-surface" /><Skeleton className="h-64 rounded-surface" /></div>
      </div>
    );
  }
  if (!all.length) return <NothingPlanned chart={chart} canPlan={canPlan} onPlan={onPlan} />;
  if (!cards.length) return <p className="p-8 type-body text-muted-foreground">{t("noMatch", { query: query.trim() })}</p>;

  const last = cards[cards.length - 1]!.shownDay;
  const months = monthsAhead(today, last);
  const end = months[months.length - 1]!;
  const span = dayIndex(end) - dayIndex(today);
  // Today sits at the line's start, the last month at its end, with room for their labels.
  const at = (day: string) => 4 + (92 * (dayIndex(day) - dayIndex(today))) / span;
  // Changes a few days apart would share a spot: each marker keeps at least its own width from the one before (B-491).
  const spots = cards.reduce<number[]>((placed, card) => {
    const want = at(card.shownDay);
    placed.push(placed.length ? Math.max(want, placed[placed.length - 1]! + 2.6) : want);
    return placed;
  }, []);
  const weekday = (day: string) => format.parts(day, { weekday: "long" });
  const inDays = (day: string) => dayIndex(day) - dayIndex(today);

  return (
    <div className="h-full overflow-y-auto p-5">
      <section className="rounded-surface bg-card px-8 pt-5 pb-3.5" aria-label={t("line")}>
        <div className="relative h-[74px]">
          <span aria-hidden className="absolute inset-x-0 top-[26px] h-0.5 bg-border" />
          <span className="absolute top-0 -translate-x-1/2 type-meta font-semibold rtl:translate-x-1/2" style={{ insetInlineStart: `${at(today)}%` }}>
            {t("today", { date: format.date(today) })}
          </span>
          <span aria-hidden className="absolute top-5 h-3.5 w-0.5 bg-foreground/40" style={{ insetInlineStart: `${at(today)}%` }} />
          {months.map((month) => (
            <span key={month}>
              <span aria-hidden className="absolute top-5 h-3.5 w-0.5 bg-border" style={{ insetInlineStart: `${at(month)}%` }} />
              <span className="absolute top-10 -translate-x-1/2 type-meta text-muted-foreground rtl:translate-x-1/2" style={{ insetInlineStart: `${at(month)}%` }}>
                {month.endsWith("-01-01") ? format.parts(month, { month: "short", year: "numeric" }) : format.parts(month, { month: "short" })}
              </span>
            </span>
          ))}
          {cards.map((card, index) => (
            <button
              key={card.key}
              type="button"
              title={`${format.date(card.shownDay, { year: "always" })} · ${card.title}`}
              onClick={() => document.getElementById(`plan-${card.key}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" })}
              className="absolute top-[15px] grid size-6 -translate-x-1/2 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground shadow-[0_0_0_4px_var(--card)] rtl:translate-x-1/2"
              style={{ insetInlineStart: `${spots[index]}%` }}
            >
              {index + 1}
            </button>
          ))}
        </div>
      </section>
      <div className="mt-5 grid grid-cols-2 items-stretch gap-5 max-lg:grid-cols-1">
        {cards.map((card, index) => (
          <section key={card.key} id={`plan-${card.key}`} className="flex flex-col gap-4 rounded-surface bg-card px-6 pt-6 pb-4">
            <div className="flex items-start gap-3">
              <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{index + 1}</span>
              <div className="grid">
                <span className="font-editorial text-[26px] leading-tight">{format.date(card.shownDay, { year: "always" })}</span>
                <span className="type-meta text-muted-foreground">{t("when", { day: weekday(card.shownDay), count: inDays(card.shownDay) })}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {card.who ? <Monogram name={card.who.name} photoUrl={card.who.photoUrl} size="md" /> : (
                <span className="grid size-9 shrink-0 place-items-center rounded-control bg-inlay text-muted-foreground"><Network className="size-4" /></span>
              )}
              <span className="font-editorial text-lg leading-snug">{card.title}</span>
            </div>
            {card.from || card.to ? (
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-nested bg-inlay px-2.5 py-1.5 type-meta">{card.from ?? t("nobody")}</span>
                <ArrowRight aria-hidden className="size-4 text-muted-foreground rtl:rotate-180" />
                <span className="rounded-nested bg-primary-tint px-2.5 py-1.5 type-meta">{card.to ?? t("nobody")}</span>
              </div>
            ) : null}
            <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3.5">
              {card.plannedBy ? <span className="type-meta text-muted-foreground">{t("plannedBy", { name: card.plannedBy })}</span> : null}
              <span className="ms-auto flex items-center gap-2">
                {canCancel && card.person?.canCancel ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setCancelling(card.person)}>{t("cancel")}</Button>
                ) : canCancelUnits && card.unitChange ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setCancellingUnit(card.unitChange)}>{t("cancel")}</Button>
                ) : null}
                <Button type="button" variant="outline" size="sm" onClick={() => onSeeDay(card.day)}>
                  <Network className="size-3.5" />
                  {t("seeChart", { date: format.date(card.shownDay) })}
                </Button>
              </span>
            </div>
          </section>
        ))}
      </div>
      {cancelling ? <CancelChangeDialog change={cancelling} onClose={() => setCancelling(null)} /> : null}
      {cancellingUnit ? <CancelUnitChangeDialog change={cancellingUnit} onClose={() => setCancellingUnit(null)} /> : null}
    </div>
  );
}

/** A few cards of today's chart, drawn as its top: the leader, their reports, and the first report's team. */
function ghostChart(chart: OrgChartDto | undefined) {
  if (!chart?.people.length) return null;
  const people = chart.people;
  const root = people.filter((person) => !person.managerKey).sort((a, b) => b.totalCount - a.totalCount)[0];
  if (!root) return null;
  const under = (key: string) => people.filter((person) => person.managerKey === key).sort((a, b) => b.totalCount - a.totalCount);
  const second = under(root.employeeKey).slice(0, 5);
  const third = second[0] ? under(second[0].employeeKey).slice(0, 4) : [];
  const moving = third[third.length - 1] ?? second[second.length - 1] ?? null;
  return { root, second, third, moving };
}

const CARD_W = 168;
const STEP = 188;

function GhostCard({ person, x, y, className }: { person: OrgChartPersonDto; x: number; y: number; className?: string }) {
  return (
    <div className={cn("absolute flex h-[58px] items-center gap-2.5 rounded-control bg-card px-3 shadow-[inset_0_0_0_1px_var(--border)]", className)} style={{ left: x, top: y, width: CARD_W }}>
      <Monogram name={person.displayName} photoUrl={person.photoUrl} size="sm" />
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold">{person.displayName}</span>
        <span className="block truncate text-xs text-muted-foreground">{person.jobTitle}</span>
      </span>
    </div>
  );
}

function NothingPlanned({ chart, canPlan, onPlan }: { chart: OrgChartDto | undefined; canPlan: boolean; onPlan: () => void }) {
  const t = useTranslations("organization.plan");
  const ghost = ghostChart(chart);
  const width = Math.max(ghost ? Math.max(ghost.second.length, ghost.third.length) : 3, 3) * STEP;
  const x = (index: number, count: number) => (width - count * STEP) / 2 + index * STEP + 10;
  return (
    <div className="relative grid h-full place-items-center overflow-hidden">
      {ghost ? (
        <div aria-hidden className="absolute top-8 start-1/2 -translate-x-1/2 rtl:translate-x-1/2" style={{ width, height: 460 }}>
          <div className="absolute inset-0 opacity-45">
            <GhostCard person={ghost.root} x={(width - CARD_W) / 2} y={0} />
            {ghost.second.map((person, index) => <GhostCard key={person.employeeKey} person={person} x={x(index, ghost.second.length)} y={110} />)}
            {ghost.third.map((person, index) => (
              <GhostCard key={person.employeeKey} person={person} x={x(index, ghost.third.length)} y={220} className={person === ghost.moving ? "opacity-30" : undefined} />
            ))}
          </div>
          {ghost.moving ? (
            <>
              <svg className="absolute inset-0 overflow-visible" width={width} height={460}>
                <path
                  d={`M${x(ghost.third.length - 1, ghost.third.length) + CARD_W / 2} 250 C ${width * 0.9} 230, ${width * 0.92} 160, ${width - CARD_W / 2} 150`}
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  strokeDasharray="5 6"
                />
              </svg>
              <GhostCard person={ghost.moving} x={width - CARD_W + 30} y={90} className="rotate-[-1.5deg] border-2 border-dashed border-primary bg-popover shadow-overlay" />
            </>
          ) : null}
        </div>
      ) : null}
      <div className="relative z-10 mt-auto mb-16 grid justify-items-center gap-3.5 text-center">
        <p className="font-editorial text-[26px]">{t("none")}</p>
        {canPlan ? (
          <Button size="lg" onClick={onPlan}>
            <Plus className="size-4" />
            {t("planChange")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** The day Plan a change opens the chart on: the first of next month. */
export function planningDay(today: string): string {
  const [y, m] = today.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  return first > today ? first : addDays(today, 1);
}

/** Cancel a unit's planned change, reading the unit's version on that day first (the server refuses a stale one). */
function CancelUnitChangeDialog({ change, onClose }: { change: OrganizationChangeDto; onClose: () => void }) {
  const t = useTranslations("organization");
  const events = useOrganizationEvents();
  const format = useFormat();
  const unit = useOrganizationUnit(change.orgUnitId, change.effectiveDate, true);
  const mutations = useOrganizationMutations();
  const busy = mutations.cancelChange.isLoading;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("cancelChange.title", { event: events.label(change).toLowerCase() })}</DialogTitle>
          <DialogDescription>{t("cancelChange.description", { unit: change.unitName, date: format.date(change.effectiveDate, { year: "always" }) })}</DialogDescription>
        </DialogHeader>
        {unit.error ? (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" />
            <AlertTitle>{t("cancelChange.versionUnavailable")}</AlertTitle>
            <AlertDescription>{unit.error.message}</AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("cancelChange.keep")}</Button>
          <Button
            writes
            variant="destructive"
            disabled={!unit.data || busy}
            onClick={async () => {
              if (!unit.data || busy) return;
              try {
                await mutations.cancelChange.mutateAsync({ id: change.id, version: unit.data.version });
                toast.success(t("cancelChange.cancelled"));
                onClose();
              } catch {
                return;
              }
            }}
          >
            {t("cancelChange.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
