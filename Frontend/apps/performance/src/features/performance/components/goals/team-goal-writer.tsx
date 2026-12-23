"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import { useAuth } from "@repo/auth";
import type { AlignmentMapNodeDto, CycleSummaryDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Label } from "@repo/ds/components/ui/label";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { Check, X } from "@repo/ds/icons";
import { PersonInitials } from "@repo/performance-ui";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useGoalMutations } from "../../api/use-performance";
import { GOAL_HUES, useGoalFigure } from "@repo/performance-ui";
import { GoalFace, GoalOwner, useMeasureFields } from "../year/year-goals";

/**
 * A team's goal for the year, written in place on the team's tab (D-170, B-747): which company goal it serves, as the
 * company's goals themselves; the goal; its measure, like the company's in setup; and the card as the team will see it.
 * The manager owns it and it runs the whole year: Fusion fills both in.
 */
export function TeamGoalWriter({ cycle, unit, companies, initialParentId = null, onDone, onCancel }: {
  cycle: CycleSummaryDto;
  unit: { orgUnitId: string; name: string };
  companies: AlignmentMapNodeDto[];
  initialParentId?: string | null;
  onDone?: () => void;
  /** For another goal: closing leaves the ones there are. The first has no Cancel; it's the tab's job. */
  onCancel?: () => void;
}) {
  const t = useTranslations("goals.TeamWriter");
  const { user } = useAuth();
  const mutations = useGoalMutations(cycle.id);
  const [parentId, setParentId] = useState<string | null>(initialParentId ?? (companies.length === 1 ? companies[0]!.id : null));
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState<"publish" | "draft" | null>(null);
  const measure = useMeasureFields(null, cycle.startDate, cycle.endDate);
  const index = companies.findIndex((goal) => goal.id === parentId);
  const hue = GOAL_HUES[Math.max(index, 0) % GOAL_HUES.length]!;
  const parent = index >= 0 ? companies[index]! : null;
  const ready = Boolean(parentId) && title.trim() !== "" && measure.measured && Boolean(user?.employeeId);

  const save = async (publish: boolean) => {
    setBusy(publish ? "publish" : "draft");
    try {
      const created = await mutations.create.mutateAsync({
        request: {
          orgUnitId: unit.orgUnitId,
          orgUnitName: unit.name,
          title: title.trim(),
          description: null,
          accountablePersonId: user!.employeeId!,
          parentObjectiveId: parentId,
          startDate: cycle.startDate,
          endDate: cycle.endDate,
          measurement: measure.measurement(),
        },
        expectedVersion: cycle.version,
      });
      if (publish) await mutations.publish.mutateAsync({ objectiveId: created.node.id, expectedVersion: created.node.version });
      toast.success(publish ? t("published") : t("kept"));
      onDone?.();
    } catch (error) {
      reportPerformanceFailure(error, t("failed"));
      setBusy(null);
    }
  };

  return (
    <section aria-label={t("title", { year: cycle.name })} className="grid gap-6 rounded-surface bg-card p-surface lg:p-7">
      <div className="flex items-center gap-2">
        <h2 className="me-auto type-section-title text-foreground">{t("title", { year: cycle.name })}</h2>
        {onCancel ? <Button variant="ghost" size="icon" aria-label={t("cancel")} title={t("cancel")} onClick={onCancel}><X /></Button> : null}
      </div>

      <div className="grid gap-2.5">
        <span id="team-goal-under" className="type-label text-foreground">{t("under")}</span>
        {/* eslint-disable-next-line no-restricted-syntax -- the company goals as their own cards (owner, colour, measure), not option labels */}
        <div role="radiogroup" aria-labelledby="team-goal-under" className="grid gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
          {companies.map((goal, i) => (
            <CompanyChoice key={goal.id} goal={goal} hue={GOAL_HUES[i % GOAL_HUES.length]!} chosen={goal.id === parentId} onChoose={() => setParentId(goal.id)} />
          ))}
        </div>
      </div>

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid content-start gap-5">
          <div className="grid gap-2">
            <Label htmlFor="team-goal-title">{t("theGoal")}</Label>
            <Textarea id="team-goal-title" value={title} rows={1} maxLength={300} autoFocus placeholder={t("placeholder")}
              onChange={(e) => setTitle(e.target.value)} voice="title" className="min-h-0 resize-none" />
          </div>
          <div className="grid gap-2">
            <span className="type-label text-foreground">{t("measuredBy")}</span>
            {measure.fields}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="type-label text-foreground">{t("howItShows")}</span>
          <div aria-hidden className="flex flex-col gap-3 rounded-surface bg-inlay px-6 py-[22px]">
            <GoalOwner name={user?.fullName ?? null} photo={null} />
            <GoalFace goal={{ key: 0, title: title.trim() || t("placeholder"), ownerEmployeeId: user?.employeeId ?? "", measurement: measure.preview }} hue={hue} />
            {parent ? <span className="truncate type-control-strong text-muted-foreground">{t("underLine", { goal: parent.title })}</span> : null}
          </div>
          <div className="mt-auto flex items-center justify-end gap-2 pt-3">
            <Button variant="ghost" writes pending={busy === "draft"} disabled={!ready || busy !== null} onClick={() => void save(false)}>{t("draft")}</Button>
            <Button size="lg" writes pending={busy === "publish"} disabled={!ready || busy !== null} onClick={() => void save(true)}>{t("publish")}</Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A company goal to write under: its owner, its measure and its title, the chosen one ringed in its colour. */
function CompanyChoice({ goal, hue, chosen, onChoose }: { goal: AlignmentMapNodeDto; hue: string; chosen: boolean; onChoose: () => void }) {
  const { line } = useGoalFigure(goal.measurement);
  return (
    <button type="button" role="radio" aria-checked={chosen} onClick={onChoose}
      className={cn(
        "grid content-start gap-2.5 rounded-inset bg-inlay px-4 py-3.5 text-start outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring",
        chosen ? "shadow-[0_0_0_2px_var(--goal-hue)]" : "hover:shadow-[0_0_0_1.5px_var(--border)]",
      )}
      style={{ "--goal-hue": hue } as React.CSSProperties}>
      <span className="flex items-center gap-2">
        <PersonInitials name={goal.ownerName} id={goal.ownerEmployeeId} size="xs" />
        <span className="grow truncate type-control-strong text-foreground">{goal.ownerName}</span>
        {chosen ? <Check aria-hidden className="size-4" style={{ color: hue }} /> : null}
      </span>
      <span className="h-1 w-10 rounded-full" style={{ background: hue }} />
      <span className="type-narrative text-foreground">{goal.title}</span>
      {line && goal.measurement?.method !== "ManualPercentage" ? <span className="type-meta text-foreground/75">{line}</span> : null}
    </button>
  );
}
