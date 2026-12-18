import type { ComponentType, SVGProps } from "react";

import { cn } from "../lib/utils";
import { Check, Clapping, HelpCircle, MessagesSquare, OneOnOnes, Target } from "../icons";

/** What a thing is, by colour and mark (B-548): people stay neutral, the kind of information carries the hue. */
export type Kind = "praise" | "feedback" | "ask" | "task" | "goal" | "meeting";

export const KIND_ICON: Record<Kind, ComponentType<SVGProps<SVGSVGElement>>> = {
  praise: Clapping,
  feedback: MessagesSquare,
  ask: HelpCircle,
  task: Check,
  goal: Target,
  meeting: OneOnOnes,
};

/** The kind's text colour, for an icon standing alone (a count, a button). */
export const KIND_TEXT: Record<Kind, string> = {
  praise: "text-kind-praise",
  feedback: "text-kind-feedback",
  ask: "text-kind-ask",
  task: "text-kind-task",
  goal: "text-kind-goal",
  meeting: "text-kind-meeting",
};

const KIND_WELL: Record<Kind, string> = {
  praise: "bg-kind-praise/15 text-kind-praise",
  feedback: "bg-kind-feedback/15 text-kind-feedback",
  ask: "bg-kind-ask/15 text-kind-ask",
  task: "bg-kind-task/15 text-kind-task",
  goal: "bg-kind-goal/15 text-kind-goal",
  meeting: "bg-kind-meeting/15 text-kind-meeting",
};

const SIZE = { xs: "size-[22px] [&_svg]:size-[13px]", sm: "size-7 [&_svg]:size-3.5", md: "size-[30px] [&_svg]:size-4", lg: "size-9 [&_svg]:size-4" } as const;

/** The kind's mark: its icon in its hue on a soft well of the same hue. `label` names it for those who can't see colour. */
export function KindMark({ kind, size = "md", label, className }: { kind: Kind; size?: keyof typeof SIZE; label?: string; className?: string }) {
  const Icon = KIND_ICON[kind];
  return (
    <span
      title={label}
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      aria-label={label}
      className={cn("grid shrink-0 place-items-center rounded-control-sm", SIZE[size], KIND_WELL[kind], className)}
    >
      <Icon aria-hidden />
    </span>
  );
}
