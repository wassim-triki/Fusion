"use client";

import type { CSSProperties, ReactNode } from "react";
import { Button } from "@repo/ds/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@repo/ds/components/ui/sheet";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { cn } from "@repo/ds/lib/utils";
import type { ObjectiveRecord, RecordSectionId } from "./objective-record-model";
import { resolveSections } from "./objective-record-model";
import { useTranslations } from "next-intl";

// The objective's accent, inherited by every accent inside: amber for direction and aligned objectives,
// blue for a standalone plan objective — the colour its card carries everywhere else.
const ACCENT: Record<ObjectiveRecord["accent"], { className: string; style: CSSProperties }> = {
  primary: {
    className: "[--type-tint:var(--primary-tint)] [--type-ring:var(--primary-ring)] [--type-ink:var(--primary-ink)]",
    style: { "--type-accent": "var(--primary)" } as CSSProperties,
  },
  info: {
    className:
      "[--type-tint:color-mix(in_oklab,var(--info)_10%,transparent)] [--type-ring:color-mix(in_oklab,var(--info)_20%,transparent)] [--type-ink:var(--info)]",
    style: { "--type-accent": "var(--info)" } as CSSProperties,
  },
};

export type RecordSheetState =
  | { status: "loading" }
  | { status: "denied" }
  | { status: "error"; onRetry: () => void }
  | { status: "ready"; record: ObjectiveRecord };

/**
 * The record's shell and nothing more: a right-hand sheet with a header, the body the model resolves,
 * and an action area. It knows no section's logic — `renderSection` draws each section, `header` and
 * `actions` are supplied — so the same record composes identically wherever it is opened, and sections
 * stay reusable on their own.
 */
export function ObjectiveRecordSheet({
  open,
  onOpenChange,
  state,
  header,
  renderSection,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: RecordSheetState;
  header: (record: ObjectiveRecord) => ReactNode;
  renderSection: (id: RecordSectionId, record: ObjectiveRecord) => ReactNode;
  actions: (record: ObjectiveRecord) => ReactNode;
}) {
  const t = useTranslations("objective.ObjectiveRecordSheet");
  const accent = ACCENT[state.status === "ready" ? state.record.accent : "primary"];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className={cn(
          "flex w-full flex-col gap-0 overflow-hidden bg-inlay p-0 dark:bg-popover data-[side=right]:sm:max-w-[620px]",
          accent.className
        )}
        style={accent.style}
      >
        {state.status === "ready" ? (
          <>
            <div className="p-5 pe-14 pb-1">{header(state.record)}</div>
            <SheetDescription className="sr-only">{t("objectiveRecordFor", { title: state.record.title })}</SheetDescription>
            {(
              <>
                <div className="min-h-0 flex flex-1 flex-col gap-5 overflow-y-auto p-5">
                  {resolveSections(state.record).map((row) =>
                    typeof row === "string" ? (
                      <div key={row} className="empty:hidden">{renderSection(row, state.record)}</div>
                    ) : (
                      <div key={row.join("+")} className="grid grid-cols-2 gap-4">
                        {row.map((id) => (
                          <div key={id} className="flex">
                            <div className="w-full [&>section]:h-full">{renderSection(id, state.record)}</div>
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </div>
                {actions(state.record)}
              </>
            )}
          </>
        ) : state.status === "loading" ? (
          <RecordLoading />
        ) : (
          <RecordUnavailable
            title={state.status === "denied" ? t("thisObjectiveIsntAvailableTo") : t("thisObjectiveCouldNotBe")}
            onRetry={state.status === "error" ? state.onRetry : undefined}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function RecordLoading() {
  const t = useTranslations("objective.RecordLoading");
  return (
    <>
      <div className="border-b border-border p-5 pe-12">
        <SheetTitle className="sr-only">{t("objective")}</SheetTitle>
        <SheetDescription className="sr-only">{t("loadingTheObjective")}</SheetDescription>
        {/* The drawer's shape while it loads: path chip, title, owner; then Measurement, Timeline beside the weight ring, the year. */}
        <div className="grid gap-3">
          <Skeleton className="h-7 w-64 rounded-control" />
          <Skeleton className="h-7 w-4/5" />
          <div className="flex items-center gap-2"><Skeleton className="size-6 rounded-full" /><Skeleton className="h-3.5 w-28" /></div>
        </div>
      </div>
      <div className="grid gap-3 p-5">
        <div className="grid gap-4 rounded-surface bg-popover p-4 dark:bg-card">
          <div className="flex items-center gap-3"><Skeleton className="size-11 rounded-control" /><div className="grid gap-1.5"><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-20" /></div></div>
          <div className="grid grid-cols-2 gap-3"><Skeleton className="h-16 rounded-surface" /><Skeleton className="h-16 rounded-surface" /></div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_11rem] gap-3 max-sm:grid-cols-1">
          <div className="grid gap-4 rounded-surface bg-popover p-4 dark:bg-card">
            <div className="flex items-center gap-3"><Skeleton className="size-11 rounded-control" /><div className="grid gap-1.5"><Skeleton className="h-4 w-24" /><Skeleton className="h-3 w-16" /></div></div>
            <Skeleton className="h-2 w-full rounded-full" />
          </div>
          <div className="grid place-items-center rounded-surface bg-popover p-4 dark:bg-card"><Skeleton className="size-24 rounded-full" /></div>
        </div>
        <Skeleton className="h-56 w-full rounded-surface" />
      </div>
    </>
  );
}

function RecordUnavailable({ title, onRetry }: { title: string; onRetry?: () => void }) {
  const t = useTranslations("objective.RecordUnavailable");
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <SheetTitle className="type-panel-title">{title}</SheetTitle>
      <SheetDescription className="sr-only">{title}</SheetDescription>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("tryAgain")}
        </Button>
      ) : null}
    </div>
  );
}
