import type { ReactNode } from "react";
import { cn } from "@repo/ds/lib/utils";

/**
 * The Plan's document + sidebar layout. Objects are framed, columns are not: the main column is a
 * section heading over a list of objective cards on the canvas, and the sidebar is an unframed, sticky
 * properties column split by hairlines. Neither column has a bottom edge, so their heights never need
 * to match — the list ends where its content ends.
 */
export function PlanDocument({ main, sidebar }: { main: ReactNode; sidebar?: ReactNode }) {
  if (!sidebar) return <div className="min-w-0">{main}</div>;
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-10">
      <div className="min-w-0">{main}</div>
      <aside className="border-t border-border pt-6 lg:sticky lg:top-bar-6 lg:border-t-0 lg:pt-0">{sidebar}</aside>
    </div>
  );
}

/** A main-column section on the plan: a section title on the canvas with a quiet count, an optional summary and action, then its objects. */
export function PlanSection({
  label,
  count,
  summary,
  action,
  children,
}: {
  label: ReactNode;
  count?: number;
  summary?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 className="flex items-baseline gap-2 type-section-title text-foreground">
          {label}
          {count !== undefined ? <span className="type-meta tabular-nums text-muted-foreground">{count}</span> : null}
        </h2>
        {summary || action ? (
          <div className="flex items-center gap-4">
            {summary}
            {action}
          </div>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** One group of sidebar properties. Groups are separated by hairlines, never boxed. */
export function SidebarSection({
  label,
  children,
  className,
}: {
  label?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-t border-border py-6 first:border-t-0 first:pt-0 last:pb-0", className)}>
      {label ? <h2 className="type-meta text-muted-foreground">{label}</h2> : null}
      {children}
    </section>
  );
}
