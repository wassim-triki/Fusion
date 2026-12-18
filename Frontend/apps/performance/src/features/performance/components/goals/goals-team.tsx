"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { AlignmentMapNodeDto, RosterPlanStatus, TeamYearDto, TeamYearPersonDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Bell, Check } from "@repo/ds/icons";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { planHref } from "@/lib/performance-routes";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useYearCommands } from "../../api/use-workspace";
import { GoalState } from "../objective-record/goal-state";
import { GOAL_HUES, useGoalFigure } from "@repo/performance-ui";
import { dayMonth, firstName } from "../year/year-words";
import { byState, type GoalTree } from "./goals-company";

const TONE: Record<RosterPlanStatus, string> = {
  Submitted: "bg-primary/20 text-primary-ink",
  ReturnedForChanges: "bg-warning/[0.18] text-warning",
  Approved: "bg-success/[0.16] text-success",
  Draft: "bg-inlay text-muted-foreground",
  NotStarted: "bg-inlay text-muted-foreground",
};
/** Plans in the order a manager acts on them: waiting first, then sent back, writing, not started, approved. */
const ORDER: Record<RosterPlanStatus, number> = { Submitted: 0, ReturnedForChanges: 1, Draft: 2, NotStarted: 3, Approved: 4 };
const OTHER = "color-mix(in oklab, var(--muted-foreground) 55%, transparent)";
const GOALS_SHOWN = 6;

/**
 * Goals, the team's tab (D-161, D-174): the plans waiting on the manager first, the team's goal as its big figure under
 * the company's, the people's goals written under it, then each person's plan with where it stands and its weights,
 * coloured by what they sit under. A plan opens in the wide panel (D-109). People in the team see the goal and the
 * goals under it; the plan rows are their manager's.
 */
export function TeamGoals({ tree, unitId, cycleId, team, onOpen, onOpenCompany, writer, writing = false }: {
  tree: GoalTree;
  unitId: string;
  cycleId: string;
  /** The viewer's own people and their plans, when they lead any. */
  team: TeamYearDto | undefined;
  onOpen: (id: string) => void;
  onOpenCompany: () => void;
  /** The team goal writer, for people who may write it: in place of the goal until there is one (B-747). */
  writer?: ReactNode;
  /** Another team goal is being written: the writer shows above the goals there are. */
  writing?: boolean;
}) {
  const t = useTranslations("goals.Team");
  const goals = useMemo(() => [...tree.byId.values()].filter((node) => node.kind === "OrgUnit" && node.orgUnitId === unitId), [tree, unitId]);
  const people = team?.people ?? [];
  const hueOf = (goal: AlignmentMapNodeDto) => {
    const index = goal.parentId ? tree.companies.findIndex((company) => company.id === goal.parentId) : -1;
    return GOAL_HUES[Math.max(index, 0) % GOAL_HUES.length]!;
  };
  const teamIds = new Set(goals.map((goal) => goal.id));
  const approved = people.filter((person) => person.planStatus === "Approved").length;

  return (
    <>
      {people.length ? <Waiting people={people} cycleId={cycleId} /> : null}
      {writing && goals.length > 0 ? writer : null}
      {goals.length === 0 ? (
        writer ?? (
          <section className="rounded-surface px-6 py-[22px] ring-[1.5px] ring-inset ring-border">
            <span className="type-narrative text-muted-foreground">{t("noTeamGoal")}</span>
          </section>
        )
      ) : (
        goals.map((goal) => (
          <TeamGoalHero key={goal.id} goal={goal} parent={goal.parentId ? tree.byId.get(goal.parentId) ?? null : null} hue={hueOf(goal)}
            onOpen={onOpen} onOpenCompany={onOpenCompany}
            right={people.length ? (
              <div className="grid justify-items-end gap-1">
                <span className="type-moment-figure tabular-nums text-foreground">{t("ofPeople", { approved, total: people.length })}</span>
                <span className="type-control-strong text-foreground">{t("plansApproved")}</span>
              </div>
            ) : null} />
        ))
      )}
      {goals.map((goal) => <GoalsUnder key={goal.id} goal={goal} under={tree.peopleUnder.get(goal.id) ?? []} onOpen={onOpen} />)}
      {people.length ? <PlanRows people={people} cycleId={cycleId} teamIds={teamIds} hue={goals[0] ? hueOf(goals[0]) : GOAL_HUES[0]!} /> : null}
    </>
  );
}

