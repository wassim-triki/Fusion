"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useTranslations } from "next-intl";
import type { OrgChartPersonDto, UnitStaffingDto } from "@repo/api";
import { cn } from "@repo/ds";
import { ChevronDown, ChevronRight, GripVertical } from "@repo/ds/icons";
import { Monogram } from "@/features/people/components/workforce-ui";
import type { OrganizationHierarchyModel } from "../model/hierarchy";

/** People listed under an open unit before "Show all". */
const PEOPLE_SHOWN = 12;
const GRID = "grid grid-cols-[26px_minmax(0,1fr)_minmax(0,240px)_minmax(0,200px)_96px] items-center gap-3.5";

type Row =
  | { kind: "unit"; id: string; depth: number }
  | { kind: "person"; id: string; depth: number; person: OrgChartPersonDto }
  | { kind: "more"; id: string; depth: number; unitId: string; hidden: number };

type Drag = { kind: "unit" | "person"; id: string; x: number; y: number; over: string | null; ok: boolean };

/**
 * Organization's List (D-130): the units as a tree, each open unit with its people, under the same header as the chart.
 * A unit dragged onto another moves under it (the move is reviewed first); a person dragged onto someone, or onto a
 * unit with a head, opens Make a change with that manager. The row follows the hand.
 */
