"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import type { AlignmentMapNodeDto, TeamYearDto, TeamYearPersonDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Bell, Check, ChevronRight, Undo2 } from "@repo/ds/icons";
import { CompanyGoal, GOAL_HUES, PersonInitials, TeamHead } from "@repo/performance-ui";
import { planHref } from "@/lib/performance-routes";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useYearCommands } from "../../api/use-workspace";
import { GoalState } from "../objective-record/goal-state";
import { dayMonth, firstName } from "../year/year-words";
import { byState, type GoalTree } from "./goals-company";

const CARDS_ACROSS = 3;
const CARDS_SHOWN = 9;

/** Someone in the team: their plan when the viewer leads them, and their goals toward the team's. */
interface Member {
  id: string;
  name: string;
  isYou: boolean;
  plan: TeamYearPersonDto | null;
  goals: AlignmentMapNodeDto[];
}

/**
 * Goals, the team's tab, as one picture: the company's goal, the team's under it, and the team hanging from it, each
 * person once with what they do toward it. Their manager reads them by what's left to do: plans to approve, sent back,
 * approved, then whoever hasn't sent one, reminded together. People in the team see the same without the plans.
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
  const members = useMemo(() => membersOf(goals.flatMap((goal) => tree.peopleUnder.get(goal.id) ?? []), team?.people ?? []), [goals, tree, team]);
  const parentOf = (goal: AlignmentMapNodeDto) => (goal.parentId ? tree.byId.get(goal.parentId) ?? null : null);
  const hueOf = (goal: AlignmentMapNodeDto) => {
    const index = goal.parentId ? tree.companies.findIndex((company) => company.id === goal.parentId) : -1;
    return GOAL_HUES[Math.max(index, 0) % GOAL_HUES.length]!;
  };
  const hue = goals[0] ? hueOf(goals[0]) : GOAL_HUES[0]!;
  const hues = new Map(goals.map((goal) => [goal.id, hueOf(goal)]));

  const withStatus = (...statuses: string[]) => members.filter((member) => member.plan && statuses.includes(member.plan.planStatus));
  const bySince = (a: Member, b: Member) => (a.plan?.since ?? "").localeCompare(b.plan?.since ?? "") || a.name.localeCompare(b.name);
  const byGoal = (a: Member, b: Member) => (a.goals[0] && b.goals[0] ? byState(a.goals[0], b.goals[0]) : b.goals.length - a.goals.length) || a.name.localeCompare(b.name);
  const waiting = withStatus("Submitted").sort(bySince);
  const back = withStatus("ReturnedForChanges").sort(bySince);
  const approved = withStatus("Approved").sort(byGoal);
  const missing = withStatus("Draft", "NotStarted").sort((a, b) => a.name.localeCompare(b.name));
  const teammates = members.filter((member) => !member.plan).sort(byGoal);
  const cards = (list: Member[]) => <Cards members={list} cycleId={cycleId} hues={hues} onOpen={onOpen} />;
  const groups: { key: string; title: string | null; body: ReactNode }[] = [
    { key: "waiting", title: t("toApprove", { count: waiting.length }), list: waiting },
    { key: "back", title: t("sentBack", { count: back.length }), list: back },
    // Every plan approved: the year runs, and the team is one group.
    ...(waiting.length || back.length || missing.length
      ? [{ key: "approved", title: t("approved", { count: approved.length }), list: approved }, { key: "teammates", title: null, list: teammates }]
      : [{ key: "team", title: null, list: [...approved, ...teammates].sort(byGoal) }]),
  ].filter((group) => group.list.length).map(({ list, ...group }) => ({ ...group, body: cards(list) }));
  if (missing.length) groups.push({ key: "missing", title: t("notSent", { count: missing.length }), body: <Missing members={missing} cycleId={cycleId} /> });

  return (
    <>
      {writing && goals.length > 0 ? writer : null}
      {goals.length === 0 ? (
        writer ?? (
          <section className="rounded-surface px-6 py-[22px] ring-[1.5px] ring-inset ring-border">
            <span className="type-narrative text-foreground">{t("noTeamGoal")}</span>
          </section>
        )
      ) : null}
      {goals.length || groups.length ? (
        <section className="@container rounded-surface p-2 pb-6" style={{
          background: "var(--ground)",
          "--ground": goals.length ? `color-mix(in oklab, ${hue} 9%, var(--card))` : "var(--card)",
          // Opaque, so the line stays one colour where a branch leaves it.
          "--rail": "color-mix(in oklab, var(--foreground) 30%, var(--ground))",
        } as CSSProperties}>
          {goals.map((goal, index) => {
            const parent = parentOf(goal);
            return (
              <div key={goal.id}>
                {parent && parent.id !== goals[index - 1]?.parentId ? (
                  <CompanyGoal title={parent.title} owner={{ id: parent.ownerEmployeeId, name: parent.ownerName }} onOpen={onOpenCompany} />
                ) : null}
                <TeamHead team={{ goal, parent, hue: hueOf(goal) }} mine={goal.isOwn} linked={groups.length > 0 || index < goals.length - 1} onOpen={() => onOpen(goal.id)} />
                {goal.hasProgress ? <Progress goal={goal} hue={hueOf(goal)} /> : null}
              </div>
            );
          })}
          {groups.map((group, index) => (
            <Branch key={group.key} title={group.title} last={index === groups.length - 1} hanging={goals.length > 0}>{group.body}</Branch>
          ))}
          {goals.length && !groups.length ? <p className="px-4 pt-2 type-body text-foreground">{t("noneUnder")}</p> : null}
        </section>
      ) : null}
    </>
  );
}

/** Everyone once: the viewer's people with their plans, then whoever else has a goal under the team's. */
function membersOf(under: AlignmentMapNodeDto[], people: TeamYearPersonDto[]): Member[] {
  const goalsOf = new Map<string, AlignmentMapNodeDto[]>();
  for (const node of under) goalsOf.set(node.ownerEmployeeId, [...(goalsOf.get(node.ownerEmployeeId) ?? []), node]);
  const led = new Set(people.map((person) => person.employeeId));
  return [
    ...people.map((person) => ({ id: person.employeeId, name: person.name, isYou: false, plan: person, goals: (goalsOf.get(person.employeeId) ?? []).sort(byState) })),
    ...[...goalsOf].filter(([id]) => !led.has(id)).map(([id, goals]) => ({ id, name: goals[0]!.ownerName ?? "", isYou: goals[0]!.isOwn, plan: null, goals: goals.sort(byState) })),
  ];
}

