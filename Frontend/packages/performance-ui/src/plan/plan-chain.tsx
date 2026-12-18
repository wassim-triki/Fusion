"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { AlignmentMapNodeDto, PlanObjectiveDto } from "@repo/api";
import { cn } from "@repo/ds";
import { ArrowUp, Plus } from "@repo/ds/icons";
import { GOAL_HUES, useGoalFigure } from "../goal-figure";

/** A team's goal from the map: the unit's goal under its company goal, coloured like that company goal. */
export interface TeamGoal {
  goal: AlignmentMapNodeDto;
  parent: AlignmentMapNodeDto | null;
  hue: string;
}

/** The team's goal for a unit, or for a plan (the unit goal its goals sit under), from the year's map. */
export function teamGoalOf(nodes: AlignmentMapNodeDto[], unit: { unitId: string | null } | { goals: PlanObjectiveDto[] }): TeamGoal | null {
  const goal =
    "unitId" in unit
      ? unit.unitId ? nodes.find((node) => node.kind === "OrgUnit" && node.orgUnitId === unit.unitId) : undefined
      : nodes.find((node) => node.kind === "OrgUnit" && unit.goals.some((g) => g.parentObjectiveId === node.id));
  if (!goal) return null;
  const companies = nodes.filter((node) => node.kind === "Company");
  const parent = goal.parentId ? companies.find((node) => node.id === goal.parentId) ?? null : null;
  const index = parent ? companies.indexOf(parent) : 0;
  return { goal, parent, hue: GOAL_HUES[index % GOAL_HUES.length]! };
}

const firstName = (name: string | null | undefined) => (name ?? "").trim().split(" ")[0] ?? "";

/**
 * A plan while it's written, as one chain (B-753): the team's goal at the head with the goals that count toward it
 * under it, then the person's other goals. Each goal keeps one colour, on the bar and on its row, so the two read as
 * one. The year's lines come once the plan runs: before that they would be empty. Read by someone else (the reviewer,
 * B-754), `whose` names the plan's owner and nothing can be added.
 */
