"use client";

import type { AgendaSourceKind, ObjectiveStatus, OneOnOneBeatDto, OneOnOneTopicDto } from "@repo/api";
import { Bar, KIND_ICON, KIND_TEXT, KindMark, type BarTone, type Kind } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { PencilLine, Sparkles } from "@repo/ds/icons";
import { rhythmPosition, rhythmWindow, shortDay } from "./one-on-one-lib";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";
import { useOneOnOneWords } from "./one-on-one-lib";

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
  const t = useTranslations("oneOnOnes.RhythmRow");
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

/** A meeting time as a block: the day over the time; today's in amber. */
export function TimeBlock({ iso, size = "md", className }: { iso: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const w = useOneOnOneWords();
  const { day, time, today } = w.timeBlock(iso);
  if (size === "sm") {
    return (
      <span
        className={cn(
          "inline-flex items-baseline gap-1.5 rounded-control-sm px-2 py-1",
          today ? "bg-primary-tint text-primary-ink ring-1 ring-primary-ring" : "bg-inlay text-foreground",
          className,
        )}
      >
        <span className={cn("type-eyebrow", today ? "" : "text-muted-foreground")}>{day}</span>
        <span className="type-label tabular-nums">{time}</span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        "flex shrink-0 flex-col items-center justify-center rounded-control text-center",
        size === "lg" ? "w-20 py-2.5" : "w-16 py-2",
        today ? "bg-primary-tint text-primary-ink ring-1 ring-primary-ring" : "bg-inlay text-foreground",
        className,
      )}
    >
      <span className={cn("type-eyebrow", today ? "" : "text-muted-foreground")}>{day}</span>
      <span className={size === "lg" ? "type-metric" : "type-label tabular-nums"}>{time}</span>
    </span>
  );
}

/** Week labels over the rhythm strips, with today marked. */
export function RhythmScale({ className }: { className?: string }) {
  const format = useFormat();
  const tr = useTranslations("oneOnOnes.RhythmScale");
  const window = rhythmWindow();
  const day = 86_400_000;
  const ticks = [-42, -28, -14, 0, 14].map((offset) => window.start + (offset + 42) * day);
  return (
    <div className={cn("relative h-4", className)} aria-hidden>
      {ticks.map((t, i) => (
        <span
          key={t}
          className={cn("absolute -translate-x-1/2 whitespace-nowrap type-meta", i === 3 ? "font-semibold text-primary-ink" : "text-muted-foreground")}
          style={{ left: `${rhythmPosition(t, window) * 100}%` }}
        >
          {i === 3 ? tr("today") : shortDay(new Date(t), format.locale)}
        </span>
      ))}
    </div>
  );
}

/**
 * A series' last six weeks and next meeting on one line: held meetings filled, missed ones hollow, the next ringed.
 * A next meeting beyond the window sits at the end.
 */
export function RhythmStrip({ beats, label }: { beats: readonly OneOnOneBeatDto[]; label: string }) {
  const format = useFormat();
  const t = useTranslations("oneOnOnes.RhythmStrip");
  const window = rhythmWindow();
  const today = rhythmPosition(Date.now(), window);
  const held = beats.filter((b) => b.state === "Completed").length;
  const missed = beats.filter((b) => b.state === "NotHeld").length;
  return (
    <div className="relative h-7" role="img" aria-label={t("heldMissedInTheLast", { label, held, missed })}>
      <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
      <span className="absolute top-0.5 bottom-0.5 w-px bg-primary/50" style={{ left: `${today * 100}%` }} />
      {beats.map((beat) => (
        <span
          key={`${beat.at}-${beat.state}`}
          title={`${shortDay(beat.at, format.locale)}: ${beat.state === "Completed" ? "held" : beat.state === "NotHeld" ? "missed" : "next"}`}
          className={cn(
            "absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full",
            beat.state === "Completed" && "bg-success",
            beat.state === "NotHeld" && "border-2 border-muted-foreground/60 bg-card",
            beat.state === "Upcoming" && "border-2 border-primary bg-card ring-4 ring-primary-tint",
          )}
          style={{ left: `${rhythmPosition(beat.at, window) * 100}%` }}
        />
      ))}
    </div>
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