/** How far the team's goal has come, once the year runs, in line with its title. */
function Progress({ goal, hue }: { goal: AlignmentMapNodeDto; hue: string }) {
  const done = Math.max(0, Math.min(100, goal.progress));
  return (
    <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 px-4">
      <span aria-hidden className="mx-auto w-0.5 bg-(--rail)" />
      <div className="flex items-center gap-4 pb-4">
        <span role="img" aria-label={`${Math.round(done)}%`} className="h-2 grow overflow-hidden rounded-full bg-foreground/10">
          <span className="block h-full rounded-full" style={{ width: `${done}%`, background: hue }} />
        </span>
        <span className="type-control-strong tabular-nums text-foreground">{Math.round(done)}%</span>
        {goal.status ? <GoalState status={goal.status} since={goal.statusSince} /> : null}
      </div>
    </div>
  );
}

/** One group hanging from the team's goal: the line comes down from its owner's face and turns into the group. */
function Branch({ title, last, hanging, children }: { title: string | null; last: boolean; hanging: boolean; children: ReactNode }) {
  return (
    <div className={cn("relative pe-4 pt-5", hanging ? "ps-[5.5rem]" : "ps-4")}>
      {hanging ? (
        <>
          <span aria-hidden className="absolute start-[2.6875rem] top-0 h-8 w-7 rounded-es-control-sm border-s-2 border-b-2 border-(--rail)" />
          {last ? null : <span aria-hidden className="absolute start-[2.6875rem] top-0 bottom-0 w-0.5 bg-(--rail)" />}
        </>
      ) : null}
      {title ? <h2 className="mb-3 type-subsection-title text-foreground">{title}</h2> : null}
      {children}
    </div>
  );
}

/** Rows that all reach both edges: the cards are shared out so no row is left with a hole. */
function spans(count: number): number[] {
  const rows = Math.ceil(count / CARDS_ACROSS);
  return Array.from({ length: rows }, (_, row) => Math.floor(count / rows) + (row < count % rows ? 1 : 0))
    .flatMap((across) => Array.from({ length: across }, () => 6 / across));
}

