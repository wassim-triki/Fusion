import type { ReactNode } from "react";
import { personHue, personInitials } from "@repo/ds/components/ui/person-avatar";

/** A stop on the dial, in months from the year's start (0–12). */
export type DialStop = {
  key: "goals" | "checkIns" | "reviews";
  title: string;
  from: number;
  to: number;
};

export type DialPerson = { employeeId: string; name: string };

const W = 620;
const H = 520;
const CX = 310;
const CY = 262;
const R = 168;

/** Fits the page without a scroll: at most what the screen leaves under the title and above the button. */
const DIAL_SIZE = "h-[min(600px,calc(100dvh-150px))] w-auto max-w-full overflow-visible";

const angle = (m: number) => ((-90 + m * 30) * Math.PI) / 180;
const point = (m: number, r: number): [number, number] => [
  CX + r * Math.cos(angle(m)),
  CY + r * Math.sin(angle(m)),
];
const n = (v: number) => Number(v.toFixed(1));
const arcPath = (from: number, to: number) => {
  const [x1, y1] = point(from, R);
  const [x2, y2] = point(to, R);
  return `M${n(x1)} ${n(y1)}A${R} ${R} 0 ${to - from > 6 ? 1 : 0} 1 ${n(x2)} ${n(y2)}`;
};
const star = (x: number, r: number) => {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    d += `${i ? "L" : "M"}${n(x + rr * Math.cos(a))} ${n(rr * Math.sin(a))}`;
  }
  return `${d}Z`;
};

/** A face as Fusion draws it: initials in the person's hue on a 16% fill, inside a 60% ring. */
function Face({ name, x }: { name: string; x: number }) {
  const hue = `var(--identity-${personHue(name)})`;
  return (
    <g>
      <circle
        cx={x}
        cy={0}
        r={13}
        strokeWidth={1.5}
        style={{
          fill: `color-mix(in oklab, ${hue} 16%, var(--background))`,
          stroke: `color-mix(in oklab, ${hue} 60%, transparent)`,
        }}
      />
      <text
        x={x}
        y={3.4}
        textAnchor="middle"
        className="text-[9.5px] font-semibold"
        style={{ fill: hue }}
      >
        {personInitials(name)}
      </text>
    </g>
  );
}

/** Each stop's picture, drawn from x = 0; its width places it beside the ring. */
function picture(
  key: DialStop["key"],
  people: DialPerson[]
): { width: number; node: ReactNode } | null {
  if (key === "reviews")
    return {
      width: 102,
      node: [0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          d={star(9 + i * 21, 9)}
          className={i < 4 ? "fill-primary" : "fill-muted"}
        />
      )),
    };
  if (key === "goals")
    return {
      width: 92,
      node: [0.9, 0.55, 0.75].map((fill, i) => (
        <g key={i}>
          <rect x={0} y={-11 + i * 9} width={92} height={5} rx={2.5} className="fill-muted" />
          <rect x={0} y={-11 + i * 9} width={92 * fill} height={5} rx={2.5} className="fill-primary" />
        </g>
      )),
    };
  // Two different faces, so the pair reads as two people.
  const first = people[0];
  const second = people.find((p) => first && personInitials(p.name) !== personInitials(first.name));
  if (!first || !second) return null;
  const pair = [first, second];
  return {
    width: 72,
    node: (
      <>
        <Face name={pair[0]!.name} x={13} />
        <line
          x1={28}
          y1={0}
          x2={44}
          y2={0}
          strokeWidth={1.5}
          strokeDasharray="2 3"
          className="stroke-muted-foreground/50"
        />
        <Face name={pair[1]!.name} x={59} />
      </>
    ),
  };
}

/**
 * The year as its dial (B-675): twelve months around a ring from the year's start, each stop as an arc where it falls,
 * with a small picture beside it, today's mark at the top and the year's name inside. The arcs draw in once.
 */
