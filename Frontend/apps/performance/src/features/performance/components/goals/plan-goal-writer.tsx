"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type {
  AddPlanObjectiveRequest,
  CoachMeasureDto,
  AlignmentTargetDto,
  CycleSummaryDto,
  PlanStarterDto,
} from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@repo/ds/components/ui/input-group";
import { Label } from "@repo/ds/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ds/components/ui/select";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { Check, ListChecks, Percent, Sparkles, Target } from "@repo/ds/icons";

const MINE = "only-mine";
import { PersonInitials } from "@repo/performance-ui";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useMeasureFields } from "../year/year-goals";

/**
 * A goal written in the plan itself, where it will sit (B-750): ideas from the person's job and the goals above them,
 * the goal, what it counts toward, its measure and its share of the plan. It runs the whole year: Fusion fills that in.
 */
function WriterBody({
  cycle,
  targets,
  teamGoalId,
  standaloneAllowed,
  ideas,
  ideasLoading = false,
  start,
  weightLeft,
  onTakeIdea,
  onAdd,
  onCancel,
}: {
  cycle: CycleSummaryDto;
  targets: AlignmentTargetDto[];
  /** The team's goal: what a new goal counts toward unless it opened on another. */
  teamGoalId: string | null;
  standaloneAllowed: boolean;
  /** Suggested goals not in the plan yet; empty while AI is off or has nothing. */
  ideas: PlanStarterDto[];
  ideasLoading?: boolean;
  /** What it opened on: an idea, or the goal it should count toward. */
  start: {
    title: string;
    parentObjectiveId: string | null;
    measure?: CoachMeasureDto | null;
  } | null;
  /** What the chosen weights leave, when someone chose one; null keeps the plan shared evenly. */
  weightLeft: number | null;
  /** Opens the writer again on an idea, its title, goal and measure filled in. */
  onTakeIdea: (idea: PlanStarterDto) => void;
  onAdd: (
    request: Omit<AddPlanObjectiveRequest, "expectedVersion">
  ) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useTranslations("goals.PlanWriter");
  const fallback =
    targets.find((x) => x.id === teamGoalId) ??
    targets.find((x) => x.ownershipScope !== "Company") ??
    targets[0] ??
    null;
  // One list: the goal it opened on first, the others under it, "Only mine" last when the company allows it.
  const firstId = start?.parentObjectiveId ?? fallback?.id ?? null;
  const ordered = [...targets].sort(
    (x, y) => Number(y.id === firstId) - Number(x.id === firstId)
  );
  const [title, setTitle] = useState(start?.title ?? "");
  const [parentId, setParentId] = useState<string | null>(
    // Opened in a group, it keeps that group's choice: "just yours" means no goal above, when the company allows it.
    start
      ? (start.parentObjectiveId ??
          (standaloneAllowed ? null : (fallback?.id ?? null)))
      : fallback
        ? fallback.id
        : null
  );
  const [weight, setWeight] = useState(
    weightLeft !== null && weightLeft > 0 ? String(weightLeft) : ""
  );
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    // One motion: it fades and slides in while the page brings the title into view, the cursor already in it.
    const frame = requestAnimationFrame(() => {
      titleRef.current?.focus({ preventScroll: true });
      titleRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const close = onCancel;
  const measure = useMeasureFields(
    start?.measure ?? null,
    cycle.startDate,
    cycle.endDate
  );
  const weightNum = weight.trim() === "" ? null : Math.round(Number(weight));
  const weightOk = weightNum === null || (weightNum > 0 && weightNum <= 100);
  const ready =
    title.trim() !== "" &&
    measure.measured &&
    weightOk &&
    (parentId !== null || standaloneAllowed);

  const add = async () => {
    setBusy(true);
    try {
      await onAdd({
        title: title.trim(),
        description: null,
        parentObjectiveId: parentId,
        startDate: cycle.startDate,
        endDate: cycle.endDate,
        measurement: measure.measurement(),
        planWeight: weightNum,
      });
      close();
    } catch (error) {
      reportPerformanceFailure(error, t("failed"));
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5 rounded-surface bg-inlay p-5 lg:p-6">
      <h3 className="type-section-title text-foreground">{t("title")}</h3>

      {ideasLoading ? (
        <div aria-hidden className="grid gap-2.5">
          <span className="flex items-center gap-1.5 type-label text-foreground">
            <Sparkles aria-hidden className="size-4 text-primary-ink" />
            {t("ideas")}
          </span>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="grid content-start gap-2.5 rounded-inset bg-card px-4 py-3.5"
              >
                <span className="h-3 w-2/3 animate-pulse rounded-full bg-muted-foreground/15" />
                <span className="h-4 w-full animate-pulse rounded-full bg-muted-foreground/15" />
                <span className="h-4 w-4/5 animate-pulse rounded-full bg-muted-foreground/15" />
                <span className="mt-1 h-8 w-16 animate-pulse rounded-control bg-muted-foreground/15" />
              </div>
            ))}
          </div>
        </div>
      ) : ideas.length ? (
        <div className="grid gap-2.5">
          <span className="flex items-center gap-1.5 type-label text-foreground">
            <Sparkles aria-hidden className="size-4 text-primary-ink" />
            {t("ideas")}
          </span>
          <div className="grid gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
            {ideas.map((idea) => {
              const used = idea.title === title.trim();
              return (
                <div
                  key={idea.title}
                  className={cn(
                    "flex flex-col gap-2 rounded-inset bg-card px-4 py-3.5",
                    used && "shadow-[0_0_0_2px_var(--primary)]"
                  )}
                >
                  {idea.parentObjectiveId === teamGoalId ? null : (
                    <span className="type-meta text-foreground/75">
                      {idea.parentTitle
                        ? t("toward", { goal: idea.parentTitle })
                        : t("fromJob")}
                    </span>
                  )}
                  <span className="type-narrative text-foreground">
                    {idea.title}
                  </span>
                  <span className="mt-auto grid gap-2.5 pt-1">
                    {idea.measure ? (
                      <IdeaMeasure measure={idea.measure} />
                    ) : null}
                    {used ? (
                      <span className="flex items-center gap-1 type-control-strong text-primary-ink">
                        <Check aria-hidden className="size-4" />
                        {t("inUse")}
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="justify-self-start"
                        onClick={() => onTakeIdea(idea)}
                      >
                        {t("useIt")}
                      </Button>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="grid gap-2">
        <Label htmlFor="plan-goal-title">{t("theGoal")}</Label>
        <Textarea
          id="plan-goal-title"
          ref={titleRef}
          value={title}
          rows={1}
          maxLength={300}
          placeholder={t("placeholder")}
          onChange={(e) => setTitle(e.target.value)}
          voice="title"
          className="min-h-0 resize-none bg-card"
        />
      </div>

      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_10rem]">
        <div className="grid content-start gap-2">
          <Label htmlFor="plan-goal-toward">{t("countsToward")}</Label>
          <Select
            value={parentId ?? MINE}
            onValueChange={(id) => setParentId(id === MINE ? null : id)}
          >
            <SelectTrigger id="plan-goal-toward" className="w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ordered.map((target) => (
                <SelectItem key={target.id} value={target.id}>
                  <span className="flex min-w-0 items-center gap-2">
                    <PersonInitials
                      name={target.accountablePersonName}
                      id={target.accountablePersonId}
                      size="xs"
                    />
                    <span className="truncate">{target.title}</span>
                  </span>
                </SelectItem>
              ))}
              {standaloneAllowed ? (
                <SelectItem value={MINE}>{t("onlyMine")}</SelectItem>
              ) : null}
            </SelectContent>
          </Select>
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="plan-goal-share">{t("share")}</Label>
          <InputGroup className="bg-card">
            <InputGroupInput
              id="plan-goal-share"
              inputMode="numeric"
              value={weight}
              placeholder={t("even")}
              onChange={(e) => setWeight(e.target.value.replace(/[^\d]/g, ""))}
              aria-invalid={!weightOk}
            />
            <InputGroupAddon align="inline-end">%</InputGroupAddon>
          </InputGroup>
        </div>
      </div>

      <div className="grid gap-2">
        <span className="type-label text-foreground">{t("measuredBy")}</span>
        {measure.fields}
      </div>

      <div className="flex items-center justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={close}>
          {t("cancel")}
        </Button>
        <Button
          size="lg"
          writes
          pending={busy}
          disabled={!ready || busy}
          onClick={() => void add()}
        >
          {t("add")}
        </Button>
      </div>
    </div>
  );
}

type WriterProps = Parameters<typeof WriterBody>[0];

/**
 * A goal written in the plan itself, where it will sit (B-750). It slides in once; taking an idea refills what's inside
 * without opening it again.
 */
export function PlanGoalWriter(props: WriterProps) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const close = () => {
    setShown(false);
    window.setTimeout(props.onCancel, 180);
  };
  const key = props.start
    ? `${props.start.title}|${props.start.parentObjectiveId ?? ""}`
    : "blank";
  return (
    <div
      className={cn(
        "transition-[opacity,transform] duration-200 ease-out",
        shown ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
      )}
    >
      <WriterBody key={key} {...props} onCancel={close} />
    </div>
  );
}

/** How an idea is measured, in one quiet line: the numbers, its steps, or a percentage moved by hand. */
function IdeaMeasure({
  measure,
}: {
  measure: NonNullable<PlanStarterDto["measure"]>;
}) {
  const t = useTranslations("goals.PlanWriter");
  const [Icon, text] =
    measure.method === "NumericTarget"
      ? [
          Target,
          `${measure.baseline != null ? `${measure.baseline} → ` : ""}${measure.target} ${measure.unit ?? ""}`,
        ]
      : measure.method === "WeightedMilestones"
        ? [ListChecks, t("steps", { count: measure.milestones?.length ?? 0 })]
        : [Percent, t("byHand")];
  return (
    <span className="flex min-w-0 items-center gap-1.5 type-control text-foreground/75">
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate">{text}</span>
    </span>
  );
}
