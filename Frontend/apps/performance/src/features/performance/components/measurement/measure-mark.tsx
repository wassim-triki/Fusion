import type { MeasurementMethod } from "@repo/api";
import { cn } from "@repo/ds";

/** A small picture of each way a goal is measured: a number moving to its target, a bar filling, milestones done. */
export function MeasureMark({ method }: { method: MeasurementMethod }) {
  if (method === "NumericTarget") return <span aria-hidden className="type-label tabular-nums text-foreground">12<span className="text-primary"> → </span>40</span>;
  if (method === "ManualPercentage")
    return <span aria-hidden className="flex h-1.5 w-12 overflow-hidden rounded-full bg-foreground/10"><span className="w-3/5 rounded-full bg-primary" /></span>;
  return (
    <span aria-hidden className="flex w-12 gap-1">
      {[true, true, false].map((done, index) => <span key={index} className={cn("h-1.5 flex-1 rounded-full", done ? "bg-primary" : "bg-foreground/10")} />)}
    </span>
  );
}
