"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { OrganizationChangeDto, OrgChartDto, OrgChartPersonDto, WorkforceChangeDto } from "@repo/api";
import { toast } from "@repo/ds/toast";
import { Alert, AlertDescription, AlertTitle, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, cn } from "@repo/ds";
import { PlanSkeleton } from "./organization-skeletons";
import { useFormat } from "@repo/ds/lib/use-format";
import { AlertTriangle, ArrowRight, Network, Plus, User, X } from "@repo/ds/icons";
import { CancelChangeDialog, changeDay, useDescribeChange } from "@/features/people/changes/coming-up";
import { Monogram } from "@/features/people/components/workforce-ui";
import { addDays, dayIndex } from "@/features/org-chart/model/org-chart-model";
import { useOrganizationEvents } from "./organization-words";
import { useOrganizationMutations, useOrganizationUnit } from "../api/use-organization";

interface Face { name: string; photoUrl: string | null }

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
  /** The title in two parts: who or what, and what happens. */
  name: string;
  what: string;
  from: string | null;
  to: string | null;
  /** Faces at both ends when the change is a new manager. */
  fromFace: Face | null;
  toFace: Face | null;
  plannedBy: string | null;
  plannedAt: string;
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
          name: change.person.displayName,
          what: describe(change),
          from,
          to,
          fromFace: d.managerChanged && d.managerFrom ? { name: d.managerFrom.displayName, photoUrl: photos.get(d.managerFrom.employeeKey) ?? null } : null,
          toFace: d.managerChanged && d.managerTo ? { name: d.managerTo.displayName, photoUrl: photos.get(d.managerTo.employeeKey) ?? null } : null,
          plannedBy: change.createdBy,
          plannedAt: change.approvedAt ?? change.createdAt,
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
          name: change.unitName,
          what: events.label(change),
          from: moved ? change.before?.parent?.name ?? null : change.before?.name ?? null,
          to: moved ? change.after?.parent?.name ?? null : change.after?.name ?? null,
          fromFace: null,
          toFace: null,
          plannedBy: null,
          plannedAt: change.createdAt,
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
 * day, what moves, from and to, when and who planned it, and actions to view it on that day or cancel it. With nothing planned, the chart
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

  if (loading) return <PlanSkeleton />;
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
          <span aria-hidden className="absolute top-[26px] h-0.5 rounded-full bg-primary/50" style={{ insetInlineStart: `${at(today)}%`, width: `${spots[spots.length - 1]! - at(today)}%` }} />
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
              className="absolute top-[13px] -translate-x-1/2 rounded-full shadow-[0_0_0_3px_var(--card)] outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring rtl:translate-x-1/2"
              style={{ insetInlineStart: `${spots[index]}%` }}
            >
              {card.who ? <Monogram name={card.who.name} photoUrl={card.who.photoUrl} size="xs" />
                : <span className="grid size-6 place-items-center rounded-full bg-inlay text-muted-foreground"><Network className="size-3" /></span>}
            </button>
          ))}
        </div>
      </section>
      <div className="mt-5 grid grid-cols-2 items-stretch gap-5 max-lg:grid-cols-1">
        {cards.map((card) => (
          <section key={card.key} id={`plan-${card.key}`} className="flex flex-col gap-5 rounded-surface bg-card px-6 pt-6 pb-4">
            <div className="flex items-start gap-4">
              <span className="grid w-[58px] shrink-0 overflow-hidden rounded-control border text-center" aria-hidden>
                <span className="bg-primary py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary-foreground">{format.parts(card.shownDay, { month: "short" })}</span>
                <span className="font-editorial text-[26px] leading-[1.35]">{format.parts(card.shownDay, { day: "numeric" })}</span>
              </span>
              <div className="grid min-w-0 flex-1 gap-0.5">
                <span className="truncate font-editorial text-[22px] leading-snug">{card.name}</span>
                <span className="type-body">{card.what}</span>
                <span className="type-meta text-muted-foreground">{t("when", { day: weekday(card.shownDay), count: inDays(card.shownDay) })}</span>
              </div>
              <time dateTime={card.plannedAt} className="shrink-0 text-end type-meta text-muted-foreground">
                {t(card.person?.approvedAt ? "approvedOn" : "plannedOn", {
                  date: format.parts(card.plannedAt, { day: "numeric", month: "short" }),
                })}
              </time>
            </div>
            {card.from || card.to ? (
              <div className="flex items-center gap-3 rounded-control bg-inlay px-3.5 py-3">
                <span className="flex min-w-0 items-center gap-2 type-meta text-muted-foreground">
                  {card.fromFace ? <Monogram name={card.fromFace.name} photoUrl={card.fromFace.photoUrl} size="sm" className="opacity-70" /> : null}
                  <span className="truncate">{card.from ?? t("nobody")}</span>
                </span>
                <span aria-hidden className="relative flex min-w-12 flex-1 items-center">
                  <span className="h-0 flex-1 border-t-2 border-dashed border-primary/45" />
                  <ArrowRight className="-ms-1.5 size-4 text-primary rtl:rotate-180" />
                  <span className="absolute start-1/2 -translate-x-1/2 rounded-full shadow-[0_0_0_3px_var(--inlay)] rtl:translate-x-1/2">
                    {card.who ? <Monogram name={card.who.name} photoUrl={card.who.photoUrl} size="xs" />
                      : <span className="grid size-6 place-items-center rounded-full bg-card text-muted-foreground"><Network className="size-3" /></span>}
                  </span>
                </span>
                <span className="flex min-w-0 items-center gap-2 type-meta font-semibold">
                  {card.toFace ? <Monogram name={card.toFace.name} photoUrl={card.toFace.photoUrl} size="sm" /> : null}
                  <span className="truncate">{card.to ?? t("nobody")}</span>
                </span>
              </div>
            ) : null}
            <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3.5">
              {card.plannedBy ? <span className="type-meta text-muted-foreground">{t.rich("plannedBy", { name: card.plannedBy, b: (chunks) => <b className="font-semibold text-foreground">{chunks}</b> })}</span> : null}
              <span className="ms-auto flex items-center gap-2">
                {canCancel && card.person?.canCancel ? (
                  <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setCancelling(card.person)}><X className="size-3.5" />{t("cancel")}</Button>
                ) : canCancelUnits && card.unitChange ? (
                  <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setCancellingUnit(card.unitChange)}><X className="size-3.5" />{t("cancel")}</Button>
                ) : null}
                {card.person ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/people/${encodeURIComponent(card.person.person.employeeKey)}?asOf=${card.day}`}>
                      <User className="size-3.5" />
                      {t("seePerson", { name: card.name.trim().split(/\s+/)[0] ?? card.name, date: format.date(card.day) })}
                    </Link>
                  </Button>
                ) : (
                  <Button type="button" variant="outline" size="sm" onClick={() => onSeeDay(card.day)}>
                    <Network className="size-3.5" />
                    {t("seeChart", { date: format.date(card.shownDay) })}
                  </Button>
                )}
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
          <Button pending={busy}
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
