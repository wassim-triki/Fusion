"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PersonAvatar, type PersonAvatarSize } from "@repo/ds";
import { cn } from "@repo/ds/lib/utils";
import type { CompanyImportField } from "@repo/api";
import { FileSpreadsheet, FileText, Sparkles } from "@repo/ds/icons";

export function FileIcon({ format, className }: { format: string; className?: string }) {
  const Icon = format === "csv" ? FileText : FileSpreadsheet;
  return <Icon className={cn("size-4", className)} aria-hidden />;
}

/** The sparkle: what Fusion suggests (D-126). On its own it's decoration; the words beside it say what. */
export function Spark({ className }: { className?: string }) {
  return <Sparkles className={cn("size-3.5 shrink-0 text-primary-ink", className)} aria-hidden />;
}

/** A few faces, overlapping. */
export function Faces({ names, size = "xs", className }: { names: string[]; size?: PersonAvatarSize; className?: string }) {
  return (
    <span className={cn("flex", className)} aria-hidden>
      {names.map((name, i) => (
        <PersonAvatar key={`${name}-${i}`} name={name} size={size} className={cn("ring-2 ring-card", i > 0 && "-ms-1.5")} />
      ))}
    </span>
  );
}

/** A column meaning in words: "Job level", "Manager". */
export function useFieldLabel() {
  const t = useTranslations("companyImport.fields");
  return (field: CompanyImportField | string) => t(`${field}.label` as never);
}

/** The header of an import step: the title (with a line under it), actions at the end. */
export function ImportHeader({ title, under, actions }: { title: ReactNode; under?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-5">
      <div className="grid min-w-0 gap-1.5">
        <h1 className="type-display text-foreground">{title}</h1>
        {under}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
