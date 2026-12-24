"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import type { AlignmentMapNodeDto, GoalNodeDto, UnitWithoutGoalDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { useAuth } from "@repo/auth";
import { useApis } from "../../api/use-performance";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { cn } from "@repo/ds";
import { Bell, Check, Plus } from "@repo/ds/icons";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { GoalState } from "../objective-record/goal-state";
import { firstName } from "../year/year-words";
import { GOAL_HUES, useGoalFigure } from "@repo/performance-ui";

/** The map's nodes as the list reads them: company goals, the unit goals under each, people's goals under either. */
export interface GoalTree {
  companies: AlignmentMapNodeDto[];
  unitsUnder: Map<string, AlignmentMapNodeDto[]>;
  peopleUnder: Map<string, AlignmentMapNodeDto[]>;
  byId: Map<string, AlignmentMapNodeDto>;
}

export function goalTree(nodes: AlignmentMapNodeDto[], myUnitId: string | null): GoalTree {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const unitsUnder = new Map<string, AlignmentMapNodeDto[]>();
  const peopleUnder = new Map<string, AlignmentMapNodeDto[]>();
  for (const node of nodes) {
    if (!node.parentId) continue;
    const into = node.kind === "Personal" ? peopleUnder : node.kind === "OrgUnit" ? unitsUnder : null;
    if (!into) continue;
    into.set(node.parentId, [...(into.get(node.parentId) ?? []), node]);
  }
  // Your own unit's goal reads first under its company goal.
  if (myUnitId) for (const list of unitsUnder.values()) list.sort((a, b) => Number(b.orgUnitId === myUnitId) - Number(a.orgUnitId === myUnitId));
  return { companies: nodes.filter((node) => node.kind === "Company"), unitsUnder, peopleUnder, byId };
}

/** Every unit goal below a goal, however deep, flattened in reading order. */
function unitsBelow(tree: GoalTree, id: string): AlignmentMapNodeDto[] {
  return (tree.unitsUnder.get(id) ?? []).flatMap((unit) => [unit, ...unitsBelow(tree, unit.id)]);
}

/** Off track first, then at risk, on track, and those with no state yet (D-99). */
const ORDER = { OffTrack: 0, AtRisk: 1, OnTrack: 2 } as const;
export const byState = (a: AlignmentMapNodeDto, b: AlignmentMapNodeDto) => (a.status ? ORDER[a.status] : 3) - (b.status ? ORDER[b.status] : 3);

const TEAMS_SHOWN = 4;

/**
 * Goals, Company (D-175): the company's goals side by side, each a card with its owner, its target large in its colour,
 * the measure and the title; under each, the teams' goals written under it, as cards with their lead and team size,
 * your own team's outlined. Teams without a goal follow, dashed, with Nudge for whoever sets direction. People who set
 * direction see what is still a draft below, and add a team's goal from here.
 */