function Cards({ members, cycleId, hues, onOpen }: { members: Member[]; cycleId: string; hues: Map<string, string>; onOpen: (id: string) => void }) {
  const t = useTranslations("goals.Team");
  const [all, setAll] = useState(false);
  const shown = all ? members : members.slice(0, CARDS_SHOWN);
  const across = spans(shown.length);
  return (
    <>
      <ul className="grid gap-2.5 @3xl:grid-cols-6">
        {shown.map((member, index) => (
          <li key={member.id} className="min-w-0 @3xl:col-(--across)" style={{ "--across": `span ${across[index]} / span ${across[index]}` } as CSSProperties}>
            <PersonCard member={member} cycleId={cycleId} hues={hues} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      {members.length > shown.length ? (
        <Button variant="link" size="sm" className="mt-2 px-0 text-foreground" onClick={() => setAll(true)}>{t("morePeople", { count: members.length - shown.length })}</Button>
      ) : null}
    </>
  );
}

/** One person: their face and where their plan stands, opening it; then what they do toward the team's goal, with its share. */
function PersonCard({ member, cycleId, hues, onOpen }: { member: Member; cycleId: string; hues: Map<string, string>; onOpen: (id: string) => void }) {
  const t = useTranslations("goals.Team");
  const locale = useLocale();
  const { plan, goals } = member;
  const day = plan?.since ? dayMonth(plan.since, locale) : null;
  const running = goals.some((goal) => goal.status);
  // Shares come with the plan, by the goal they sit under, in the order the plan lists them.
  const sharesUnder = (parentId: string | null) => (plan?.goals ?? []).filter((goal) => goal.parentObjectiveId === parentId).map((goal) => goal.weight);
  const seen = new Map<string | null, number>();
  const shareOf = (goal: AlignmentMapNodeDto) => {
    const at = seen.get(goal.parentId) ?? 0;
    seen.set(goal.parentId, at + 1);
    const shares = sharesUnder(goal.parentId);
    // Two goals under the same one: which share is whose isn't told, so none is shown.
    return shares.length === 1 ? shares[at] : undefined;
  };
  const head = (
    <>
      <PersonInitials name={member.name} id={member.id} size="lg" />
      <span className="grid min-w-0 grow gap-0.5">
        <span className="truncate type-label text-foreground">{member.isYou ? t("you") : member.name}</span>
        {plan?.planStatus === "Submitted" && day ? <span className="type-body-secondary text-foreground">{t("sentOn", { day })}</span> : null}
        {plan?.planStatus === "ReturnedForChanges" ? (
          <span className="flex items-center gap-1.5 type-body-secondary text-foreground"><Undo2 aria-hidden className="size-4" />{day ? t("sentBackOn", { day }) : null}</span>
        ) : null}
        {plan?.planStatus === "Approved" && !running ? (
          <span className="flex items-center gap-1.5 type-control-strong text-success"><Check aria-hidden className="size-4" />{t("approvedState")}</span>
        ) : null}
      </span>
      {plan?.planId ? <ChevronRight aria-hidden className="size-4 shrink-0 text-foreground rtl:rotate-180" /> : null}
    </>
  );
  const headClass = "flex min-w-0 items-center gap-3 rounded-inset p-3.5";
  const hover = "outline-none transition-colors hover:bg-foreground/[0.05] focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div className="flex h-full flex-col rounded-inset bg-card">
      {plan?.planId ? <Link href={planHref({ cycleId, planId: plan.planId })} scroll={false} className={cn(headClass, hover)}>{head}</Link> : <div className={headClass}>{head}</div>}
      {goals.length ? goals.map((goal) => {
        const share = shareOf(goal);
        return (
          <button key={goal.id} type="button" onClick={() => onOpen(goal.id)} className={cn("flex min-w-0 grow items-start gap-3 rounded-inset px-3.5 pt-1.5 pb-3.5 text-start", hover)}>
            {share !== undefined ? (
              <span title={t("share", { weight: Math.round(share) })} className="grid h-6 w-10 shrink-0 place-items-center rounded-detail type-meta-strong tabular-nums text-background" style={{ background: hues.get(goal.parentId ?? "") }}>
                {Math.round(share)}%
              </span>
            ) : null}
            <span className="grid min-w-0 gap-1.5">
              <span className="type-narrative leading-6 text-foreground">{goal.title}</span>
              {goal.status ? <GoalState status={goal.status} since={null} /> : null}
            </span>
          </button>
        );
      }) : hues.size ? <span className="px-3.5 pt-1.5 pb-3.5 type-body text-foreground">{t("noneToward")}</span> : null}
    </div>
  );
}

/** Whoever hasn't sent a plan: their faces and names, and one reminder for all of them. */
function Missing({ members, cycleId }: { members: Member[]; cycleId: string }) {
  const t = useTranslations("goals.Team");
  const commands = useYearCommands(cycleId);
  const [nudged, setNudged] = useState(false);
  const words = { count: members.length, name: firstName(members[0]!.name) };
  const nudge = () =>
    commands.nudge.mutateAsync({ employeeIds: members.map((member) => member.id) })
      .then(() => { setNudged(true); toast.success(t("nudgedAll", words)); })
      .catch((error) => reportPerformanceFailure(error, t("nudgeFailed")));
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-inset bg-card p-4">
      <ul className="flex min-w-0 grow flex-wrap gap-x-2 gap-y-3">
        {members.map((member) => (
          <li key={member.id} title={member.name} className="grid w-[4.5rem] justify-items-center gap-1.5">
            <PersonInitials name={member.name} id={member.id} size="lg" />
            <span className="max-w-full truncate type-control text-foreground">{firstName(member.name)}</span>
          </li>
        ))}
      </ul>
      {nudged ? (
        <span className="inline-flex items-center gap-1.5 type-control-strong text-success"><Check aria-hidden className="size-4" />{t("nudgedAll", words)}</span>
      ) : (
        <Button variant="outline" disabled={commands.nudge.isLoading} title={t("nudgeTitle")} onClick={() => void nudge()}>
          <Bell data-icon="inline-start" aria-hidden />{t("nudgeAll", words)}
        </Button>
      )}
    </div>
  );
}
