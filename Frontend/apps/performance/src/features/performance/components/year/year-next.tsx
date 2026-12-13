"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@repo/ds";
import { PersonInitials } from "@repo/performance-ui";
import type { FlowTone } from "./step-flow";

/** A face in a column: the name, and Core HR's key when the face opens the person. */
export interface NextFace {
  name: string;
  employeeKey?: string | null;
  /** For their photo (B-483). */
  employeeId?: string | null;
}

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
  /** The `when` line in the warning tone, for what is late. */
  late?: boolean;
  /** A bar under the label: how much of the whole is done. */
  progress?: { done: number; total: number };
  faces?: NextFace[];
  /** Everyone in the column, when it holds more than the faces shown. */
  count?: number;
  action?: ReactNode;
  /** The count opens the people in the column (B-465). */
  onOpen?: () => void;
}

const DOT: Record<FlowTone, string> = {
  ok: "bg-success",
  pr: "bg-primary",
  wa: "bg-warning",
  no: "bg-destructive",
  mu: "bg-muted-foreground/60",
};
const FACES = 9;
const FACES_HERE = 14;

/** A person's page in Core HR, on its Performance tab. */
export const personHref = (employeeKey: string) => `/core/people/${encodeURIComponent(employeeKey)}?tab=performance`;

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
            {when ? <span className="type-control-label text-muted-foreground">{when}</span> : null}
          </span>
          <h2 className="type-moment text-balance text-foreground">{headline}</h2>
          {sub ? <span className="type-body text-muted-foreground">{sub}</span> : null}
        </div>
        {action ? <div className="flex shrink-0 items-center gap-2.5 pt-[22px]">{action}</div> : null}
      </div>
      {children}
      {columns?.length ? <NextColumns columns={columns} /> : null}
    </section>
  );
}

/** The columns under a rule, on their own where the card's headline is about something else. */
export function NextColumns({ columns }: { columns: NextColumn[] }) {
  return (
    <div className="grid auto-cols-[minmax(0,1fr)] grid-flow-col border-t border-border">
      {columns.map((column, index) => (
        <Column key={column.key} column={column} first={index === 0} />
      ))}
    </div>
  );
}

/** The count in a headline, in the primary ink ("<em>23 people</em> haven't put a plan forward"). */
export const em = (chunks: ReactNode) => <em className="not-italic text-primary-ink">{chunks}</em>;

function Column({ column, first }: { column: NextColumn; first: boolean }) {
  const t = useTranslations("year.PhaseSteps");
  const faces = column.faces ?? [];
  const shown = faces.slice(0, column.here ? FACES_HERE : FACES);
  const more = (column.count ?? faces.length) - shown.length;
  const opens = column.onOpen && (column.count ?? 0) > 0 ? column.onOpen : undefined;
  const figure = cn("type-moment-figure", column.here ? "text-primary-ink" : "text-foreground");
  return (
    <div className={cn("grid content-start gap-2 pt-[18px] pb-0.5", first ? "pe-[22px]" : "border-s border-border px-[22px]")}>
      {opens ? (
        <button
          type="button"
          onClick={opens}
          aria-label={t("openPeople", { count: column.count ?? 0, label: column.label })}
          className={cn(figure, "justify-self-start rounded-detail text-start underline-offset-[6px] outline-none hover:underline hover:decoration-foreground/30 focus-visible:ring-2 focus-visible:ring-ring")}
        >
          {column.number}
        </button>
      ) : (
        <span className={figure}>{column.number}</span>
      )}
      <span className="flex items-center gap-2 type-control-strong text-foreground">
        <i aria-hidden className={cn("size-2 shrink-0 rounded-full", DOT[column.tone])} />
        {column.label}
      </span>
      {column.progress ? (
        <div className="h-1.5 overflow-hidden rounded-full bg-inlay">
          <i className="block h-full rounded-full bg-primary" style={{ width: `${column.progress.total ? Math.min(100, (column.progress.done / column.progress.total) * 100) : 0}%` }} />
        </div>
      ) : null}
      {column.when ? <span className={cn("type-meta", column.late ? "text-warning" : "text-muted-foreground")}>{column.when}</span> : null}
      {shown.length ? (
        <div className="flex flex-wrap items-center gap-1 pt-1">
          {shown.map((face, i) =>
            face.employeeKey ? (
              <a
                key={`${face.name}-${i}`}
                href={personHref(face.employeeKey)}
                title={face.name}
                aria-label={face.name}
                className="rounded-full outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PersonInitials name={face.name} id={face.employeeId} size="xs" />
              </a>
            ) : (
              <span key={`${face.name}-${i}`} title={face.name}>
                <PersonInitials name={face.name} id={face.employeeId} size="xs" />
              </span>
            )
          )}
          {more > 0 ? (
            opens ? (
              <button type="button" onClick={opens} className="ms-1 rounded-detail type-meta text-muted-foreground outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                {t("andMore", { count: more })}
              </button>
            ) : (
              <span className="ms-1 type-meta text-muted-foreground">{t("andMore", { count: more })}</span>
            )
          ) : null}
        </div>
      ) : null}
      {column.action ? <div className="mt-1 justify-self-start">{column.action}</div> : null}
    </div>
  );
}
