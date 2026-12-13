/** One colour per rating level, low to high, so a level reads the same in the spread, on a flagged row and in a manager's list. */
const RAMP = [
  { dot: "bg-destructive", fill: "bg-destructive/30" },
  { dot: "bg-warning", fill: "bg-warning/30" },
  { dot: "bg-muted-foreground", fill: "bg-muted-foreground/30" },
  { dot: "bg-success", fill: "bg-success/30" },
  { dot: "bg-info", fill: "bg-info/30" },
  { dot: "bg-chart-5", fill: "bg-chart-5/30" },
] as const;

/** The tone of the level at `index` (0 lowest) on a scale of `count` levels. */
export function levelTone(index: number, count: number) {
  return RAMP[count <= 1 ? 0 : Math.round((index * (RAMP.length - 1)) / (count - 1))]!;
}
