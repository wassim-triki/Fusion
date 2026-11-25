"use client";

import { useId, type ReactNode } from "react";
import type { CompanySummary } from "@/features/companies/api";
import {
  broughtInAt,
  colourOf,
  LANE_W,
  ribbonPath,
  ribbonPoints,
  ROW_H,
  totalsRibbon,
  type Lane,
} from "@/features/companies/model";

/** The hatch a paused stretch is filled with; drawn once per timeline card. */
export function HatchPattern() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <pattern
          id="platform-hatch"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="6"
            stroke="var(--color-muted-foreground)"
            strokeWidth="1.5"
            strokeOpacity=".6"
          />
        </pattern>
      </defs>
    </svg>
  );
}

function Clipped({ children }: { children: ReactNode }) {
  const id = useId();
  return (
    <svg
      width={LANE_W}
      height={ROW_H}
      viewBox={`0 0 ${LANE_W} ${ROW_H}`}
      className="block overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={id}>
          <rect x="-8" y="-4" width={LANE_W + 8} height={ROW_H + 8} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>{children}</g>
    </svg>
  );
}

/**
 * One company's life on the lane: a ring when it was opened, a dot when it was activated, a diamond when its people
 * came in, then a ribbon as wide as the share who signed in each week. Waiting is dashed, a pause hatched, losing every
 * administrator a red dot.
 */
export function CompanyLane({
  company,
  lane,
}: {
  company: CompanySummary;
  lane: Lane;
}) {
  const cy = ROW_H / 2;
  const c = colourOf(company);
  const now = lane.end;
  const opened = lane.x(company.openedAt);
  const activated = company.activatedAt ? lane.x(company.activatedAt) : null;
  const arrived = broughtInAt(company);
  const points = ribbonPoints(company, lane);
  const ribbon = points ? ribbonPath(points, cy) : null;

  return (
    <Clipped>
      {activated === null ? (
        <line
          x1={opened}
          y1={cy}
          x2={lane.x(now)}
          y2={cy}
          stroke={c}
          strokeWidth="2"
          strokeDasharray="3 4"
          strokeLinecap="round"
        />
      ) : !arrived ? (
        <>
          <line
            x1={opened}
            y1={cy}
            x2={activated}
            y2={cy}
            stroke={c}
            strokeWidth="2"
            strokeDasharray="3 4"
          />
          <line
            x1={activated}
            y1={cy}
            x2={lane.x(now)}
            y2={cy}
            stroke={c}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          {lane.x(arrived) > opened ? (
            <line
              x1={opened}
              y1={cy}
              x2={lane.x(arrived)}
              y2={cy}
              stroke={c}
              strokeWidth="2"
            />
          ) : null}
          {ribbon ? <path d={ribbon} fill={c} fillOpacity=".9" /> : null}
          <path
            d={`M${lane.x(arrived)},${cy - 7} l5.5,7 l-5.5,7 l-5.5,-7 Z`}
            fill="var(--color-card)"
            stroke={c}
            strokeWidth="1.8"
          />
          {company.pausedAt ? (
            <rect
              x={lane.x(company.pausedAt)}
              y={cy - 9}
              width={Math.max(0, lane.x(now) - lane.x(company.pausedAt))}
              height="18"
              rx="4"
              fill="url(#platform-hatch)"
            />
          ) : null}
          {company.noAdministratorSince ? (
            <circle
              cx={lane.x(company.noAdministratorSince)}
              cy={cy}
              r="5"
              fill="var(--color-destructive)"
              stroke="var(--color-card)"
              strokeWidth="2"
            />
          ) : null}
        </>
      )}
      <circle
        cx={opened}
        cy={cy}
        r="4.5"
        fill="var(--color-card)"
        stroke={c}
        strokeWidth="1.8"
      />
      {activated !== null && activated !== opened ? (
        <circle cx={activated} cy={cy} r="4.5" fill={c} />
      ) : null}
    </Clipped>
  );
}

/** Every company added up: one quiet ribbon for all of Fusion. */
export function AllLane({
  companies,
  lane,
}: {
  companies: CompanySummary[];
  lane: Lane;
}) {
  const path = ribbonPath(totalsRibbon(companies, lane), ROW_H / 2);
  return (
    <Clipped>
      {path ? (
        <path d={path} fill="var(--color-foreground)" fillOpacity=".22" />
      ) : null}
    </Clipped>
  );
}

/** Week ticks and month (or week) labels over the lanes. */
export function Axis({
  weeks,
  lane,
  labels,
}: {
  weeks: string[];
  lane: Lane;
  labels: { at: number; text: string }[];
}) {
  return (
    <svg
      width={LANE_W}
      height="28"
      className="block overflow-visible"
      aria-hidden="true"
    >
      {weeks.map((week) => {
        const x = lane.x(new Date(`${week}T00:00:00`).getTime());
        return x < 0 ? null : (
          <line
            key={week}
            x1={x}
            y1="22"
            x2={x}
            y2="27"
            stroke="var(--color-muted-foreground)"
            strokeOpacity=".5"
          />
        );
      })}
      {labels.map((label) => (
        <text
          key={label.at}
          x={lane.x(label.at)}
          y="14"
          fill="var(--color-muted-foreground)"
          fontSize="12"
        >
          {label.text}
        </text>
      ))}
    </svg>
  );
}
