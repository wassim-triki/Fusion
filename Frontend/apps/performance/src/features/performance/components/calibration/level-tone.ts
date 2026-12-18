/** One colour per rating level, low to high, so a level reads the same in the spread, on a flagged row and in a manager's list. */
// One hue, lighter to deeper: the levels are an order, not a set of statuses, so none reads as an alarm or a success.
const RAMP = [
  { dot: "bg-primary/25", fill: "bg-primary/15" },
  { dot: "bg-primary/40", fill: "bg-primary/25" },
  { dot: "bg-primary/55", fill: "bg-primary/35" },
  { dot: "bg-primary/70", fill: "bg-primary/50" },
  { dot: "bg-primary/85", fill: "bg-primary/65" },
  { dot: "bg-primary", fill: "bg-primary/80" },
] as const;

/** The tone of the level at `index` (0 lowest) on a scale of `count` levels. */
export function levelTone(index: number, count: number) {
  return RAMP[count <= 1 ? 0 : Math.round((index * (RAMP.length - 1)) / (count - 1))]!;
}
