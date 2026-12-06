"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Skeleton,
  cn,
} from "@repo/ds";
import { StatusBadge } from "@repo/ds/shell";
import type { ManagerOptionDto, OrganizationHierarchyNodeDto } from "@repo/api";
import { Building2, Check, ChevronDown, Search } from "@repo/ds/icons";
import { OrganizationTree } from "@/features/organization/components/organization-tree";
import { EmployeeIdentity, Monogram, OrgPath } from "./workforce-ui";

/**
 * Shared Workforce picker grammar reused by establishment and temporal maintenance:
 * the canonical Organization hierarchy picker and the human Manager picker. Keeping
 * one implementation here prevents a second Organization dropdown or manager-search
 * pattern from drifting into the product.
 */

export type OrgChoice = { id: string; name: string; path: string; depth: number };

export function flattenOrg(nodes: OrganizationHierarchyNodeDto[], depth = 0): OrgChoice[] {
  return nodes.flatMap((node) => [
    { id: node.unit.id, name: node.unit.name, path: node.unit.path, depth },
    ...flattenOrg(node.children, depth + 1),
  ]);
}

/** Every picker's box (B-642): 40px, an icon or face, one line, a chevron; its list as wide as the box, never narrower than 18rem. */
const PICKER_BOX = "h-10 w-full justify-between gap-2 px-3 font-normal";
const PICKER_LIST = "w-(--radix-popover-trigger-width) min-w-[18rem] max-w-[calc(100vw-2rem)]";

export function OrganizationPicker({
  roots,
  value,
  onChange,
  invalid,
}: {
  roots: OrganizationHierarchyNodeDto[];
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
}) {
  const t = useTranslations("people.pickers");
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => flattenOrg(roots).find((choice) => choice.id === value), [roots, value]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-invalid={invalid} className={cn(PICKER_BOX, selected && "border-foreground/25")}>
          <span className="flex min-w-0 items-center gap-2.5">
            <Building2 className="size-4 shrink-0 text-muted-foreground" />
            {selected ? (
              <OrgPath name={selected.name} path={selected.path} className="text-start" showAncestry={false} />
            ) : (
              <span className="text-muted-foreground">{t("selectOrganization")}</span>
            )}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className={cn(PICKER_LIST, "p-0")}>
        <OrganizationTree
          roots={roots}
          selectedId={value || null}
          onSelect={(id) => {
            if (id) {
              onChange(id);
              setOpen(false);
            }
          }}
          emptyLabel={t("noValidUnit")}
        />
      </PopoverContent>
    </Popover>
  );
}

export function ManagerPicker({
  options,
  value,
  onChange,
  loading,
  invalid,
  onQueryChange,
}: {
  options: ManagerOptionDto[];
  value: string;
  onChange: (value: string) => void;
  loading: boolean;
  invalid: boolean;
  /** Searches on the server instead of filtering the loaded options (which stop at the first 30). */
  onQueryChange?: (query: string) => void;
}) {
  const t = useTranslations("people.pickers");
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (!onQueryChange) return;
    const timer = setTimeout(() => onQueryChange(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query, onQueryChange]);
  const selected = options.find((option) => option.employeeId === value);
  const visible = onQueryChange ? options : options.filter((option) =>
    !query.trim() || `${option.displayName} ${option.employeeNumber} ${option.organizationPath}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-invalid={invalid} className={cn(PICKER_BOX, selected && "border-foreground/25")}>
          {selected ? (
            <span className="flex min-w-0 items-center gap-2.5 text-start">
              <Monogram name={selected.displayName} size="xs" />
              <span className="min-w-0 truncate text-sm font-medium text-foreground">{selected.displayName}</span>
            </span>
          ) : (
            <span className="flex items-center gap-2 text-muted-foreground"><Search className="size-4" aria-hidden />{t("searchManager")}</span>
          )}
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className={cn(PICKER_LIST, "p-0")}>
        <div className="relative border-b p-3">
          <Search className="pointer-events-none absolute inset-s-6 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("managerSearch")} aria-label={t("searchManagers")} className="ps-9" />
        </div>
        <div className="max-h-72 overflow-y-auto p-1">
          {loading ? (
            <div className="space-y-2 p-3"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
          ) : visible.map((option) => (
            <button
              type="button"
              key={option.employeeId}
              onClick={() => onChange(option.employeeId)}
              // eslint-disable-next-line no-restricted-syntax -- a row in a searchable people list marks the one picked; a list, not a few options
              aria-pressed={value === option.employeeId}
              className="flex w-full items-center justify-between gap-3 rounded-control px-2.5 py-2 text-start hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-muted"
            >
              <EmployeeIdentity
                name={option.displayName}
                employeeNumber={option.employeeNumber}
                secondary={`${option.jobTitle} · ${option.organizationName}`}
              />
              <span className="flex shrink-0 items-center gap-2">
                {option.availability === "Scheduled" ? <StatusBadge tone="info">{t("startsLater")}</StatusBadge> : null}
                {value === option.employeeId ? <Check className="size-4" /> : null}
              </span>
            </button>
          ))}
          {!loading && visible.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              {options.length === 0 && !query.trim() ? t("noManagerOnDate") : t("noManagerMatch")}
            </p>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}