export function CompanyGoals({ tree, myUnitId, drafts, cycle, onOpen, onOpenUnit, onAddUnitGoal, unitsWithoutGoal = [] }: {
  tree: GoalTree;
  myUnitId: string | null;
  /** Goals not yet published, for the people who can publish them. */
  drafts: GoalNodeDto[];
  cycle: { id: string; startDate: string; endDate: string };
  onOpen: (id: string) => void;
  /** Your own unit's goal leads to its tab. */
  onOpenUnit: () => void;
  /** Offered to people who may set a unit's goals. */
  onAddUnitGoal?: (parentId: string) => void;
  /** Units with no goal yet, dashed with a nudge to their head (D-98); for whoever sets the company's direction. */
  unitsWithoutGoal?: UnitWithoutGoalDto[];
}) {
  const t = useTranslations("goals.Company");
  return (
    <>
      {tree.companies.length === 0 ? (
        <Outline label={t("noCompanyGoals")} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] items-start gap-4">
          {tree.companies.map((company, index) => (
            <CompanyColumn key={company.id} company={company} hue={GOAL_HUES[index % GOAL_HUES.length]!} tree={tree} myUnitId={myUnitId}
              onOpen={onOpen} onOpenUnit={onOpenUnit} onAddUnitGoal={onAddUnitGoal} />
          ))}
        </div>
      )}
      {unitsWithoutGoal.length > 0 ? (
        <section className="grid gap-3">
          <h2 className="type-section-title text-foreground">{t("withoutGoal", { count: unitsWithoutGoal.length })}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
            {unitsWithoutGoal.map((unit) => <UnitOutline key={unit.orgUnitId} unit={unit} cycleId={cycle.id} />)}
          </div>
        </section>
      ) : null}
      {drafts.length > 0 ? (
        <section className="grid gap-2 rounded-surface bg-card px-6 py-[22px]">
          <h2 className="type-section-title text-foreground">{t("drafts")}</h2>
          <div className="grid divide-y divide-border">
            {drafts.map((draft) => (
              <button key={draft.id} type="button" onClick={() => onOpen(draft.id)}
                className="-mx-3 flex items-center gap-3 rounded-inset px-3 py-3 text-start outline-none hover:bg-foreground/[0.035] focus-visible:ring-2 focus-visible:ring-ring">
                <div className="grid min-w-0 gap-0.5">
                  <span className="type-narrative truncate text-foreground">{draft.title}</span>
                  <span className="truncate type-control text-muted-foreground">
                    {draft.ownershipScope === "Company" ? t("company") : (draft.orgUnitName ?? draft.accountablePersonName)}
                  </span>
                </div>
                <span className="ms-auto type-control text-muted-foreground">{t("notPublished")}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

/** One company goal and the teams under it (D-175). */
function CompanyColumn({ company, hue, tree, myUnitId, onOpen, onOpenUnit, onAddUnitGoal }: {
  company: AlignmentMapNodeDto;
  hue: string;
  tree: GoalTree;
  myUnitId: string | null;
  onOpen: (id: string) => void;
  onOpenUnit: () => void;
  onAddUnitGoal?: (parentId: string) => void;
}) {
  const t = useTranslations("goals.Company");
  const { figure, line } = useGoalFigure(company.measurement);
  const [all, setAll] = useState(false);
  const teams = unitsBelow(tree, company.id);
  const people = tree.peopleUnder.get(company.id) ?? [];
  const straight = company.personal?.total ?? 0;
  // Your own team first, so it's never behind "more teams".
  const ordered = myUnitId ? [...teams].sort((a, b) => Number(b.orgUnitId === myUnitId) - Number(a.orgUnitId === myUnitId)) : teams;
  const shown = all ? ordered : ordered.slice(0, TEAMS_SHOWN);
  return (
    <div className="grid gap-2.5">
      <button type="button" onClick={() => onOpen(company.id)}
        className="grid min-h-[230px] content-start gap-2.5 rounded-surface bg-card p-[22px] text-start outline-none transition-shadow hover:shadow-[0_0_0_1.5px_var(--border)] focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex items-center gap-2.5 type-control-strong text-foreground">
          <PersonInitials name={company.ownerName} id={company.ownerEmployeeId} size="sm" />
          <span className="truncate">{company.ownerName ?? t("company")}</span>
        </span>
        <span className="type-moment leading-none tabular-nums" style={{ color: hue }}>{figure}</span>
        <span className="-mt-1 type-control-strong text-foreground">{line}</span>
        {company.hasProgress ? (
          <span className="flex items-center gap-2.5">
            <span className="h-1.5 grow overflow-hidden rounded-full bg-inlay">
              <span className="block h-full rounded-full" style={{ width: `${Math.max(3, Math.min(100, company.progress))}%`, background: hue }} />
            </span>
            <span className="type-control-strong tabular-nums text-foreground">{Math.round(company.progress)}%</span>
          </span>
        ) : null}
        <span className="mt-auto pt-2 type-subsection-title text-foreground">{company.title}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 type-control text-muted-foreground">
          {t("teamsUnder", { count: teams.length })}
          {straight > 0 ? (
            <span className="flex items-center gap-1.5">
              {people.length ? <AvatarStack names={people.slice(0, 4).map((goal) => goal.ownerName)} ids={people.slice(0, 4).map((goal) => goal.ownerEmployeeId)} size="xs" max={4} /> : null}
              {t("peopleStraightUnder", { count: straight })}
            </span>
          ) : null}
        </span>
      </button>
      {shown.map((team) => {
        const mine = Boolean(myUnitId) && team.orgUnitId === myUnitId;
        return (
          <button key={team.id} type="button" onClick={mine ? onOpenUnit : () => onOpen(team.id)}
            className={cn("grid gap-2 rounded-inset bg-card px-4 py-3.5 text-start outline-none transition-shadow hover:shadow-[0_0_0_1.5px_var(--border)] focus-visible:ring-2 focus-visible:ring-ring",
              mine && "shadow-[0_0_0_2px_var(--primary)] hover:shadow-[0_0_0_2px_var(--primary)]")}>
            <span className="flex min-w-0 items-center gap-2.5">
              <PersonInitials name={team.ownerName} id={team.ownerEmployeeId} size="sm" />
              <span className="grid min-w-0 grow">
                <span className="truncate type-control-strong text-foreground">{team.orgUnitName ?? team.ownerName}</span>
                <span className="truncate type-meta text-muted-foreground">{mine ? t("yourTeamLead", { name: team.ownerName ?? "" }) : team.ownerName}</span>
              </span>
              {team.people ? <span className="shrink-0 type-meta-strong tabular-nums text-muted-foreground">{t("people", { count: team.people })}</span> : null}
            </span>
            <span className="type-narrative text-foreground">{team.title}</span>
            {team.status || team.hasProgress ? (
              <span className="flex items-center gap-2.5">
                {team.hasProgress ? <span className="type-control-strong tabular-nums text-foreground">{Math.round(team.progress)}%</span> : null}
                {team.status ? <GoalState status={team.status} since={team.statusSince} /> : null}
              </span>
            ) : null}
          </button>
        );
      })}
      {ordered.length > shown.length ? (
        <button type="button" onClick={() => setAll(true)}
          className="justify-self-start rounded-detail px-1.5 py-1 type-control-strong text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {t("moreTeams", { count: ordered.length - shown.length })}
        </button>
      ) : null}
      {onAddUnitGoal ? (
        <button type="button" onClick={() => onAddUnitGoal(company.id)}
          className="inline-flex items-center gap-1.5 justify-self-start rounded-control px-2 py-1.5 type-control-label text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          <Plus aria-hidden className="size-4" />
          {t("addAUnitGoal")}
        </button>
      ) : null}
    </div>
  );
}

/** A unit with no goal yet (D-98, D-175): a dashed card with its lead and size, and one nudge to them. */
function UnitOutline({ unit, cycleId }: { unit: UnitWithoutGoalDto; cycleId: string }) {
  const t = useTranslations("goals.Company");
  const { performance } = useApis();
  const { user } = useAuth();
  const mine = Boolean(unit.headEmployeeId) && unit.headEmployeeId === user?.employeeId;
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const head = firstName(unit.headName);
  const nudge = () => {
    setState("sending");
    performance.nudgeUnitGoal(cycleId, unit.orgUnitId)
      .then(() => { setState("sent"); toast.success(t("nudgedHead", { name: head })); })
      .catch((error) => { setState("idle"); reportPerformanceFailure(error, t("nudgeFailed")); });
  };
  return (
    <div className="grid gap-3 rounded-inset border-2 border-dashed border-border px-4 py-3.5">
      <span className="flex min-w-0 items-center gap-2.5">
        <PersonInitials name={unit.headName} id={unit.headEmployeeId} size="sm" />
        <span className="grid min-w-0 grow">
          <span className="truncate type-control-strong text-foreground">{unit.name}</span>
          {unit.headName ? <span className="truncate type-meta text-muted-foreground">{unit.headName}</span> : null}
        </span>
        <span className="shrink-0 type-meta-strong tabular-nums text-muted-foreground">{t("people", { count: unit.people })}</span>
      </span>
      <div className="justify-self-start">
        {mine ? (
          <span className="type-control-label text-muted-foreground">{t("yoursToSet")}</span>
        ) : state === "sent" ? (
          <span className="inline-flex items-center gap-1.5 type-control-label text-muted-foreground"><Check aria-hidden className="size-4" />{t("nudged")}</span>
        ) : unit.headEmployeeId ? (
          <Button size="sm" variant="secondary" className="bg-inlay" disabled={state === "sending"} title={t("nudgeTitle", { name: head })} onClick={nudge}>
            <Bell aria-hidden className="size-4" />{t("nudgeHead", { name: head })}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** D-48: where goals will sit, before there are any. */
function Outline({ label, action }: { label: string; action?: ReactNode }) {
  return (
    <section aria-label={label} className="grid gap-4 rounded-surface px-6 py-[22px] ring-[1.5px] ring-inset ring-border">
      <div className="grid grid-cols-[minmax(0,1fr)_240px] items-center gap-[22px] max-sm:grid-cols-1">
        <div className="grid gap-2">
          <span className="type-body text-muted-foreground">{label}</span>
          <span aria-hidden className="h-2.5 w-[46%] rounded-full bg-muted-foreground/15" />
        </div>
        <span aria-hidden className="bar-stripes h-2 rounded-full" />
      </div>
      {action ? <div>{action}</div> : null}
    </section>
  );
}