/** The plans waiting on the manager, as one strip opening the oldest (D-174). */
function Waiting({ people, cycleId }: { people: TeamYearPersonDto[]; cycleId: string }) {
  const t = useTranslations("goals.Team");
  const locale = useLocale();
  const waiting = people.filter((person) => person.planStatus === "Submitted" && person.planId)
    .sort((a, b) => (a.since ?? "").localeCompare(b.since ?? ""));
  const oldest = waiting[0];
  if (!oldest) return null;
  return (
    <section className="flex flex-wrap items-center gap-3.5 rounded-surface bg-primary/[0.12] px-5 py-3.5">
      <AvatarStack names={waiting.slice(0, 5).map((person) => person.name)} size="sm" max={5} />
      <span className="grow type-label text-foreground">
        {oldest.since ? t("waiting", { count: waiting.length, day: dayMonth(oldest.since, locale) }) : t("waitingNoDay", { count: waiting.length })}
      </span>
      <Button asChild>
        <Link href={planHref({ cycleId, planId: oldest.planId! })} scroll={false}>
          {waiting.length === 1 ? t("openPlan", { name: firstName(oldest.name) }) : t("openOldest", { name: firstName(oldest.name) })}
        </Link>
      </Button>
    </section>
  );
}

/** The team's goal: its target large in its colour, the title, and the company goal it sits under. */
function TeamGoalHero({ goal, parent, hue, right, onOpen, onOpenCompany }: {
  goal: AlignmentMapNodeDto;
  parent: AlignmentMapNodeDto | null;
  hue: string;
  right: ReactNode;
  onOpen: (id: string) => void;
  onOpenCompany: () => void;
}) {
  const t = useTranslations("goals.Team");
  const { figure, line } = useGoalFigure(goal.measurement);
  return (
    <section className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-[26px] rounded-surface bg-card px-[26px] py-6">
      <button type="button" onClick={() => onOpen(goal.id)} className="grid justify-items-start gap-1 rounded-detail text-start outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="text-[60px] font-medium leading-none tabular-nums font-editorial" style={{ color: hue }}>{figure}</span>
        <span className="type-control-strong text-foreground">{line}</span>
      </button>
      <div className="grid min-w-0 gap-2">
        <button type="button" onClick={() => onOpen(goal.id)} className="justify-self-start rounded-detail text-start type-section-title text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {goal.title}
        </button>
        {parent ? (
          <span className="flex min-w-0 items-center gap-2 type-control-strong text-muted-foreground">
            {t("under")}
            <PersonInitials name={parent.ownerName} id={parent.ownerEmployeeId} size="xs" />
            <button type="button" onClick={onOpenCompany} className="truncate rounded-detail text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              {parent.title}
            </button>
          </span>
        ) : null}
        {goal.hasProgress || goal.status ? (
          <span className="flex items-center gap-3">
            {goal.hasProgress ? <span className="type-subsection-title tabular-nums">{Math.round(goal.progress)}%</span> : null}
            {goal.status ? <GoalState status={goal.status} since={goal.statusSince} /> : null}
          </span>
        ) : null}
      </div>
      {right}
    </section>
  );
}

