"use client";

import type { AgendaSourceKind, ObjectiveStatus, OneOnOneTopicDto } from "@repo/api";
import { Bar, KIND_ICON, KIND_TEXT, KindMark, type BarTone, type Kind } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { PencilLine, Sparkles } from "@repo/ds/icons";
import { useTranslations } from "next-intl";

/** Where an agenda topic came from, as a kind (B-548): a starter question has none and stays neutral. */
const SOURCE_KIND: Record<AgendaSourceKind, Kind | null> = {
  Objective: "goal",
  UpdateRequest: "ask",
  Feedback: "feedback",
  Praise: "praise",
  Action: "task",
  Starter: null,
};


/** What a 1:1 is about, in one line: its first real subject with where it came from, and how many more. */
export function TopicLine({ topics, className }: { topics: OneOnOneTopicDto[]; className?: string }) {
  const t = useTranslations("oneOnOnes.ByWeek");
  const first = topics[0];
  if (!first) return null;
  const kind = first.kind && first.kind !== "Review" ? SOURCE_KIND[first.kind] : first.kind ? "goal" : null;
  const Icon = kind ? KIND_ICON[kind] : first.kind === "Starter" ? Sparkles : PencilLine;
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5 type-meta text-foreground", className)}>
      <Icon className={cn("size-3.5 shrink-0", kind ? KIND_TEXT[kind] : "text-muted-foreground")} aria-hidden />
      <span className="min-w-0 truncate">{first.text}</span>
      {topics.length > 1 ? <span className="shrink-0 text-muted-foreground">{t("andMore", { count: topics.length - 1 })}</span> : null}
    </span>
  );
}

/**
 * Where a talking point came from, as an icon well: the shape tells sources apart, and only an objective in trouble
 * takes a tint, because that is state.
 */
export function SourceWell({ kind, size = "md" }: { kind: AgendaSourceKind; status?: ObjectiveStatus | null; size?: "sm" | "md" }) {
  const as = SOURCE_KIND[kind];
  if (as) return <KindMark kind={as} size={size === "sm" ? "sm" : "lg"} />;
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-control-sm bg-inlay text-muted-foreground", size === "sm" ? "size-7" : "size-9")}>
      <Sparkles className={size === "sm" ? "size-3.5" : "size-4"} />
    </span>
  );
}

/** A goal's progress against where it should be today: the bar, with the pace marked on it. */
export function PaceBar({ value, pace, tone, label }: { value: number; pace: number; tone: BarTone; label: string }) {
  return (
    <span className="relative flex min-w-0 flex-1 items-center">
      <Bar value={value} tone={tone} size="sm" label={label} />
      <span aria-hidden className="absolute inset-y-[-3px] w-0.5 rounded-full bg-foreground/55" style={{ insetInlineStart: `${Math.max(0, Math.min(100, pace))}%` }} />
    </span>
  );
}
