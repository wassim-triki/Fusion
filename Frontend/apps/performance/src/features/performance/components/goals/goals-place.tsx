"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { PageFailure } from "@repo/auth";
import { teamGoalOf } from "@repo/performance-ui";
import { Button } from "@repo/ds/components/ui/button";
import { Landmark, Plus, User, Users } from "@repo/ds/icons";
import { LinkTabs, PageContainer, EmptyPage, type LinkTab } from "@repo/ds/shell";
import { GoalsPageSkeleton, goalsShape, GoalsTabSkeleton } from "@/shell/workspace-skeletons";
import { useAlignmentMap, useCurrentCycle, useGoals, useTeamYear } from "../../api/use-performance";
import { useWorkforceMe } from "../../api/use-workforce-me";
import { useWorkspaceContext } from "../../api/use-workspace";
import { ContentUnavailable } from "../content-unavailable";
import { useObjectiveRecord } from "../objective-record/use-objective-record";
import { CompanyComposerHost, type CompanyComposerState } from "./company-composer-host";
import { CompanyGoals, goalTree } from "./goals-company";
import { TeamGoals } from "./goals-team";
import { GoalsYou } from "./goals-you";
import { GOALS_SPOTS } from "./goals-tour";
import { TeamGoalWriter } from "./team-goal-writer";

export type GoalsTab = "you" | "unit" | "company";

/** Which tab an address opens: the one asked for when the viewer has it, else their plan, else the company's goals. */
export function goalsTab(asked: string | null, has: { plan: boolean; unit: boolean }): GoalsTab {
  if (asked === "company") return "company";
  if (asked === "unit" && has.unit) return "unit";
  return has.plan ? "you" : "company";
}

/**
 * Goals (D-33, D-62, D-83): one place for every level. You is your plan; your unit is its goals with your team's under
 * them; Company is the company's goals with the units' under each. The tab lives in the address, so each can be
 * linked to.
 */
