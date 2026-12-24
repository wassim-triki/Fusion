"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@repo/ds";
import { StateWord, type StateTone } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { personHref } from "./year-next";

export type FlowTone = "ok" | "pr" | "wa" | "no" | "mu";

export interface FlowPerson {
  employeeId: string;
  name: string;
  unitName?: string | null;
  /** Core HR's key: the person's row opens their page. */
  employeeKey?: string | null;
  /** Said under the name in place of the unit: the goal that's at risk or off track. */
  detail?: ReactNode;
}

/** One step people move through (D-55): its count, a share bar, the faces in it. */
export interface FlowColumn {
  key: string;
  label: string;
  tone: FlowTone;
  count: number;
  people: FlowPerson[];
  here?: boolean;
  /** Before anyone reached it (D-56): an outline of where people will go, this many places drawn. */
  ghost?: number;
  /** The label as a state word with its mark ("Flagged for a look", "At risk"). */
  stateHead?: StateTone;
}

const SHARE: Record<FlowTone, string> = { ok: "bg-success", pr: "bg-primary", wa: "bg-warning", no: "bg-destructive", mu: "bg-muted-foreground/55" };

/** A titled section of a flow's steps side by side, the way the Year page draws a phase. */
export function FlowSection({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-3.5 rounded-surface bg-card px-6 py-[22px] max-sm:px-5">
      <div className="flex items-center">
        <h2 className="type-section-title text-foreground">{title}</h2>
        {right ? <span className="ms-auto type-body text-muted-foreground">{right}</span> : null}
      </div>
      {children}
    </section>
  );
}

export function StepFlow({ columns, total, named = false, arrows = true }: {
  columns: FlowColumn[];
  total: number;
  named?: boolean;
  /** Steps people move through in order carry an arrow between them; states side by side don't. */
  arrows?: boolean;
}) {
  return (
    <div className="grid auto-cols-[minmax(0,1fr)] grid-flow-col max-sm:grid-flow-row max-sm:grid-cols-2 max-sm:gap-y-5">
      {columns.map((column, index) => (
        <StepColumn key={column.key} column={column} total={total} first={index === 0} named={named} arrow={arrows} />
      ))}
    </div>
  );
}

function StepColumn({ column, total, first, named, arrow }: { column: FlowColumn; total: number; first: boolean; named: boolean; arrow: boolean }) {
  const t = useTranslations("year.PhaseSteps");
  const ghost = column.ghost !== undefined;
  const share = ghost || !total ? 0 : (column.count / total) * 100;
  const more = column.count - column.people.length;
  const ink = column.here ? "text-primary-ink" : ghost ? "text-muted-foreground/70" : null;
  return (
    <div className={cn("relative grid content-start gap-3 px-[18px] pb-1 pt-0.5", !first && "shadow-[-1px_0_0_var(--border)]", "max-sm:pe-3 max-sm:odd:ps-0 max-sm:odd:shadow-none max-sm:odd:[&>svg]:hidden")}>
      {!first && arrow ? (
        <span aria-hidden className="absolute -start-[5px] top-3.5 size-2 rotate-45 border-e-[1.5px] border-t-[1.5px] border-muted-foreground bg-card opacity-80 rtl:-rotate-[135deg]" />
      ) : null}
      <div className="grid gap-0.5">
        {column.stateHead && !ghost ? (
          <StateWord tone={column.stateHead} className="type-control">{column.label}</StateWord>
        ) : (
          <span className={cn(column.here ? "type-control-strong" : "type-control", ink ?? "text-muted-foreground")}>{column.label}</span>
        )}
        <span className={cn("type-metric-md", ink ?? "text-foreground")}>{column.count}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-inlay">
        <i className={cn("block h-full rounded-full transition-[width] duration-500", SHARE[column.tone])} style={{ width: `${share}%` }} />
      </div>
      {ghost ? (
        <div className="flex flex-wrap items-center gap-1.5" aria-hidden>
          {Array.from({ length: column.ghost! }, (_, i) => (
            <span key={i} className="size-[30px] rounded-full border-[1.5px] border-dashed border-muted-foreground/55" />
          ))}
        </div>
      ) : named ? (
        column.people.length ? (
          <div className="grid">
            {column.people.map((person) => <NamedPerson key={person.employeeId} person={person} />)}
          </div>
        ) : null
      ) : column.people.length ? (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            {column.people.map((person) => <PersonInitials key={person.employeeId} name={person.name} size="md" />)}
          </div>
          {more > 0 ? <span className="type-meta text-muted-foreground">{t("andMore", { count: more })}</span> : null}
        </>
      ) : null}
    </div>
  );
}

/** A person by name in their step; the row opens their page when Core HR gave their key (B-465). */
function NamedPerson({ person }: { person: FlowPerson }) {
  const row = "-mx-2 flex items-center gap-2.5 rounded-inset px-2 py-[7px]";
  const body = (
    <>
      <PersonInitials name={person.name} id={person.employeeId} size="md" />
      <div className="grid min-w-0">
        <b className="truncate type-control-strong text-foreground">{person.name}</b>
        {person.detail ? <span className="truncate type-control text-muted-foreground">{person.detail}</span>
          : person.unitName ? <span className="truncate type-control text-muted-foreground">{person.unitName}</span> : null}
      </div>
    </>
  );
  return person.employeeKey ? (
    <a href={personHref(person.employeeKey)} className={cn(row, "outline-none hover:bg-foreground/[0.035] focus-visible:ring-2 focus-visible:ring-ring")}>{body}</a>
  ) : (
    <div className={row}>{body}</div>
  );
}