export function PlanChain({
  team,
  goals,
  shares,
  openId,
  onOpen,
  below,
  adding,
  writer,
  onAddUnder,
  onAddCompany,
  onAdd,
  whose,
}: {
  team: TeamGoal | null;
  goals: PlanObjectiveDto[];
  shares: Map<string, number>;
  openId: string | null;
  onOpen: (objectiveId: string) => void;
  /** What sits under a goal: the reviewer's ask on a returned plan. */
  below: (goal: PlanObjectiveDto) => ReactNode;
  /** Where the writer is open: under the team's goal, with the other goals, or nowhere. */
  adding: "team" | "company" | "own" | null;
  writer: ReactNode;
  /** Undefined when nothing may be added. */
  onAddUnder?: () => void;
  onAddCompany?: () => void;
  onAdd?: () => void;
  /** The owner's first name, when the plan is read by someone else. */
  whose?: string;
}) {
  const t = useTranslations("performanceUi.Chain");
  const under = team
    ? goals.filter((goal) => goal.parentObjectiveId === team.goal.id)
    : [];
  const own = team
    ? goals.filter((goal) => goal.parentObjectiveId !== team.goal.id)
    : goals;
  // Toward a company goal, or the person's alone: two groups, so what each goal serves reads from where it sits.
  const company = own.filter((goal) => goal.parentObjectiveId);
  const mine = own.filter((goal) => !goal.parentObjectiveId);
  const hueOf = chainHues(team, goals);
  // What the chosen weights leave, striped until the plan adds up to 100.
  const left =
    100 - [...shares.values()].reduce((sum, share) => sum + share, 0);

  return (
    <div className="grid gap-5">
      <div className="flex h-3.5 gap-[3px]" aria-hidden={goals.length === 0}>
        {goals.length ? (
          goals
            .map((goal) => (
              <button
                key={goal.id}
                type="button"
                onClick={() => onOpen(goal.id)}
                title={t("share", {
                  title: goal.title,
                  weight: Math.round(shares.get(goal.id)!),
                })}
                className="h-full min-w-2 rounded-detail first:rounded-s-full last:rounded-e-full"
                style={{
                  flex: shares.get(goal.id),
                  background: hueOf(goal.id),
                }}
              />
            ))
            .concat(
              left > 0.5
                ? [
                    <span
                      key="left"
                      title={t("left", { weight: Math.round(left) })}
                      className="bar-stripes h-full min-w-2 rounded-detail last:rounded-e-full"
                      style={{ flex: left }}
                    />,
                  ]
                : []
            )
        ) : (
          <span className="bar-stripes h-full grow rounded-full" />
        )}
      </div>
      {goals.length ? (
        <div className="-mt-3 flex items-center justify-between type-control text-foreground/75">
          <span>
            <b className="type-control-strong tabular-nums text-foreground">
              {Math.round(100 - Math.max(0, left))}%
            </b>{" "}
            {whose ? t("givenOf", { name: whose }) : t("given")}
          </span>
          {left > 0.5 ? (
            <span>
              <b className="type-control-strong tabular-nums text-foreground">
                {Math.round(left)}%
              </b>{" "}
              {t("toGive")}
            </span>
          ) : (
            <span className="text-primary-ink">{whose ? t("fullOf") : t("full")}</span>
          )}
        </div>
      ) : null}

      {team ? (
        <div className="grid gap-1 rounded-inset bg-inlay p-4 lg:p-5">
          <TeamHead team={team} whose={whose} />
          <div className="ms-[46px] grid border-s border-border ps-4">
            {under.map((goal) => (
              <Row
                key={goal.id}
                goal={goal}
                hue={hueOf(goal.id)}
                share={shares.get(goal.id)!}
                open={openId === goal.id}
                onOpen={() => onOpen(goal.id)}
                below={below(goal)}
                whose={whose}
              />
            ))}
            {adding === "team" ? (
              <div className="py-2">{writer}</div>
            ) : onAddUnder ? (
              <AddRow
                onClick={onAddUnder}
                empty={under.length === 0}
                hue={team.hue}
              >
                {under.length
                  ? t("addUnder", { name: firstName(team.goal.ownerName) })
                  : t("firstUnder", { name: firstName(team.goal.ownerName) })}
              </AddRow>
            ) : null}
          </div>
        </div>
      ) : null}

      {company.length || adding === "company" || onAddCompany ? (
        <div className="grid">
          <span className="pb-1 type-label text-foreground">
            {t("towardCompany")}
          </span>
          {company.map((goal) => (
            <Row
              key={goal.id}
              goal={goal}
              hue={hueOf(goal.id)}
              share={shares.get(goal.id)!}
              open={openId === goal.id}
              onOpen={() => onOpen(goal.id)}
              below={below(goal)}
              parentShown
              whose={whose}
            />
          ))}
          {adding === "company" ? (
            <div className="py-2">{writer}</div>
          ) : onAddCompany ? (
            <AddRow
              onClick={onAddCompany}
              empty={company.length === 0}
              hue={company.length ? hueOf(company[0]!.id) : undefined}
            >
              {t("addCompany")}
            </AddRow>
          ) : null}
        </div>
      ) : null}

      {mine.length || adding === "own" || onAdd ? (
        <div className="grid">
          {team && (mine.length || adding === "own") ? (
            <span className="pb-1 type-label text-foreground">
              {whose ? t("justTheirs", { name: whose }) : t("justYours")}
            </span>
          ) : null}
          {mine.map((goal) => (
            <Row
              key={goal.id}
              goal={goal}
              hue={hueOf(goal.id)}
              share={shares.get(goal.id)!}
              open={openId === goal.id}
              onOpen={() => onOpen(goal.id)}
              below={below(goal)}
              whose={whose}
            />
          ))}
          {adding === "own" ? (
            <div className="py-2">{writer}</div>
          ) : onAdd ? (
            <AddRow
              onClick={onAdd}
              empty={mine.length === 0}
              hue={mine.length ? hueOf(mine[0]!.id) : undefined}
            >
              {team ? t("addOwn") : t("add")}
            </AddRow>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** One colour per goal: those under the team's goal in its colour, the others each their own. */
export function chainHues(team: TeamGoal | null, goals: PlanObjectiveDto[]) {
  const teamIndex = team ? GOAL_HUES.indexOf(team.hue) : -1;
  const rest = GOAL_HUES.filter((_, i) => i !== teamIndex);
  const map = new Map<string, string>();
  let next = 0;
  for (const goal of goals) {
    if (team && goal.parentObjectiveId === team.goal.id)
      map.set(goal.id, team.hue);
    else map.set(goal.id, rest[next++ % rest.length]!);
  }
  return (id: string) => map.get(id) ?? "var(--muted-foreground)";
}

function TeamHead({ team, whose }: { team: TeamGoal; whose?: string }) {
  const t = useTranslations("performanceUi.Chain");
  const { goal, parent, hue } = team;
  const { figure, line } = useGoalFigure(goal.measurement);
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 pb-3">
      <span className="grid min-w-[86px] justify-items-center gap-0.5 text-center">
        <span
          className="type-moment leading-none tabular-nums"
          style={{ color: hue }}
        >
          {figure}
        </span>
        <span className="max-w-28 type-meta text-foreground/75">{line}</span>
      </span>
      <div className="grid min-w-0 gap-1">
        <span className="type-label text-primary-ink">
          {whose && goal.isOwn ? t("teamGoalYours") : t("teamGoal", { name: firstName(goal.ownerName) })}
        </span>
        <span className="type-section-title text-foreground">{goal.title}</span>
        {parent ? (
          <span className="flex min-w-0 items-center gap-1.5 type-control text-foreground/75">
            <ArrowUp aria-hidden className="size-3.5 shrink-0" />
            <span className="truncate">
              {t("serves", { goal: parent.title })}
            </span>
          </span>
        ) : null}
      </div>
    </div>
  );
}

function Row({
  goal,
  hue,
  share,
  open,
  onOpen,
  below,
  parentShown,
  whose,
}: {
  goal: PlanObjectiveDto;
  hue: string;
  share: number;
  open: boolean;
  onOpen: () => void;
  below: ReactNode;
  /** Say what it counts toward: for the goals outside the team's. */
  parentShown?: boolean;
  whose?: string;
}) {
  const t = useTranslations("performanceUi.Chain");
  const manual = goal.measurement?.method === "ManualPercentage";
  const parent = goal.directionPath.at(-1);
  return (
    <div className="border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "-mx-3 grid w-[calc(100%+1.5rem)] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 rounded-inset px-3 py-3.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring",
          open ? "bg-primary/[0.07]" : "hover:bg-foreground/[0.035]"
        )}
      >
        <i
          aria-hidden
          className="size-2.5 rounded-full"
          style={{ background: hue }}
        />
        <span className="grid min-w-0 gap-0.5">
          <span className="type-narrative text-foreground">{goal.title}</span>
          <span className="truncate type-control text-foreground/75">
            {manual ? (whose ? t("manualOf", { name: whose }) : t("manual")) : goal.measurementSummary}
          </span>
          {parentShown && parent ? (
            <span className="flex min-w-0 items-center gap-1.5 type-meta text-foreground/75">
              <ArrowUp aria-hidden className="size-3.5 shrink-0" />
              <span className="truncate">{parent}</span>
            </span>
          ) : null}
        </span>
        <span className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="h-1.5 w-16 overflow-hidden rounded-full bg-foreground/10"
          >
            <span
              className="block h-full rounded-full"
              style={{ width: `${Math.min(100, share)}%`, background: hue }}
            />
          </span>
          <span className="w-10 text-end type-subsection-title tabular-nums text-foreground">
            {Math.round(share)}%
          </span>
        </span>
      </button>
      {below}
    </div>
  );
}

/** How every group adds a goal: a dashed slot in the group's colour while it has none, a plain row once it has some. */
function AddRow({
  onClick,
  children,
  empty = false,
  hue = "var(--primary)",
}: {
  onClick: () => void;
  children: ReactNode;
  empty?: boolean;
  hue?: string;
}) {
  if (empty)
    return (
      <button
        type="button"
        onClick={onClick}
        className="my-1.5 flex items-center gap-3 rounded-inset border border-dashed px-4 py-3.5 text-start type-control-strong text-primary-ink outline-none transition-colors hover:bg-foreground/[0.035] focus-visible:ring-2 focus-visible:ring-ring"
        style={{ borderColor: `color-mix(in oklab, ${hue} 55%, transparent)` }}
      >
        <span
          className="grid size-7 place-items-center rounded-full text-background"
          style={{ background: hue }}
        >
          <Plus aria-hidden className="size-4" />
        </span>
        {children}
      </button>
    );
  return (
    <button
      type="button"
      onClick={onClick}
      className="-mx-3 flex items-center gap-3 rounded-inset px-3 py-3.5 text-start type-control-strong text-primary-ink outline-none hover:bg-foreground/[0.035] focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        className="grid size-7 place-items-center rounded-full"
        style={{
          background: `color-mix(in oklab, ${hue} 16%, transparent)`,
          color: hue,
        }}
      >
        <Plus aria-hidden className="size-4" />
      </span>
      {children}
    </button>
  );
}

/** Each goal's share of the plan: its weight, or an even split while none is set. */
export function planShares(goals: Pick<PlanObjectiveDto, "id" | "planWeight">[]): Map<string, number> {
  const even = goals.length ? 100 / goals.length : 0;
  return new Map(goals.map((goal) => [goal.id, goal.planWeight ?? even]));
}
