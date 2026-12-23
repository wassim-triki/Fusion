"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type {
  PerformanceReviewDto,
  RatingScaleLevelDto,
  ReviewAnswerInput,
  ReviewCitation,
  ReviewItemAssessmentDto,
  ReviewItemResponseInput,
  ReviewPotential,
} from "@repo/api";
import { REVIEW_POTENTIALS } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Input } from "@repo/ds/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ds/components/ui/popover";
import { Pencil } from "@repo/ds/icons";
import { toast } from "@repo/ds/toast";
import { PersonInitials } from "@repo/performance-ui";
import { useReviewAssessmentMutations } from "../../api/use-reviews";
import { performanceFailure, reportPerformanceFailure } from "../../api/performance-failure";
import { firstName } from "../year/year-words";

export type Side = "self" | "manager";

interface AnswerState { text: string; citations: ReviewCitation[] }
interface GradeState { grade: number; reason: string }

/** The side's goal grade: changed by hand with a reason (D-38), else the measure's. */
export function gradeOf(item: ReviewItemAssessmentDto, side: Side): number {
  return (side === "self" ? item.selfGrade : item.managerGrade) ?? item.grade ?? 0;
}

/** The plan's grade: goals' grades by their weights (shared evenly when none is set), D-25. */
export function planGrade(goals: readonly ReviewItemAssessmentDto[], grade: (item: ReviewItemAssessmentDto) => number): number {
  if (goals.length === 0) return 0;
  const weights = goals.map((g) => g.weight ?? 0);
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return goals.reduce((sum, g) => sum + grade(g), 0) / goals.length;
  return goals.reduce((sum, g, i) => sum + grade(g) * weights[i]!, 0) / total;
}