export function GoalsPlace({ tab: asked }: { tab?: GoalsTab } = {}) {
  const t = useTranslations("goals.Place");
  const params = useSearchParams();
  const router = useRouter();
  const context = useWorkspaceContext();
  const capabilities = context.data?.capabilities;
  const participates = context.data?.destinations.myPlan ?? false;
  const detail = useCurrentCycle(Boolean(context.data));
  const cycle = detail.data?.cycle ?? null;
  const running = cycle && cycle.state !== "Draft" ? cycle : null;
  const me = useWorkforceMe(Boolean(context.data));
  const unit = me.data?.employee?.orgUnit ?? null;

  const tab = goalsTab(params.get("tab") ?? asked ?? null, { plan: participates, unit: Boolean(unit) });

  const map = useAlignmentMap(running?.id ?? null);
  const setsDirection = capabilities?.canViewOrgDirection ?? false;
  const leads = context.data?.destinations.team ?? false;
  const teamYear = useTeamYear(running?.id ?? null, tab === "unit" && leads);
  const overview = useGoals(running?.id ?? null, tab === "company" && setsDirection);
  const record = useObjectiveRecord();
  // The team goal writer, opened for another goal (the first is written in place): under the company goal picked, if any.
  const [teamWriter, setTeamWriter] = useState<{ parentId: string | null } | null>(null);
  const [companyComposer, setCompanyComposer] = useState<CompanyComposerState | null>(null);

  const tree = useMemo(() => goalTree(map.data?.nodes ?? [], unit?.orgUnitId ?? null), [map.data, unit?.orgUnitId]);


  if (context.isLoading || detail.isLoading) return <GoalsPageSkeleton tab={goalsShape(params.get("tab") ?? asked, context.data ? participates : true)} label={t("loading")} />;
  if (context.error) return <ContentUnavailable error={context.error} onRetry={context.refetch} />;
  if (detail.error) return <ContentUnavailable error={detail.error} onRetry={detail.refetch} />;
  if (!running) {
    return (
      <PageContainer>
        <EmptyPage headingLevel={1} title={t("noYearYet")} />
      </PageContainer>
    );
  }

  const address = (next: { tab?: GoalsTab }) => {
    const query = new URLSearchParams(params.toString());
    query.set("tab", next.tab ?? "company");
    return `/goals?${query.toString()}`;
  };
  const tabs: LinkTab[] = [
    ...(participates ? [{ key: "you", label: t("you"), href: address({ tab: "you" }), icon: User }] : []),
    ...(unit ? [{ key: "unit", label: t("yourTeam"), href: address({ tab: "unit" }), icon: Users, tour: context.data?.destinations.team ? GOALS_SPOTS.team : undefined }] : []),
    { key: "company", label: t("company"), href: address({ tab: "company" }), icon: Landmark },
  ];
  const header = (actions?: ReactNode) => (
    <div className="flex flex-wrap items-end gap-3 pt-2">
      <div className="grid gap-3">
        <h1 className="type-display text-foreground">{t("goals")}</h1>
        <LinkTabs label={t("goals")} tabs={tabs} current={tab} />
      </div>
      {actions ? <div className="ms-auto flex items-center gap-2">{actions}</div> : null}
    </div>
  );
  const open = (objectiveId: string) => record.open({ cycleId: running.id, objectiveId });
  // An ended year is read-only (B-481): its pages offer nothing to add; the server refuses it too.
  const ended = running.state === "Closed";
  const canAddUnitGoal = !ended && ((capabilities?.administers ?? false) || (capabilities?.managesOrgObjectives ?? false));
  const canAddCompanyGoal = !ended && ((capabilities?.administers ?? false) || (capabilities?.publishesStrategy ?? false));
  const addUnitGoal = (parentId: string | null) => {
    setTeamWriter({ parentId });
    if (tab !== "unit") router.push(address({ tab: "unit" }), { scroll: false });
  };

  // Until the team has its goal, the tab writes it in place; the header's Add is for a second one.
  const hasTeamGoal = [...tree.byId.values()].some((node) => node.kind === "OrgUnit" && node.orgUnitId === unit?.orgUnitId);
  let body: ReactNode;
  if (tab === "you") {
    body = <GoalsYou cycle={running} header={header} team={map.data ? teamGoalOf(map.data.nodes, { unitId: unit?.orgUnitId ?? null }) : map.error ? null : undefined} />;
  } else {
    const add = tab === "company" && canAddCompanyGoal ? (
      <Button writes onClick={() => setCompanyComposer({ mode: "create" })}>
        <Plus aria-hidden className="size-4" />
        {t("addACompanyGoal")}
      </Button>
    ) : tab === "unit" && canAddUnitGoal && hasTeamGoal ? (
      <Button writes variant="outline" onClick={() => addUnitGoal(null)}>
        <Plus aria-hidden className="size-4" />
        {t("addAUnitGoal")}
      </Button>
    ) : null;
    body = (
      <>
        {header(add ?? undefined)}
        {map.isLoading ? (
          <GoalsTabSkeleton tab={tab} label={t("loading")} />
        ) : map.error || !map.data ? (
          <PageFailure error={map.error} onRetry={map.refetch} />
        ) : tab === "unit" && unit ? (
          <TeamGoals tree={tree} unitId={unit.orgUnitId} cycleId={running.id} team={teamYear.data ?? undefined} onOpen={open}
            onOpenCompany={() => router.push(address({ tab: "company" }), { scroll: false })}
            writing={Boolean(teamWriter)}
            writer={canAddUnitGoal ? (
              <TeamGoalWriter key={teamWriter?.parentId ?? "first"} cycle={running} unit={{ orgUnitId: unit.orgUnitId, name: unit.name }} companies={tree.companies}
                initialParentId={teamWriter?.parentId ?? null} onDone={() => setTeamWriter(null)}
                onCancel={hasTeamGoal ? () => setTeamWriter(null) : undefined} />
            ) : undefined} />
        ) : (
          <CompanyGoals
            tree={tree}
            myUnitId={unit?.orgUnitId ?? null}
            drafts={(overview.data?.nodes ?? []).filter((node) => node.state === "Draft")}
            cycle={running}
            onOpen={open}
            onOpenUnit={() => router.push(address({ tab: "unit" }), { scroll: false })}
            onAddUnitGoal={canAddUnitGoal ? addUnitGoal : undefined}
            unitsWithoutGoal={ended ? [] : map.data.unitsWithoutGoal}
          />
        )}
      </>
    );
  }

  return (
    <PageContainer>
      <div className="grid max-w-[1120px] gap-[18px]">{body}</div>
      {companyComposer ? <CompanyComposerHost cycle={running} state={companyComposer} onClose={() => setCompanyComposer(null)} /> : null}
    </PageContainer>
  );
}