export function OrganizationOutline({
  model, staffing, people, collapsed, selectedId, canMoveUnits, canMovePeople,
  onToggle, onSelect, onSelectPerson, onMoveUnit, onMovePerson,
}: {
  model: OrganizationHierarchyModel;
  staffing?: ReadonlyMap<string, UnitStaffingDto>;
  /** Everyone on the chart that day, when the viewer may read it. */
  people?: OrgChartPersonDto[];
  collapsed: ReadonlySet<string>;
  selectedId: string | null;
  canMoveUnits: boolean;
  canMovePeople: boolean;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
  onSelectPerson?: (key: string) => void;
  onMoveUnit: (id: string, parentId: string) => void;
  onMovePerson: (key: string, managerKey: string) => void;
}) {
  const t = useTranslations("organization.outline");
  const [showAll, setShowAll] = useState<ReadonlySet<string>>(() => new Set());

  const byUnit = useMemo(() => {
    const map = new Map<string, OrgChartPersonDto[]>();
    for (const person of people ?? []) {
      const unit = person.unit?.id;
      if (unit) map.set(unit, [...(map.get(unit) ?? []), person]);
    }
    for (const list of map.values()) list.sort((a, b) => b.totalCount - a.totalCount || a.displayName.localeCompare(b.displayName));
    return map;
  }, [people]);
  const byKey = useMemo(() => new Map((people ?? []).map((person) => [person.employeeKey, person])), [people]);

  const rows = useMemo(() => {
    const out: Row[] = [];
    const visit = (id: string, depth: number) => {
      out.push({ kind: "unit", id, depth });
      if (collapsed.has(id)) return;
      const here = byUnit.get(id) ?? [];
      const shown = showAll.has(id) ? here : here.slice(0, PEOPLE_SHOWN);
      for (const person of shown) out.push({ kind: "person", id: person.employeeKey, depth: depth + 1, person });
      if (shown.length < here.length) out.push({ kind: "more", id: `more-${id}`, depth: depth + 1, unitId: id, hidden: here.length - shown.length });
      for (const child of model.childrenByParent.get(id) ?? []) visit(child, depth + 1);
    };
    for (const root of model.roots) visit(root, 0);
    return out;
  }, [model, collapsed, byUnit, showAll]);

  /** Someone under `key`, at any depth (a manager can't move under their own team). */
  const inBranch = (target: string, key: string) => {
    const seen = new Set<string>();
    for (let up = byKey.get(target)?.managerKey ?? null; up && !seen.has(up); up = byKey.get(up)?.managerKey ?? null) {
      if (up === key) return true;
      seen.add(up);
    }
    return false;
  };
  const managerFor = (overKind: string, overId: string) => (overKind === "person" ? overId : staffing?.get(overId)?.head?.employeeKey ?? null);
  const accepts = (drag: Pick<Drag, "kind" | "id">, overKind: string, overId: string) => {
    if (drag.kind === "unit") {
      return overKind === "unit" && overId !== drag.id && !model.descendantsById.get(drag.id)?.has(overId) && model.parentById.get(drag.id) !== overId;
    }
    const manager = managerFor(overKind, overId);
    return Boolean(manager) && manager !== drag.id && !inBranch(manager!, drag.id) && byKey.get(drag.id)?.managerKey !== manager;
  };

  const [drag, setDrag] = useState<Drag | null>(null);
  const live = useRef<Drag | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  function startDrag(event: ReactPointerEvent, kind: "unit" | "person", id: string) {
    if (event.button !== 0) return;
    event.preventDefault();
    const start = { x: event.clientX, y: event.clientY };
    let moving = false;
    const move = (e: PointerEvent) => {
      if (!moving && Math.hypot(e.clientX - start.x, e.clientY - start.y) <= 5) return;
      moving = true;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-row-id]");
      const over = el?.dataset.rowId ?? null;
      const overKind = el?.dataset.rowKind ?? "";
      const next: Drag = { kind, id, x: e.clientX, y: e.clientY, over, ok: Boolean(over) && accepts({ kind, id }, overKind, over!) };
      live.current = next;
      if (ghost.current) ghost.current.style.transform = `translate(${e.clientX + 12}px, ${e.clientY - 18}px) rotate(-0.6deg)`;
      setDrag((current) => (current && current.over === next.over && current.ok === next.ok ? current : next));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const dropped = live.current;
      live.current = null;
      setDrag(null);
      if (!dropped?.ok || !dropped.over) return;
      if (dropped.kind === "unit") onMoveUnit(dropped.id, dropped.over);
      else {
        const overKind = model.byId.has(dropped.over) ? "unit" : "person";
        const manager = managerFor(overKind, dropped.over);
        if (manager) onMovePerson(dropped.id, manager);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const dropHint = (row: Row) => {
    if (!drag || drag.over !== row.id || !drag.ok) return null;
    const name = drag.kind === "unit" ? model.byId.get(drag.id)?.name ?? "" : byKey.get(drag.id)?.displayName.split(" ")[0] ?? "";
    if (drag.kind === "unit") return t("dropUnit", { name });
    const manager = byKey.get(managerFor(row.kind, row.id) ?? "")?.displayName ?? "";
    return t("dropPerson", { name, manager });
  };

  const draggedLabel = drag
    ? drag.kind === "unit"
      ? { name: model.byId.get(drag.id)?.name ?? "", meta: (model.childrenByParent.get(drag.id)?.length ?? 0) ? t("withUnits", { count: model.descendantsById.get(drag.id)?.size ?? 0 }) : "" }
      : { name: byKey.get(drag.id)?.displayName ?? "", meta: byKey.get(drag.id)?.jobTitle ?? "" }
    : null;

  return (
    <div className="h-full overflow-y-auto px-4 pt-2 pb-20">
      <section className={cn("rounded-surface bg-card px-4 pt-1.5 pb-2.5", drag && "select-none")} aria-label={t("label")}>
        <div className={cn(GRID, "h-[38px] type-meta text-muted-foreground")} role="presentation">
          <span />
          <span>{t("columns.name")}</span>
          <span>{t("columns.head")}</span>
          <span>{t("columns.people")}</span>
          <span>{t("columns.roles")}</span>
        </div>
        <ul>
          {rows.map((row) => {
            const hint = dropHint(row);
            const dragging = drag?.id === row.id;
            if (row.kind === "more") {
              return (
                <li key={row.id} className={cn(GRID, "h-10 border-t border-border")}>
                  <span />
                  <span style={{ paddingInlineStart: row.depth * 24 }}>
                    <button type="button" className="type-meta font-medium text-muted-foreground hover:text-foreground" onClick={() => setShowAll((current) => new Set(current).add(row.unitId))}>
                      {t("showAll", { count: row.hidden })}
                    </button>
                  </span>
                </li>
              );
            }
            if (row.kind === "person") {
              const person = row.person;
              return (
                <li
                  key={`p-${row.id}`}
                  data-row-id={row.id}
                  data-row-kind="person"
                  className={cn(GRID, "h-[46px] border-t border-border type-body", dragging && "opacity-30", hint && "rounded-control bg-primary-tint shadow-[inset_0_0_0_1.5px_var(--primary)]")}
                >
                  <span className="grid place-items-center text-muted-foreground">
                    {canMovePeople ? (
                      <button type="button" aria-label={t("dragPerson", { name: person.displayName })} className="cursor-grab touch-none active:cursor-grabbing" onPointerDown={(event) => startDrag(event, "person", row.id)}>
                        <GripVertical className="size-4" />
                      </button>
                    ) : null}
                  </span>
                  <span className="flex min-w-0 items-center gap-2" style={{ paddingInlineStart: row.depth * 24 }}>
                    <Monogram name={person.displayName} photoUrl={person.photoUrl} size="xs" />
                    {onSelectPerson ? (
                      <button type="button" className="truncate text-start font-semibold hover:underline" onClick={() => onSelectPerson(row.id)}>{person.displayName}</button>
                    ) : <span className="truncate font-semibold">{person.displayName}</span>}
                    {hint ? <span className="ms-2 shrink-0 rounded-full bg-primary px-2.5 py-0.5 type-meta font-semibold text-primary-foreground">{hint}</span> : null}
                  </span>
                  <span className="truncate type-meta text-muted-foreground">{person.jobTitle}</span>
                  <span />
                  <span />
                </li>
              );
            }
            const unit = model.byId.get(row.id)!;
            const counts = staffing?.get(row.id);
            const hasChildren = (model.childrenByParent.get(row.id)?.length ?? 0) > 0 || (byUnit.get(row.id)?.length ?? 0) > 0;
            const open = !collapsed.has(row.id);
            const faces = [row.id, ...(model.descendantsById.get(row.id) ?? [])].flatMap((id) => byUnit.get(id) ?? []).slice(0, 3);
            return (
              <li
                key={`u-${row.id}`}
                data-row-id={row.id}
                data-row-kind="unit"
                className={cn(
                  GRID, "h-[46px] border-t border-border type-body first:border-t-0",
                  selectedId === row.id && "rounded-control bg-inlay",
                  dragging && "opacity-30",
                  hint && "rounded-control bg-primary-tint shadow-[inset_0_0_0_1.5px_var(--primary)]",
                )}
              >
                <span className="grid place-items-center text-muted-foreground">
                  {canMoveUnits && row.depth > 0 ? (
                    <button type="button" aria-label={t("dragUnit", { name: unit.name })} className="cursor-grab touch-none active:cursor-grabbing" onPointerDown={(event) => startDrag(event, "unit", row.id)}>
                      <GripVertical className="size-4" />
                    </button>
                  ) : null}
                </span>
                <span className="flex min-w-0 items-center gap-1.5" style={{ paddingInlineStart: row.depth * 24 }}>
                  {hasChildren ? (
                    <button type="button" aria-label={t(open ? "collapse" : "expand", { name: unit.name })} aria-expanded={open} onClick={() => onToggle(row.id)} className="grid size-6 shrink-0 place-items-center rounded-inset text-muted-foreground hover:bg-inlay">
                      {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4 rtl:rotate-180" />}
                    </button>
                  ) : <span className="size-6 shrink-0" />}
                  <button type="button" onClick={() => onSelect(row.id)} className="truncate text-start font-editorial text-[15px] hover:underline">{unit.name}</button>
                  {hint ? <span className="ms-2 shrink-0 rounded-full bg-primary px-2.5 py-0.5 type-meta font-semibold text-primary-foreground">{hint}</span> : null}
                </span>
                <span className="flex min-w-0 items-center gap-2 type-meta">
                  {counts?.head ? (
                    <>
                      <Monogram name={counts.head.displayName} photoUrl={counts.head.photoUrl} size="xs" />
                      <span className="truncate">{counts.head.displayName}</span>
                    </>
                  ) : counts ? <span className="text-muted-foreground">{t("noHead")}</span> : null}
                </span>
                <span className="flex items-center gap-2">
                  {faces.length ? (
                    <span className="flex" aria-hidden>
                      {faces.map((person, index) => (
                        <Monogram key={person.employeeKey} name={person.displayName} photoUrl={person.photoUrl} size="xs" className={cn("ring-2 ring-card", index > 0 && "-ms-1.5")} />
                      ))}
                    </span>
                  ) : null}
                  {counts ? <span className="type-meta tabular-nums text-muted-foreground">{counts.people}</span> : null}
                </span>
                <span className="type-meta text-muted-foreground">{counts?.openRoles ? t("open", { count: counts.openRoles }) : ""}</span>
              </li>
            );
          })}
        </ul>
      </section>
      {drag && draggedLabel ? (
        <div
          ref={ghost}
          aria-hidden
          className="pointer-events-none fixed start-0 top-0 z-50 flex min-w-64 items-center gap-2.5 rounded-control border bg-popover px-3 py-2.5 shadow-overlay rtl:start-auto"
          style={{ transform: `translate(${drag.x + 12}px, ${drag.y - 18}px) rotate(-0.6deg)` }}
        >
          <GripVertical className="size-4 text-muted-foreground" />
          <span className={cn("truncate", drag.kind === "unit" ? "font-editorial text-[15px]" : "font-semibold")}>{draggedLabel.name}</span>
          {draggedLabel.meta ? <span className="truncate type-meta text-muted-foreground">{draggedLabel.meta}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
