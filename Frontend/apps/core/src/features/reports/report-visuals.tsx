"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@repo/ds";

const PRIMARY = "var(--primary)";
const LEFT = "var(--destructive)";
const tint = (color: string, percent: number) => `color-mix(in oklab, ${color} ${percent}%, transparent)`;

/** A box's width, kept as it resizes, so a chart draws at its real size. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    setWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/** One period of a chart a person can choose: click, Enter or Space. */
function periodHit(i: number, label: string, onSelect?: (i: number) => void, onHover?: (i: number | null) => void) {
  if (!onSelect) return {};
  return {
    role: "button",
    tabIndex: 0,
    "aria-label": label,
    className: "cursor-pointer outline-none",
    onClick: () => onSelect(i),
    onPointerEnter: () => onHover?.(i),
    onPointerLeave: () => onHover?.(null),
    onFocus: () => onHover?.(i),
    onBlur: () => onHover?.(null),
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect(i);
      }
    },
  };
}

/** How many, or what share, over time: a line with its figures, the chosen period in a band. */
export function TrendLine({ values, labels, selected, onSelect, format, label, height = 300 }: {
  values: (number | null)[];
  labels: string[];
  selected: number;
  onSelect?: (i: number) => void;
  format: (value: number) => string;
  label: string;
  height?: number;
}) {
  const { ref, width: w } = useWidth<HTMLDivElement>();
  const n = values.length;
  const known = values.filter((v): v is number => v != null);
  const max = Math.max(...known, 1) * 1.15;
  const base = height - 34;
  const x = (i: number) => (n === 1 ? w / 2 : 30 + (i * (w - 60)) / (n - 1));
  const y = (v: number) => base - (v / max) * (height - 64);
  const points = values.map((v, i) => (v == null ? null : `${x(i)},${y(v)}`)).filter(Boolean).join(" ");
  const slot = n === 1 ? 80 : Math.min(56, (w - 60) / (n - 1));
  const [hovered, setHovered] = useState<number | null>(null);
  return (
    <div ref={ref} className="min-w-0">
      {w > 0 && (
        <svg viewBox={`0 0 ${w} ${height}`} height={height} className="block w-full overflow-visible" role="img" aria-label={label}>
          {hovered != null && hovered !== selected && <rect x={x(hovered) - slot / 2} y={8} width={slot} height={base - 8} rx={14} className="fill-inlay/60" />}
          <rect x={x(selected) - slot / 2} y={8} width={slot} height={base - 8} rx={14} fill="var(--inlay)" />
          <line x1={0} x2={w} y1={base} y2={base} stroke="var(--border)" />
          {known.length > 1 && (
            <>
              <polygon points={`${x(values.findIndex((v) => v != null))},${base} ${points} ${x(n - 1 - [...values].reverse().findIndex((v) => v != null))},${base}`} fill={tint(PRIMARY, 12)} />
              <polyline points={points} fill="none" stroke={PRIMARY} strokeWidth={3} strokeLinejoin="round" />
            </>
          )}
          {values.map((v, i) => (
            <g key={i} {...periodHit(i, `${labels[i]}: ${v == null ? "–" : format(v)}`, onSelect, setHovered)}>
              <rect x={x(i) - slot / 2} y={0} width={slot} height={height} fill="transparent" />
              {v != null && (
                <>
                  <circle cx={x(i)} cy={y(v)} r={i === selected ? 6 : 4} fill={i === selected ? PRIMARY : "var(--card)"} stroke={PRIMARY} strokeWidth={2.5} />
                  <text x={x(i)} y={y(v) - 14} textAnchor="middle" className="fill-foreground text-[14px] font-semibold tabular-nums">{format(v)}</text>
                </>
              )}
              <text x={x(i)} y={height - 10} textAnchor="middle" className={cn("fill-foreground text-[13.5px]", i === selected ? "font-bold" : "font-medium")}>{labels[i]}</text>
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

/** Who joined (up) and who left (down), a pair of bars per period. */
export function FlowBars({ joined, left, labels, selected, onSelect, texts, label }: {
  joined: number[];
  left: number[];
  labels: string[];
  selected: number;
  onSelect?: (i: number) => void;
  texts: { joined: string; left: string; period: (i: number) => string };
  label: string;
}) {
  const { ref, width: w } = useWidth<HTMLDivElement>();
  const h = 320, n = labels.length, lead = 64;
  const slot = (w - lead) / Math.max(n, 1), bw = Math.max(8, Math.min(46, slot - 18));
  // One scale for both, fitted so the taller side keeps clear of its numbers and the period labels.
  const [hovered, setHovered] = useState<number | null>(null);
  const mid = 176, scale = Math.min((mid - 34) / Math.max(...joined, 1), (h - mid - 66) / Math.max(...left, 1));
  return (
    <div ref={ref} className="min-w-0">
      {w > 0 && (
        <svg viewBox={`0 0 ${w} ${h}`} height={h} className="block w-full overflow-visible" role="img" aria-label={label}>
          {hovered != null && hovered !== selected && <rect x={lead + hovered * slot + 4} y={0} width={Math.max(slot - 8, 0)} height={h - 2} rx={14} className="fill-inlay/60" />}
          <rect x={lead + selected * slot + 4} y={0} width={Math.max(slot - 8, 0)} height={h - 2} rx={14} fill="var(--inlay)" />
          <line x1={0} x2={w} y1={mid} y2={mid} stroke="var(--border)" />
          <text x={0} y={mid - 12} className="text-[13.5px] font-semibold" fill={PRIMARY}>{texts.joined}</text>
          <text x={0} y={mid + 24} className="text-[13.5px] font-semibold" fill={LEFT}>{texts.left}</text>
          {labels.map((periodLabel, i) => {
            const cx = lead + i * slot + slot / 2, jh = joined[i]! * scale, lh = left[i]! * scale, on = i === selected;
            return (
              <g key={i} {...periodHit(i, texts.period(i), onSelect, setHovered)}>
                <rect x={cx - slot / 2} y={0} width={slot} height={h} fill="transparent" />
                <rect x={cx - bw / 2} y={mid - 3 - Math.max(jh, 2)} width={bw} height={Math.max(jh, 2)} rx={7} fill={tint(PRIMARY, on ? 90 : 55)} />
                <text x={cx} y={mid - 10 - jh} textAnchor="middle" className="fill-foreground text-[14px] font-semibold tabular-nums">{joined[i]}</text>
                <rect x={cx - bw / 2} y={mid + 3} width={bw} height={Math.max(lh, 2)} rx={7} fill={tint(LEFT, on ? 90 : 50)} />
                <text x={cx} y={mid + 22 + lh} textAnchor="middle" className="fill-foreground text-[14px] font-semibold tabular-nums">{left[i]}</text>
                <text x={cx} y={h - 8} textAnchor="middle" className={cn("fill-foreground text-[13.5px]", on ? "font-bold" : "font-medium")}>{periodLabel}</text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** How long people have been here: one bar per band. */
export function BandBars({ bands, labels, label }: { bands: number[]; labels: string[]; label: string }) {
  const { ref, width: w } = useWidth<HTMLDivElement>();
  const h = 300, n = bands.length, slot = w / Math.max(n, 1), bw = Math.min(110, slot - 26), max = Math.max(...bands, 1);
  return (
    <div ref={ref} className="min-w-0">
      {w > 0 && (
        <svg viewBox={`0 0 ${w} ${h}`} height={h} className="block w-full overflow-visible" role="img" aria-label={label}>
          <line x1={0} x2={w} y1={h - 44} y2={h - 44} stroke="var(--border)" />
          {bands.map((count, i) => {
            const cx = i * slot + slot / 2, bh = (count / max) * (h - 100);
            return (
              <g key={i}>
                <rect x={cx - bw / 2} y={h - 46 - Math.max(bh, 2)} width={bw} height={Math.max(bh, 2)} rx={10} fill={tint(PRIMARY, count ? 70 : 30)} />
                <text x={cx} y={h - 56 - bh} textAnchor="middle" className="fill-foreground text-[15px] font-semibold tabular-nums">{count}</text>
                <text x={cx} y={h - 20} textAnchor="middle" className="fill-foreground text-[13.5px] font-medium">{labels[i]}</text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** A small line for a question card: first, middle and last period named. */
export function Spark({ values, labels, height = 110 }: { values: (number | null)[]; labels: string[]; height?: number }) {
  const { ref, width: w } = useWidth<HTMLDivElement>();
  const known = values.map((v) => v ?? 0), n = known.length;
  const max = Math.max(...known, 1) * 1.08, min = Math.min(...known) * 0.8;
  const x = (i: number) => (n === 1 ? w / 2 : 6 + (i * (w - 12)) / (n - 1));
  const y = (v: number) => height - 22 - ((v - min) / (max - min || 1)) * (height - 34);
  const points = known.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const named = [...new Set([0, Math.floor((n - 1) / 2), n - 1])];
  return (
    <div ref={ref} aria-hidden="true" className="min-w-0">
      {w > 0 && n > 0 && (
        <svg viewBox={`0 0 ${w} ${height}`} height={height} className="block w-full overflow-visible">
          <polygon points={`${x(0)},${height - 22} ${points} ${x(n - 1)},${height - 22}`} fill={tint(PRIMARY, 14)} />
          <polyline points={points} fill="none" stroke={PRIMARY} strokeWidth={2.5} strokeLinejoin="round" />
          {known.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i === n - 1 ? 4.5 : 2.5} fill={PRIMARY} />)}
          {named.map((i) => (
            <text key={i} x={x(i)} y={height - 4} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="fill-foreground text-[12.5px] font-semibold">{labels[i]}</text>
          ))}
        </svg>
      )}
    </div>
  );
}

/** Joined over left, small, the chosen period brighter. */
export function MiniFlows({ joined, left, labels, highlight, height = 100 }: { joined: number[]; left: number[]; labels: string[]; highlight: number; height?: number }) {
  const { ref, width: w } = useWidth<HTMLDivElement>();
  const n = labels.length, bw = (w - 12) / Math.max(n, 1) - 6, max = Math.max(...joined, ...left, 1), mid = height * 0.62 - 8, scale = (mid - 6) / max;
  const named = new Set([0, Math.floor((n - 1) / 2), n - 1]);
  return (
    <div ref={ref} aria-hidden="true" className="min-w-0">
      {w > 0 && n > 0 && (
        <svg viewBox={`0 0 ${w} ${height}`} height={height} className="block w-full overflow-visible">
          {labels.map((periodLabel, i) => {
            const x = 6 + i * (bw + 6);
            return (
              <g key={i}>
                <rect x={x} y={mid - joined[i]! * scale} width={bw} height={joined[i]! * scale} rx={4} fill={tint(PRIMARY, 55)} />
                <rect x={x} y={mid + 2} width={bw} height={Math.max(2, left[i]! * scale)} rx={4} fill={i === highlight ? LEFT : tint(LEFT, 45)} />
                {named.has(i) && <text x={x + bw / 2} y={height - 2} textAnchor="middle" className="fill-foreground text-[12.5px] font-semibold">{periodLabel}</text>}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

export function MiniBands({ bands, labels }: { bands: number[]; labels: string[] }) {
  const max = Math.max(...bands, 1);
  return (
    <div aria-hidden="true" className="flex h-[84px] items-end gap-2">
      {bands.map((count, i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <i className="block w-full rounded-control-sm" style={{ height: Math.max(3, (count / max) * 60), background: tint(PRIMARY, 60) }} />
          <span className="whitespace-nowrap type-meta-strong">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

export type BarRow = { key: string; label: string; value: number; display: string; hue: string; change?: number | null };

/** A group per row: its name, a bar against the largest, its figure (and its change). */
export function BarRows({ rows, more, less }: { rows: BarRow[]; more: (count: number) => string; less: string }) {
  const [all, setAll] = useState(false);
  const max = Math.max(...rows.map((row) => row.value), 1);
  const shown = all ? rows : rows.slice(0, 8);
  return (
    <div className="flex flex-col gap-0.5">
      {shown.map((row) => (
        <div key={row.key} className="grid grid-cols-[minmax(150px,1.2fr)_minmax(0,1fr)_84px] items-center gap-3.5 rounded-control px-2 py-2 hover:bg-inlay">
          <span className="type-label font-semibold">{row.label}</span>
          <span className="relative h-2.5 rounded-full bg-inlay">
            <i className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${(row.value / max) * 100}%`, background: row.hue }} />
          </span>
          <span className="text-end type-label font-semibold tabular-nums">
            {row.display}
            {row.change != null && (
              <span className={cn("ms-2 inline-block min-w-6 type-meta-strong", row.change > 0 ? "text-success" : row.change < 0 ? "text-destructive" : "")}>
                {row.change > 0 ? `+${row.change}` : row.change < 0 ? `−${-row.change}` : "0"}
              </span>
            )}
          </span>
        </div>
      ))}
      <MoreToggle count={rows.length} all={all} onToggle={() => setAll((on) => !on)} more={more} less={less} />
    </div>
  );
}

function MoreToggle({ count, all, onToggle, more, less }: { count: number; all: boolean; onToggle: () => void; more: (count: number) => string; less: string }) {
  if (count <= 8) return null;
  return (
    <button type="button" onClick={onToggle} className="mt-2 self-start rounded-control px-2 py-1 type-label font-semibold text-primary-ink hover:bg-inlay">
      {all ? less : more(count)}
    </button>
  );
}

const SQUARES = 30;

/** Who joined and left by group: a filled square per joiner, an outlined one per leaver (B-773's grammar). */
export function FlowSquares({ rows, texts }: { rows: { key: string; label: string; joined: number; left: number; hue: string }[]; texts: { joined: string; left: string; more: (count: number) => string; less: string } }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, 8);
  const cols = "grid-cols-[minmax(150px,1.3fr)_minmax(0,.6fr)_minmax(0,1.1fr)]";
  const squares = (count: number, hue: string, outlined: boolean): ReactNode => (
    <span className="flex flex-wrap items-center gap-[5px]">
      {Array.from({ length: Math.min(count, SQUARES) }, (_, i) => (
        <i key={i} className="block size-[18px] rounded-detail" style={outlined ? { boxShadow: `inset 0 0 0 2px ${hue}` } : { background: hue }} />
      ))}
      {count > SQUARES && <span className="type-meta-strong tabular-nums">+{count - SQUARES}</span>}
    </span>
  );
  return (
    <div className="flex flex-col gap-0.5">
      <div className={cn("grid gap-3.5 px-2 pb-1.5 type-meta-strong", cols)}>
        <span />
        <span>{texts.joined}</span>
        <span>{texts.left}</span>
      </div>
      {shown.map((row) => (
        <div key={row.key} className={cn("grid items-center gap-3.5 rounded-control px-2 py-2 hover:bg-inlay", cols)} aria-label={`${row.label}: ${row.joined} ${texts.joined}, ${row.left} ${texts.left}`}>
          <span className="type-label font-semibold">{row.label}</span>
          {squares(row.joined, row.hue, false)}
          {squares(row.left, row.hue, true)}
        </div>
      ))}
      <MoreToggle count={rows.length} all={all} onToggle={() => setAll((on) => !on)} more={texts.more} less={texts.less} />
    </div>
  );
}
