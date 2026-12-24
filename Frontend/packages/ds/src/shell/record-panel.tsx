"use client";

import type { ComponentProps, ReactNode } from "react";
import { X } from "../icons";
import { cn } from "../lib/utils";
import { Button } from "../components/ui/button";

/*
 * One way to show an entity (D-122): the Make a change panel's frame, for a person, an open role, a unit, a place.
 * The host decides where it sits (a sheet, or floating over the org chart's stage at `RECORD_PANEL_WIDTH`); these
 * parts decide what it looks like: a header row (mark, eyebrow, name, one line, close), titled groups of facts under
 * a hairline, and the actions in a footer.
 */

export const RECORD_PANEL_WIDTH = 480;

/** The frame floating over a stage (the org chart), a step in from its edge; on a phone, along the bottom. */
export const recordPanelFloating =
  "absolute inset-y-3 end-3 z-20 flex h-auto max-w-[calc(100%-1.5rem)] cursor-default flex-col overflow-hidden rounded-surface border bg-popover shadow-overlay max-sm:inset-x-2 max-sm:top-auto max-sm:bottom-2 max-sm:h-[64%] max-sm:w-auto! max-sm:max-w-none";

/** The panel's own element; spread a host's frame (`recordPanelFloating`) through `className`. */
export function RecordPanel({ className, children, ...rest }: ComponentProps<"aside">) {
  return (
    <aside className={cn("flex h-full min-h-0 flex-col", className)} {...rest}>
      {children}
    </aside>
  );
}

/** The header row: the entity's mark (a face, or an icon well), what it is, its name, one line of context, close. */
export function RecordPanelHeader({
  mark,
  eyebrow,
  title,
  meta,
  onClose,
  closeLabel,
}: {
  mark: ReactNode;
  eyebrow?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
}) {
  return (
    <header className="flex items-center gap-3.5 border-b border-border px-[22px] pt-5 pb-4">
      <span className="shrink-0">{mark}</span>
      <div className="min-w-0 flex-1">
        {eyebrow ? <p className="type-meta text-muted-foreground">{eyebrow}</p> : null}
        {/* The drawer's title in the editorial face, as drawn for the change drawer (B-640). */}
        <h2 className="truncate font-editorial text-xl leading-snug text-foreground max-sm:whitespace-normal">{title}</h2>
        {meta ? <div className="truncate type-meta text-muted-foreground">{meta}</div> : null}
      </div>
      {onClose ? (
        <Button type="button" variant="ghost" size="icon-sm" aria-label={closeLabel} onClick={onClose}>
          <X className="size-4" />
        </Button>
      ) : null}
    </header>
  );
}

/** An icon well as an entity's mark where there's no face (a role, a unit, a place). */
export function RecordPanelMark({ children }: { children: ReactNode }) {
  return <span className="grid size-11 place-items-center rounded-control bg-primary-tint text-primary-ink [&_svg]:size-5">{children}</span>;
}

export function RecordPanelBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-[22px] py-5", className)}>{children}</div>;
}

/** A titled group inside the body. */
export function RecordPanelGroup({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("grid gap-2.5", className)}>
      {title ? <h3 className="type-label font-semibold">{title}</h3> : null}
      {children}
    </section>
  );
}

/** Facts as label and value rows. */
export function RecordPanelFacts({ children }: { children: ReactNode }) {
  return <dl className="grid">{children}</dl>;
}

export function RecordPanelFact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[112px_1fr] gap-3 border-b border-border py-2.5 text-sm last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function RecordPanelFooter({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("flex flex-wrap items-center gap-2 border-t border-border bg-popover px-[22px] py-3.5", className)}>{children}</div>;
}