/** The people's goals written under the team's goal, as cards (D-174); a goal opens its drawer. */
function GoalsUnder({ goal, under, onOpen }: { goal: AlignmentMapNodeDto; under: AlignmentMapNodeDto[]; onOpen: (id: string) => void }) {
  const t = useTranslations("goals.Team");
  const [all, setAll] = useState(false);
  const total = goal.personal?.total ?? under.length;
  const sorted = [...under].sort(byState);
  const shown = all ? sorted : sorted.slice(0, GOALS_SHOWN);
  const owners = new Set(under.map((node) => node.ownerEmployeeId)).size;
  return (
    <section className="grid gap-3.5 rounded-surface bg-card px-[26px] py-[22px]">
      <div className="flex items-baseline gap-3">
        <h2 className="type-section-title grow text-foreground">{t("goalsUnder")}</h2>
        {total > 0 ? <span className="type-control-strong tabular-nums text-foreground">{t("goalsFrom", { count: total, people: owners })}</span> : null}
      </div>
      {shown.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2.5">
          {shown.map((node) => (
            <button key={node.id} type="button" onClick={() => onOpen(node.id)}
              className="grid content-between gap-2.5 rounded-inset bg-inlay px-4 py-3.5 text-start outline-none transition-shadow hover:shadow-[0_0_0_1.5px_var(--border)] focus-visible:ring-2 focus-visible:ring-ring">
              <span className="type-narrative text-foreground">{node.title}</span>
              <span className="flex min-w-0 items-center gap-2">
                <PersonInitials name={node.ownerName} id={node.ownerEmployeeId} size="xs" />
                <span className="grow truncate type-control-strong text-foreground">{node.isOwn ? t("you") : firstName(node.ownerName)}</span>
                {node.status ? <GoalState status={node.status} since={null} /> : node.hasProgress ? <span className="type-meta tabular-nums text-muted-foreground">{Math.round(node.progress)}%</span> : null}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <span className="type-body text-muted-foreground">{t("noneUnder")}</span>
      )}
      {sorted.length > shown.length ? (
        <button type="button" onClick={() => setAll(true)} className="justify-self-start rounded-detail type-control-strong text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {t("moreGoals", { count: sorted.length - shown.length })}
        </button>
      ) : null}
    </section>
  );
}

/** Each person's plan (D-174): where it stands and since when, its weights coloured by what they sit under, one action. */
function PlanRows({ people, cycleId, teamIds, hue }: { people: TeamYearPersonDto[]; cycleId: string; teamIds: Set<string>; hue: string }) {
  const t = useTranslations("goals.Team");
  const locale = useLocale();
  const commands = useYearCommands(cycleId);
  const [nudged, setNudged] = useState<ReadonlySet<string>>(new Set());
  const ordered = [...people].sort((a, b) => ORDER[a.planStatus] - ORDER[b.planStatus] || (a.since ?? "").localeCompare(b.since ?? "") || a.name.localeCompare(b.name));
  const nudge = (person: TeamYearPersonDto) =>
    commands.nudge.mutateAsync({ employeeIds: [person.employeeId] })
      .then(() => { setNudged((before) => new Set([...before, person.employeeId])); toast.success(t("nudged", { name: firstName(person.name) })); })
      .catch((error) => reportPerformanceFailure(error, t("nudgeFailed")));
  const others = people.some((person) => person.goals.some((goal) => !goal.parentObjectiveId || !teamIds.has(goal.parentObjectiveId)));
  // Nobody has started yet (the year's first days): one line with their faces, not a row of Nudges each (B-746).
  if (people.every((person) => person.planStatus === "NotStarted"))
    return (
      <section className="flex flex-wrap items-center gap-4 rounded-surface bg-card px-[26px] py-5">
        <h2 className="type-section-title text-foreground">{t("plans")}</h2>
        <AvatarStack names={people.map((person) => person.name)} ids={people.map((person) => person.employeeId)} size="sm" max={8} />
        <span className="type-label text-foreground">{t("noneStarted", { count: people.length })}</span>
      </section>
    );
  return (
    <section className="grid rounded-surface bg-card pt-5 pb-1.5">
      <div className="flex items-baseline gap-3 px-[26px] pb-3">
        <h2 className="type-section-title grow text-foreground">{t("plans")}</h2>
      </div>
      {ordered.map((person) => {
        const writing = person.planStatus === "Draft" || person.planStatus === "NotStarted";
        return (
          <div key={person.employeeId} className="grid grid-cols-[minmax(0,1fr)_220px_minmax(0,0.8fr)_104px] items-center gap-[18px] border-t border-border px-[26px] py-3">
            <div className="flex min-w-0 items-center gap-3">
              <PersonInitials name={person.name} id={person.employeeId} size="md" />
              <div className="grid min-w-0">
                <span className="truncate type-label text-foreground">{person.name}</span>
                {person.jobTitle ? <span className="truncate type-meta text-muted-foreground">{person.jobTitle}</span> : null}
              </div>
            </div>
            <span className={cn("justify-self-start rounded-full px-2.5 py-[3px] text-[12.5px] font-semibold whitespace-nowrap", TONE[person.planStatus])}>
              {person.since && person.planStatus !== "Approved"
                ? t("stateSince", { state: t(`state.${person.planStatus}`), day: dayMonth(person.since, locale) })
                : t(`state.${person.planStatus}`)}
            </span>
            {person.goals.length ? (
              <span className="flex h-[9px] gap-1" aria-label={t("goalsCount", { count: person.goals.length })}>
                {person.goals.map((goal, index) => (
                  <i key={index} className="block rounded-full" style={{ flex: goal.weight, background: goal.parentObjectiveId && teamIds.has(goal.parentObjectiveId) ? hue : OTHER }} />
                ))}
              </span>
            ) : (
              <span className="type-control text-muted-foreground">{writing ? t("nothingToRead") : ""}</span>
            )}
            <div className="justify-self-end">
              {person.planId && person.planStatus !== "Draft" ? (
                <Button asChild size="sm" variant={person.planStatus === "Submitted" ? "default" : "ghost"}>
                  <Link href={planHref({ cycleId, planId: person.planId })} scroll={false}>{t("open")}</Link>
                </Button>
              ) : writing ? (
                nudged.has(person.employeeId) ? (
                  <span className="inline-flex items-center gap-1.5 type-control-label text-muted-foreground"><Check aria-hidden className="size-4" />{t("nudgedShort")}</span>
                ) : (
                  <Button size="sm" variant="secondary" className="bg-inlay" disabled={commands.nudge.isLoading} title={t("nudgeTitle", { name: firstName(person.name) })} onClick={() => void nudge(person)}>
                    <Bell aria-hidden className="size-4" />{t("nudge")}
                  </Button>
                )
              ) : null}
            </div>
          </div>
        );
      })}
      {others ? (
        <div className="flex flex-wrap gap-[18px] border-t border-border px-[26px] py-3 type-control-strong text-muted-foreground">
          <span className="flex items-center gap-2"><i aria-hidden className="size-2.5 rounded-full" style={{ background: hue }} />{t("legendTeam")}</span>
          <span className="flex items-center gap-2"><i aria-hidden className="size-2.5 rounded-full" style={{ background: OTHER }} />{t("legendOther")}</span>
        </div>
      ) : null}
    </section>
  );
}