/** A grade, 0 to 1, as the share of the goal's target reached: "31%" (B-459). */
export function gradeShare(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** The measure's words behind the grade's icon (D-51): "From 6 to 3.5 seconds, aiming for 3", "2 of 3 milestones done", "71 %". */
export function useMeasureWords() {
  const t = useTranslations("reviews.Form");
  return (item: ReviewItemAssessmentDto) => {
    const m = item.measurement;
    if (m?.method === "WeightedMilestones") return t("milestonesDone", { done: m.milestones.filter((x) => x.isCompleted).length, count: m.milestones.length });
    if (m?.method === "NumericTarget" && m.target != null && m.baseline != null) {
      const value = item.currentActual ?? m.baseline;
      const there = m.target >= m.baseline ? value >= m.target : value <= m.target;
      return t(value === m.baseline ? "stillAt" : there ? "fromTo" : "fromToAiming", { from: m.baseline, value, target: m.target, unit: m.unit ?? "" });
    }
    if (m?.method === "NumericTarget" && m.target != null) return t("valueOfTarget", { value: item.currentActual ?? m.baseline ?? 0, target: m.target, unit: m.unit ?? "" });
    return t("percent", { value: Math.round(item.progress ?? 0) });
  };
}

/** The scale as pills, a level's meaning on hover; the person's own pick marked with their face (the manager's form). */
export function Scale({ levels, value, onPick, label, readOnly, mine }: {
  levels: RatingScaleLevelDto[];
  value: number | null;
  onPick: (value: number) => void;
  label: string;
  readOnly?: boolean;
  mine?: { value: number | null; name: string; id?: string };
}) {
  return (
    <div className="grid gap-2">
      <div role="group" aria-label={label} className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-1.5">
        {levels.map((level) => (
          <button key={level.value} type="button" aria-pressed={value === level.value} disabled={readOnly} title={level.description ?? undefined}
            onClick={() => onPick(level.value)}
            className={cn("relative rounded-full px-3 py-2 text-center text-[13px] font-medium transition-colors disabled:cursor-default",
              value === level.value ? "bg-primary font-semibold text-primary-foreground" : "bg-inlay text-foreground enabled:hover:bg-foreground/[0.08]")}>
            {level.label}
            {mine && mine.value === level.value ? (
              <span className="absolute -end-1 -top-[7px]" title={mine.name}><PersonInitials name={mine.name} id={mine.id} size="xs" className="size-4 text-[8px]" /></span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}

/** What the form holds while it's being written; saved a moment after each change. */
interface Draft {
  answers: Record<string, AnswerState>;
  grades: Record<string, GradeState | null>;
  /** The person's words on each goal (D-184). */
  words: Record<string, AnswerState>;
  ratings: Record<string, number | null>;
  overall: number | null;
  potential: ReviewPotential | null;
}

function initial(record: PerformanceReviewDto, side: Side): Draft {
  const own = side === "self" ? "Person" : "Manager";
  const answers: Record<string, AnswerState> = {};
  for (const q of record.questions.filter((q) => q.audience === own)) {
    const text = (side === "self" ? q.selfAnswer : q.managerAnswer) ?? "";
    answers[q.questionId] = { text, citations: side === "self" ? q.selfCitations ?? [] : q.managerCitations ?? [] };
  }
  const grades: Record<string, GradeState | null> = {};
  const ratings: Record<string, number | null> = {};
  const words: Record<string, AnswerState> = {};
  for (const item of record.items) {
    if (item.kind === "Objective") {
      if (side === "self") words[item.itemId] = { text: item.selfReflection ?? "", citations: [] };
      const grade = side === "self" ? item.selfGrade : item.managerGrade;
      const reason = side === "self" ? item.selfGradeReason : item.managerGradeReason;
      grades[item.itemId] = grade != null ? { grade, reason: reason ?? "" } : null;
    } else ratings[item.itemId] = (side === "self" ? item.selfRating : item.managerRating) ?? null;
  }
  const assessment = side === "self" ? record.selfAssessment : record.managerAssessment;
  return { answers, words, grades, ratings, overall: assessment?.overallRating ?? null, potential: side === "manager" ? record.potential : null };
}

/**
 * One side's review being written (H3): saved a moment after each change, then sent. The words are the round's questions;
 * goals carry their measure's grade; competencies and the overall view on the company's scale. Saving is the page's own
 * to say (the header), so a message comes up only when it fails.
 */
export function useReviewDraftForm(record: PerformanceReviewDto, side: Side) {
  const t = useTranslations("reviews.Form");
  const tToast = useTranslations("ds.toast");
  const mutations = useReviewAssessmentMutations(record.id, record.cycleId);
  const [draft, setDraft] = useState<Draft>(() => initial(record, side));
  const version = useRef(record.version);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef<Promise<void> | null>(null);
  const unsaved = useRef(false);
  const latest = useRef(draft);
  latest.current = draft;
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  useEffect(() => { version.current = record.version; }, [record.version]);

  const request = useCallback(() => {
    const d = latest.current;
    const items: ReviewItemResponseInput[] = record.items.map((item) => item.kind === "Objective"
      ? {
        kind: item.kind, itemId: item.itemId, grade: d.grades[item.itemId]?.grade ?? null, gradeReason: d.grades[item.itemId]?.reason ?? null,
        ...(side === "self" ? { reflection: d.words[item.itemId]?.text.trim() || null } : {}),
      }
      : { kind: item.kind, itemId: item.itemId, rating: d.ratings[item.itemId] ?? null });
    const answers: ReviewAnswerInput[] = Object.entries(d.answers).map(([questionId, a]) => ({
      questionId, text: a.text.trim() ? a.text.trim() : null, citations: a.citations.length ? a.citations : null,
    }));
    return { expectedVersion: version.current, summary: "", overallRating: d.overall, items, answers, potential: d.potential };
  }, [record.items, side]);

  const failed = `review-save-${record.id}-${side}`;
  // One save after another, each with the version the last one left; sending waits for them all.
  const save = useCallback((): Promise<void> => {
    unsaved.current = false;
    const run = (saving.current ?? Promise.resolve()).then(async () => {
      setState("saving");
      try {
        const result = await (side === "self" ? mutations.saveSelf.mutateAsync(request()) : mutations.saveManager.mutateAsync(request()));
        version.current = result.version;
        setState("saved");
        toast.dismiss(failed);
      } catch (error) {
        setState("failed");
        const failure = performanceFailure(error, t("couldntSave"));
        // Trying again only helps when nothing changed under the page.
        if (failure.refresh) reportPerformanceFailure(error, t("couldntSave"));
        else toast.error(failure.message, { id: failed, duration: Infinity, action: { label: tToast("retry"), onClick: () => void save() } });
      }
    });
    saving.current = run;
    return run;
  }, [mutations.saveManager, mutations.saveSelf, request, side, t, tToast, failed]);

  const change = useCallback((update: (d: Draft) => Draft) => {
    setDraft((d) => {
      const next = update(d);
      latest.current = next;
      return next;
    });
    unsaved.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 700);
  }, [save]);
  // Leaving within that moment still saves the last words.
  const saveNow = useRef(save);
  useEffect(() => { saveNow.current = save; }, [save]);
  useEffect(() => {
    const flush = () => {
      if (timer.current) clearTimeout(timer.current);
      if (unsaved.current) void saveNow.current();
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const send = async () => {
    if (timer.current) clearTimeout(timer.current);
    const pending = unsaved.current;
    unsaved.current = false;
    try {
      await saving.current;
      const sent = await (side === "self" ? mutations.submitSelf.mutateAsync(request()) : mutations.submitManager.mutateAsync(request()));
      toast.dismiss(failed);
      return sent;
    } catch (error) {
      unsaved.current ||= pending;
      throw error;
    }
  };
  const sending = side === "self" ? mutations.submitSelf.isLoading : mutations.submitManager.isLoading;
  return { draft, change, send, sending, state };
}

export function GradeChange({ item, value, onChange, readOnly, className }: {
  item: ReviewItemAssessmentDto;
  value: GradeState | null;
  onChange: (next: GradeState | null) => void;
  readOnly?: boolean;
  className?: string;
}) {
  const t = useTranslations("reviews.Form");
  const [open, setOpen] = useState(false);
  const [grade, setGrade] = useState("");
  const [reason, setReason] = useState("");
  const number = Number(grade);
  const valid = grade.trim() !== "" && Number.isFinite(number) && number >= 0 && number <= 100 && reason.trim().length > 0;
  const start = (next: boolean) => {
    if (next) { setGrade(String(Math.round((value?.grade ?? item.grade ?? 0) * 100))); setReason(value?.reason ?? ""); }
    setOpen(next);
  };
  if (readOnly && !value) return null;
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      {value ? <span className="max-w-[28ch] truncate type-meta text-primary-ink" title={value.reason}>{t("changedTo", { grade: gradeShare(value.grade), reason: value.reason })}</span> : null}
      {readOnly ? null : (
        <Popover open={open} onOpenChange={start}>
          <PopoverTrigger asChild>
            <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-foreground">
              <Pencil data-icon="inline-start" aria-hidden />{t("change")}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="grid w-72 gap-3 p-4">
            <label className="flex items-center gap-2 type-label text-foreground">
              <Input type="number" step="5" min={0} max={100} aria-label={t("grade")} className="h-9 w-20" value={grade} onChange={(e) => setGrade(e.target.value)} />%
            </label>
            <Input aria-label={t("why")} placeholder={t("why")} className="h-9" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="flex items-center gap-2">
              {value ? <Button size="sm" variant="ghost" onClick={() => { onChange(null); setOpen(false); }}>{t("useTheMeasure")}</Button> : null}
              <Button size="sm" className="ms-auto" disabled={!valid} onClick={() => { onChange({ grade: Math.round(number) / 100, reason: reason.trim() }); setOpen(false); }}>{t("setGrade")}</Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </span>
  );
}

export function PotentialPick({ value, onPick, readOnly }: { value: ReviewPotential | null; onPick: (p: ReviewPotential) => void; readOnly: boolean }) {
  const t = useTranslations("reviews.Form");
  return (
    <div role="group" aria-label={t("potential")} className="grid grid-cols-3 gap-2">
      {REVIEW_POTENTIALS.map((p) => (
        <button key={p} type="button" aria-pressed={value === p} disabled={readOnly} onClick={() => onPick(p)}
          className={cn("min-h-12 rounded-control px-2 py-2 text-center type-control-strong transition-colors disabled:cursor-default", value === p ? "bg-primary text-primary-foreground" : "bg-inlay text-foreground enabled:hover:shadow-[inset_0_0_0_1.5px_var(--border)]")}>
          {t(`potentials.${p}`)}
        </button>
      ))}
    </div>
  );
}

/** The two people of a review by first name, for the form's words. */
export function names(record: PerformanceReviewDto) {
  return { subject: firstName(record.subjectDisplayName), reviewer: firstName(record.reviewerDisplayName) };
}
