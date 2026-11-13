"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@repo/ds";
import { PersonInitials } from "@repo/performance-ui";
import type { FlowTone } from "./step-flow";

/** One column under the next step's rule (D-105): a number, its label, who's in it, an action where one belongs. */
export interface NextColumn {
  key: string;
  /** A count, or a day for a step that's a date ("Mon 29 Mar"). */
  number: ReactNode;
  label: string;
  tone: FlowTone;
  /** The column the headline is about. */
  here?: boolean;
  when?: string;
  faces?: string[];
  /** Everyone in the column, when it holds more than the faces shown. */
  count?: number;
  action?: ReactNode;
}

const DOT: Record<FlowTone, string> = {
  ok: "bg-success",
  pr: "bg-primary",
  wa: "bg-warning",
  mu: "bg-muted-foreground/60",
};
const FACES = 9;
const FACES_HERE = 14;

/**
 * The next step written like the release moment (D-105): an eyebrow with its date, a large serif headline with the
 * count, one action at the right, and the phase's people in columns under a rule.
 */
export function NextCard({
  caret,
  eyebrow,
  when,
  headline,
  sub,
  action,
  columns,
  children,
}: {
  caret: ReactNode;
  eyebrow: string;
  when?: string;
  headline: ReactNode;
  sub?: ReactNode;
  action?: ReactNode;
  columns?: NextColumn[];
  children?: ReactNode;
}) {
  return (
    <section
      aria-live="polite"
      className="relative grid gap-6 rounded-surface bg-card px-[34px] pt-[30px] pb-[26px] animate-in fade-in-0 slide-in-from-bottom-1 duration-300"
    >
      {caret}
      <div className="flex items-start gap-7">
        <div className="grid flex-1 gap-3">
          <span className="flex flex-wrap items-center gap-2.5">
            <span className="type-eyebrow text-primary-ink">{eyebrow}</span>
            {when ? (
              <span className="text-[13px] font-medium text-muted-foreground">
                {when}
              </span>
            ) : null}
          </span>
          <h2 className="font-editorial text-[2.875rem] leading-[1.06] font-medium tracking-[-0.02em] text-balance text-foreground">
            {headline}
          </h2>
          {sub ? (
            <span className="text-[15px] text-muted-foreground">{sub}</span>
          ) : null}
        </div>
        {action ? (
          <div className="flex shrink-0 items-center gap-2.5 pt-[22px]">
            {action}
          </div>
        ) : null}
      </div>
      {columns?.length ? (
        <div className="grid auto-cols-[minmax(0,1fr)] grid-flow-col border-t border-border">
          {columns.map((column, index) => (
            <Column key={column.key} column={column} first={index === 0} />
          ))}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** The count in a headline, in the primary ink ("<em>23 people</em> haven't put a plan forward"). */
export const em = (chunks: ReactNode) => (
  <em className="not-italic text-primary-ink">{chunks}</em>
);

function Column({ column, first }: { column: NextColumn; first: boolean }) {
  const t = useTranslations("year.PhaseSteps");
  const faces = column.faces ?? [];
  const shown = faces.slice(0, column.here ? FACES_HERE : FACES);
  const more = (column.count ?? faces.length) - shown.length;
  return (
    <div
      className={cn(
        "grid content-start gap-2 pt-[18px] pb-0.5",
        first ? "pe-[22px]" : "border-s border-border px-[22px]"
      )}
    >
      <span
        className={cn(
          "font-editorial text-[2.125rem] leading-none tabular-nums",
          column.here ? "text-primary-ink" : "text-foreground"
        )}
      >
        {column.number}
      </span>
      <span className="flex items-center gap-2 text-[13.5px] font-semibold text-foreground">
        <i
          aria-hidden
          className={cn("size-2 shrink-0 rounded-full", DOT[column.tone])}
        />
        {column.label}
      </span>
      {column.when ? (
        <span className="text-[12.5px] text-muted-foreground">
          {column.when}
        </span>
      ) : null}
      {shown.length ? (
        <div className="flex flex-wrap items-center gap-1 pt-1">
          {shown.map((name, i) => (
            <span key={`${name}-${i}`} title={name}>
              <PersonInitials name={name} size="xs" />
            </span>
          ))}
          {more > 0 ? (
            <span className="ms-1 text-[12.5px] text-muted-foreground">
              {t("andMore", { count: more })}
            </span>
          ) : null}
        </div>
      ) : null}
      {column.action ? (
        <div className="mt-1 justify-self-start">{column.action}</div>
      ) : null}
    </div>
  );
}