export function YearDial({
  months,
  stops,
  today,
  todayLabel,
  name,
  people,
  label,
}: {
  /** The twelve short month names from the year's start. */
  months: string[];
  stops: DialStop[];
  /** Where today falls, in months from the start; null when it's outside the year. */
  today: number | null;
  todayLabel: string;
  name: string;
  people: DialPerson[];
  label: string;
}) {
  const [tx, ty] = point(today ?? 0, R);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={label}
      direction="ltr"
      className={DIAL_SIZE}
    >
      <circle cx={CX} cy={CY} r={R} strokeWidth={7} className="fill-none stroke-muted" />
      {Array.from({ length: 52 }, (_, w) => {
        const [x, y] = point((w * 12) / 52, R - 15);
        return (
          <circle
            key={w}
            cx={n(x)}
            cy={n(y)}
            r={w % 4.33 < 1 ? 1.6 : 1}
            className="fill-muted-foreground/35"
          />
        );
      })}
      {months.map((month, i) => {
        const [x, y] = point(i + 0.5, R - 36);
        return (
          <text
            key={i}
            x={n(x)}
            y={n(y + 4)}
            textAnchor="middle"
            className={
              i === 0
                ? "fill-primary-ink text-[11.5px] font-semibold"
                : "fill-muted-foreground text-[11.5px] font-medium"
            }
          >
            {month}
          </text>
        );
      })}

      {stops.map((stop, k) => {
        const delay = 0.15 + k * 0.18;
        const length = Math.round((((stop.to - stop.from) * 30 * Math.PI) / 180) * R + 10);
        const mid = (stop.from + stop.to) / 2;
        const cos = Math.cos(angle(mid));
        const sin = Math.sin(angle(mid));
        const side = cos > 0.2 ? "start" : cos < -0.2 ? "end" : "middle";
        const [lx, ly0] = point(mid, R + 32);
        const ly = ly0 + (sin > 0.5 ? 12 : sin < -0.5 ? -40 : -14);
        const pic = picture(stop.key, people);
        const px = pic
          ? side === "start"
            ? lx
            : side === "end"
              ? lx - pic.width
              : lx - pic.width / 2
          : 0;
        return (
          <g key={stop.key}>
            <path
              d={arcPath(stop.from, stop.to)}
              strokeWidth={7}
              strokeLinecap="round"
              strokeDasharray={length}
              strokeDashoffset={length}
              className="fill-none stroke-primary"
            >
              <animate
                attributeName="stroke-dashoffset"
                from={length}
                to={0}
                begin={`${delay}s`}
                dur="1s"
                calcMode="spline"
                keyTimes="0;1"
                keySplines="0.3 0.7 0.2 1"
                fill="freeze"
              />
            </path>
            {[stop.from, stop.to].map((m, e) => {
              const [cx, cy] = point(m, R);
              return (
                <circle
                  key={e}
                  cx={n(cx)}
                  cy={n(cy)}
                  r={4.5}
                  strokeWidth={2.5}
                  opacity={0}
                  className="fill-background stroke-primary"
                >
                  <animate
                    attributeName="opacity"
                    from={0}
                    to={1}
                    begin={`${delay + 0.7}s`}
                    dur="0.3s"
                    fill="freeze"
                  />
                </circle>
              );
            })}
            <text
              x={n(lx)}
              y={n(ly)}
              textAnchor={side}
              className="fill-foreground font-editorial text-[19px] font-medium"
            >
              {stop.title}
            </text>
            {pic ? (
              <g transform={`translate(${n(px)} ${n(ly + 24)})`}>{pic.node}</g>
            ) : null}
          </g>
        );
      })}

      <circle
        cx={n(tx)}
        cy={n(ty)}
        r={6.5}
        strokeWidth={1.5}
        className="animate-ping fill-none stroke-primary-ink [transform-box:fill-box] [transform-origin:center]"
      />
      <circle
        cx={n(tx)}
        cy={n(ty)}
        r={6.5}
        strokeWidth={2.5}
        className="fill-background stroke-primary-ink"
      />
      {today !== null ? (
        <text
          x={n(tx - 14)}
          y={n(ty - 12)}
          textAnchor="end"
          className="fill-primary-ink text-[11.5px] font-semibold"
        >
          {todayLabel}
        </text>
      ) : null}

      <text
        x={CX}
        y={CY + 16}
        textAnchor="middle"
        className="fill-foreground font-editorial text-[46px] font-medium"
      >
        {name}
      </text>
    </svg>
  );
}

/** The dial while the year loads, in its own shape: the ring, the weeks, the months' places, the stops where they usually fall. */
export function YearDialSkeleton() {
  const usual = [0.5, 6.4, 10.5];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden className={`${DIAL_SIZE} animate-pulse`}>
      <circle cx={CX} cy={CY} r={R} strokeWidth={7} className="fill-none stroke-muted" />
      {Array.from({ length: 52 }, (_, w) => {
        const [x, y] = point((w * 12) / 52, R - 15);
        return <circle key={w} cx={n(x)} cy={n(y)} r={1} className="fill-muted" />;
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const [x, y] = point(i + 0.5, R - 36);
        return <rect key={i} x={n(x - 12)} y={n(y - 5)} width={24} height={10} rx={5} className="fill-muted" />;
      })}
      {usual.map((mid) => {
        const cos = Math.cos(angle(mid));
        const sin = Math.sin(angle(mid));
        const [lx, ly0] = point(mid, R + 32);
        const ly = ly0 + (sin > 0.5 ? 12 : sin < -0.5 ? -40 : -14);
        const left = (w: number) => (cos > 0.2 ? lx : cos < -0.2 ? lx - w : lx - w / 2);
        return (
          <g key={mid} className="fill-muted">
            <rect x={n(left(84))} y={n(ly - 15)} width={84} height={18} rx={6} />
            <rect x={n(left(92))} y={n(ly + 13)} width={92} height={22} rx={11} />
          </g>
        );
      })}
      <rect x={CX - 80} y={CY - 18} width={160} height={40} rx={12} className="fill-muted" />
    </svg>
  );
}
