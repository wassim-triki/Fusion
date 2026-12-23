"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { AlignmentMapNodeDto, PlanObjectiveDto } from "@repo/api";
import { Button, cn } from "@repo/ds";
import { ArrowRight, Landmark, Plus } from "@repo/ds/icons";
import { GOAL_HUES, useGoalFigure } from "../goal-figure";
import { PersonInitials } from "../people";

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
  ownerOf,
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
  /** Whose a company goal is, so its face can head the goals under it. */
  ownerOf?: (objectiveId: string) => GoalOwner | null;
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
  const byParent = new Map<string, PlanObjectiveDto[]>();
  for (const goal of company)
    byParent.set(goal.parentObjectiveId!, [...(byParent.get(goal.parentObjectiveId!) ?? []), goal]);
  const hueOf = chainHues(team, goals);
  // What the chosen weights leave: the bar's empty end, until the plan adds up to 100.
  const left =
    100 - [...shares.values()].reduce((sum, share) => sum + share, 0);

  return (
    <div className="grid gap-5">
      <div className="flex h-control-sm gap-1 type-control-strong tabular-nums" aria-hidden={goals.length === 0}>
        {goals.map((goal) => {
          const weight = Math.round(shares.get(goal.id)!);
          return (
            <button
              key={goal.id}
              type="button"
              onClick={() => onOpen(goal.id)}
              title={t("share", { title: goal.title, weight })}
              aria-label={t("share", { title: goal.title, weight })}
              className="h-full min-w-2 overflow-hidden rounded-control-sm px-3 text-start text-background outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={{ flex: shares.get(goal.id), background: hueOf(goal.id) }}
            >
              {weight}%
            </button>
          );
        })}
        {goals.length === 0 || left > 0.5 ? (
          <span
            title={t("left", { weight: Math.round(left) })}
            className="flex h-full min-w-2 items-center overflow-hidden rounded-control-sm bg-inlay px-3 whitespace-nowrap text-foreground ring-1 ring-inset ring-border"
            style={{ flex: goals.length ? left : 1 }}
          >
            {goals.length ? t("left", { weight: Math.round(left) }) : null}
          </span>
        ) : null}
      </div>

      {team ? (
        <div className="overflow-hidden rounded-inset" style={{ background: `color-mix(in oklab, ${team.hue} 8%, var(--inlay))` }}>
          {team.parent ? (
            <CompanyGoal title={team.parent.title} owner={{ id: team.parent.ownerEmployeeId, name: team.parent.ownerName }} />
          ) : null}
          <TeamHead team={team} mine={Boolean(whose) && team.goal.isOwn} linked={under.length > 0 || Boolean(onAddUnder)} />
          <div className="grid pb-2">
            {under.map((goal) => (
              <Row
                key={goal.id}
                goal={goal}
                hue={hueOf(goal.id)}
                share={shares.get(goal.id)!}
                open={openId === goal.id}
                onOpen={() => onOpen(goal.id)}
                below={below(goal)}
                inBlock
              />
            ))}
            {adding === "team" ? (
              <div className="px-4 py-2">{writer}</div>
            ) : onAddUnder ? (
              <AddUnder onClick={onAddUnder} hue={team.hue}>
                {under.length
                  ? t("addUnder", { name: firstName(team.goal.ownerName) })
                  : t("firstUnder", { name: firstName(team.goal.ownerName) })}
              </AddUnder>
            ) : null}
          </div>
        </div>
      ) : null}

      {company.length || adding === "company" || onAddCompany ? (
        <Group title={t("towardCompany")} addLabel={t("addCompany")}
          onAdd={company.length && adding !== "company" ? onAddCompany : undefined}>
          {[...byParent].map(([parentId, under]) => (
            <div key={parentId} className="overflow-hidden rounded-inset bg-inlay">
              <CompanyGoal title={under[0]!.directionPath.at(-1) ?? ""} owner={ownerOf?.(parentId) ?? null} />
              {under.map((goal) => (
                <Row
                  key={goal.id}
                  goal={goal}
                  hue={hueOf(goal.id)}
                  share={shares.get(goal.id)!}
                  open={openId === goal.id}
                  onOpen={() => onOpen(goal.id)}
                  below={below(goal)}
                  inBlock
                />
              ))}
            </div>
          ))}
          {adding === "company" ? (
            <div className="py-2">{writer}</div>
          ) : onAddCompany && !company.length ? (
            <AddRow onClick={onAddCompany}>{t("addCompany")}</AddRow>
          ) : null}
        </Group>
      ) : null}

      {mine.length || adding === "own" || onAdd ? (
        <Group title={team ? (whose ? t("justTheirs", { name: whose }) : t("justYours")) : null} addLabel={team ? t("addOwn") : t("add")}
          onAdd={mine.length && adding !== "own" ? onAdd : undefined}>
          {mine.map((goal) => (
            <Row
              key={goal.id}
              goal={goal}
              hue={hueOf(goal.id)}
              share={shares.get(goal.id)!}
              open={openId === goal.id}
              onOpen={() => onOpen(goal.id)}
              below={below(goal)}
            />
          ))}
          {adding === "own" ? (
            <div className="py-2">{writer}</div>
          ) : onAdd && !mine.length ? (
            <AddRow onClick={onAdd}>{team ? t("addOwn") : t("add")}</AddRow>
          ) : null}
        </Group>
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

export interface GoalOwner {
  id: string | null;
  name: string | null;
}

/**
 * One goal above the person's, in the chain they hang from: its owner's face, and a line running down to the next.
 * The faces share the column of the shares below, so the line lands on the person's own goal.
 */
function ChainLink({ owner, label, title, lead = false, linked = true, onOpen, children }: {
  owner: GoalOwner | null;
  label: string;
  title: string;
  /** The goal the block is about, said larger. */
  lead?: boolean;
  linked?: boolean;
  /** Opens the goal from its title. */
  onOpen?: () => void;
  children?: ReactNode;
}) {
  const words = cn("text-foreground", lead ? "type-page-title" : "type-narrative");
  return (
    <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 px-4 pt-4 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto]">
      <span className="row-span-2 flex flex-col items-center gap-2 sm:row-span-1" aria-hidden>
        {owner ? (
          <PersonInitials name={owner.name} id={owner.id} size="lg" />
        ) : (
          <span className="grid size-10 place-items-center rounded-full bg-foreground/10 text-foreground"><Landmark className="size-5" /></span>
        )}
        <span className={cn("-mb-2 min-h-5 w-0.5 flex-1 rounded-full", linked && "bg-foreground/30")} />
      </span>
      <span className="grid min-w-0 content-start gap-0.5 pb-3">
        <span className="type-label text-foreground/80">{label}</span>
        {onOpen ? (
          <button type="button" onClick={onOpen} className={cn("justify-self-start rounded-detail text-start outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring", words)}>{title}</button>
        ) : (
          <span className={words}>{title}</span>
        )}
      </span>
      {children}
    </div>
  );
}

/** The team's goal at the head of what counts toward it, with its figure. `mine`: read by the person whose goal it is. */
export function TeamHead({ team, mine = false, linked, onOpen }: { team: TeamGoal; mine?: boolean; linked: boolean; onOpen?: () => void }) {
  const t = useTranslations("performanceUi.Chain");
  const { goal } = team;
  const { figure, line, from, what } = useGoalFigure(goal.measurement);
  return (
    <ChainLink
      lead
      linked={linked}
      onOpen={onOpen}
      owner={{ id: goal.ownerEmployeeId, name: goal.ownerName }}
      label={mine ? t("teamGoalYours") : t("teamGoal", { name: firstName(goal.ownerName) })}
      title={goal.title}
    >
      <span className="grid content-start gap-1 pb-3 sm:justify-items-end">
        <span className="flex items-center gap-2 type-moment-figure text-foreground">
          {from ? (
            <>
              <span className="text-foreground/60">{from}</span>
              <ArrowRight aria-hidden className="size-5 text-foreground/60" />
            </>
          ) : null}
          {figure}
        </span>
        <span className="type-body text-foreground/80">{from ? what : line}</span>
      </span>
    </ChainLink>
  );
}

export function CompanyGoal({ title, owner, onOpen }: { title: string; owner: GoalOwner | null; onOpen?: () => void }) {
  const t = useTranslations("performanceUi.Chain");
  return (
    <ChainLink
      owner={owner?.name ? owner : null}
      label={owner?.name ? t("companyGoalOf", { name: firstName(owner.name) }) : t("companyGoal")}
      title={title}
      onOpen={onOpen}
    />
  );
}

/** The chain's open end: a share not given yet, in the place the next goal takes. */
function AddUnder({ onClick, hue, children }: { onClick: () => void; hue: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-4 rounded-inset px-4 py-3 text-start type-control-strong text-foreground outline-none hover:bg-foreground/[0.035] focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="grid h-control-sm place-items-center rounded-control-sm border border-dashed" style={{ borderColor: hue, color: hue }}>
        <Plus aria-hidden className="size-4" />
      </span>
      {children}
    </button>
  );
}

/** Goals that serve the same thing: what that is, with the way to add one more on its line. */
function Group({ title, addLabel, onAdd, children }: { title: string | null; addLabel: string; onAdd?: () => void; children: ReactNode }) {
  const t = useTranslations("performanceUi.Chain");
  return (
    <div className="grid gap-2">
      {title || onAdd ? (
        <div className="flex min-h-control-sm items-center gap-3">
          {title ? <h3 className="type-subsection-title text-foreground">{title}</h3> : null}
          {onAdd ? (
            <Button size="sm" variant="ghost" aria-label={addLabel} onClick={onAdd} className="ms-auto">
              <Plus data-icon="inline-start" aria-hidden />
              {t("add")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

/** A goal in the plan: its share in the colour it has on the bar, what it is, and how it's measured. */
function Row({
  goal,
  hue,
  share,
  open,
  onOpen,
  below,
  inBlock = false,
}: {
  goal: PlanObjectiveDto;
  hue: string;
  share: number;
  open: boolean;
  onOpen: () => void;
  below: ReactNode;
  /** Inside the block of the goal it counts toward: a line in it, not a block of its own. */
  inBlock?: boolean;
}) {
  const manual = goal.measurement?.method === "ManualPercentage";
  return (
    <div className={inBlock ? undefined : "rounded-inset bg-inlay"}>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 rounded-inset px-4 py-3.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[auto_minmax(0,1fr)_auto]",
          open ? "bg-primary/[0.07]" : "hover:bg-foreground/[0.035]"
        )}
      >
        <span
          className="grid h-control-sm w-14 place-items-center rounded-control-sm type-control-strong tabular-nums text-background"
          style={{ background: hue }}
        >
          {Math.round(share)}%
        </span>
        <span className="min-w-0 type-section-title text-foreground">{goal.title}</span>
        <span className="col-start-2 type-body tabular-nums text-foreground sm:col-start-3">
          {manual ? "0 → 100%" : goal.measurementSummary?.replace(/(\d) %/g, "$1%")}
        </span>
      </button>
      {below}
    </div>
  );
}

/** How a group with no goal yet adds its first one. */
function AddRow({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-mx-3 flex items-center gap-3 rounded-inset px-3 py-3.5 text-start type-control-strong text-primary-ink outline-none hover:bg-foreground/[0.035] focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-primary">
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
