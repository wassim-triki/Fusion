import type { DevelopmentGoalStatus } from "@repo/api";

/** The colours development goals take in turn, kept off the plan's own so the two never read as one. */
export const GROWTH_HUES = ["var(--identity-4)", "var(--identity-6)", "var(--identity-5)", "var(--identity-2)", "var(--identity-3)"];

const STAGE: Record<DevelopmentGoalStatus, 0 | 1 | 2> = { NotStarted: 0, InProgress: 1, Done: 2 };

/** A leaf growing out of a point: `angle` 0 points right, -90 up. */
function Leaf({ x, y, angle, length, width, fill }: { x: number; y: number; angle: number; length: number; width: number; fill: string }) {
  const l = length;
  const w = width;
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${angle})`}
      d={`M0 0C${l * 0.25} ${-w} ${l * 0.75} ${-w} ${l} 0C${l * 0.75} ${w * 0.7} ${l * 0.25} ${w * 0.7} 0 0Z`}
      fill={fill}
    />
  );
}

/** A development goal as a plant: a seedling before it starts, growing while it's worked on, in bloom once done. */
export function GrowthPlant({ status, kind, hue }: { status: DevelopmentGoalStatus; kind: number; hue: string }) {
  const stage = STAGE[status];
  const deep = `color-mix(in oklab, ${hue} 70%, var(--card))`;
  const soft = `color-mix(in oklab, ${hue} 45%, var(--card))`;
  const light = `color-mix(in oklab, ${hue} 70%, white)`;
  const stem = { fill: "none", stroke: deep, strokeWidth: 4, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 120 170" preserveAspectRatio="xMidYMax slice" aria-hidden className="absolute inset-0 size-full">
      <circle cx="60" cy="72" r="46" fill={hue} opacity="0.13" />
      {stage === 0 ? (
        <>
          <path d="M60 146C60 136 60 130 60 122" {...stem} />
          <Leaf x={60} y={124} angle={-28} length={24} width={10} fill={hue} />
          <Leaf x={60} y={124} angle={-152} length={24} width={10} fill={light} />
        </>
      ) : kind % 3 === 0 ? (
        <>
          <path d={stage === 1 ? "M60 146C56 122 64 104 60 78" : "M60 146C56 118 64 92 60 58"} {...stem} />
          <Leaf x={59} y={130} angle={-24} length={38} width={15} fill={hue} />
          <Leaf x={60} y={114} angle={-154} length={38} width={15} fill={light} />
          <Leaf x={61} y={97} angle={-34} length={32} width={13} fill={hue} />
          {stage === 1 ? (
            <>
              <Leaf x={60} y={80} angle={-68} length={26} width={10} fill={light} />
              <Leaf x={60} y={82} angle={-124} length={24} width={9} fill={hue} />
            </>
          ) : (
            <>
              {Array.from({ length: 8 }, (_, i) => (
                <ellipse key={i} cx="60" cy="38" rx="7.5" ry="14" transform={`rotate(${i * 45} 60 54)`} fill={i % 2 ? hue : light} />
              ))}
              <circle cx="60" cy="54" r="8.5" fill={deep} />
            </>
          )}
        </>
      ) : kind % 3 === 1 ? (
        <>
          <Leaf x={60} y={148} angle={-128} length={stage === 1 ? 58 : 66} width={13} fill={soft} />
          <Leaf x={60} y={148} angle={-50} length={stage === 1 ? 52 : 64} width={13} fill={deep} />
          <path d={stage === 1 ? "M60 146C62 122 56 104 60 82" : "M60 146C62 118 56 92 60 66"} {...stem} />
          {stage === 1 ? (
            <path d="M60 84C48 78 49 62 60 50C71 62 72 78 60 84Z" fill={hue} />
          ) : (
            <>
              <path d="M60 72C38 70 36 48 40 32C48 36 52 42 60 72Z" fill={hue} />
              <path d="M60 72C82 70 84 48 80 32C72 36 68 42 60 72Z" fill={hue} />
              <path d="M60 72C46 60 48 40 60 26C72 40 74 60 60 72Z" fill={light} />
            </>
          )}
        </>
      ) : (
        <>
          <path d="M60 146C60 124 60 108 60 84M60 122C52 114 44 110 38 102M60 112C68 104 76 100 82 92" {...stem} />
          {[[36, 98, 13], [84, 88, 13], [60, 76, 16], [46, 86, 9], [74, 104, 8]].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill={i % 2 ? light : hue} />
          ))}
          {stage === 2 ? [[60, 48, 14], [40, 64, 11], [81, 62, 11]].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill={i ? hue : light} />
          )) : null}
        </>
      )}
      <ellipse cx="60" cy="172" rx="92" ry="28" fill={soft} />
    </svg>
  );
}
