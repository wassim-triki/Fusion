"use client";

import "@/app/(pages)/organization/org-chart.css";
import "@/app/(pages)/organization/organization-chart.css";
import { useMemo, useState } from "react";
import type { CompanyImportDto, OrganizationHierarchyNodeDto, OrgChartPersonDto, UnitStaffingDto } from "@repo/api";
import OrganizationChart from "@/features/organization/components/organization-chart";
import { buildOrganizationHierarchy } from "@/features/organization/model/hierarchy";

/**
 * The import's units on Organization's own structure chart (B-602): each unit with its type, its head and everyone
 * in it, read-only, two levels open. The head is whoever in the unit reports to someone outside it.
 */
export function ImportUnits({ data }: { data: CompanyImportDto }) {
  const today = new Date().toISOString().slice(0, 10);
  const { model, staffing } = useMemo(() => {
    const units = data.chart.units;
    const byKey = new Map(units.map((unit) => [unit.key, unit]));
    const kids = new Map<string | null, string[]>();
    for (const unit of units) {
      const parent = unit.parentKey && byKey.has(unit.parentKey) ? unit.parentKey : null;
      kids.set(parent, [...(kids.get(parent) ?? []), unit.key]);
    }
    const node = (key: string, path: string[]): OrganizationHierarchyNodeDto => {
      const unit = byKey.get(key)!;
      return {
        unit: {
          id: unit.key, code: unit.key, name: unit.name, typeId: unit.type ?? "", typeName: unit.type ?? "",
          parentId: unit.parentKey && byKey.has(unit.parentKey) ? unit.parentKey : null,
          parentName: unit.parentKey ? byKey.get(unit.parentKey)?.name ?? null : null,
          path: [...path, unit.name].join(" / "), lifecycleState: "Active", effectiveFrom: today, version: 0,
        },
        children: (kids.get(key) ?? []).map((child) => node(child, [...path, unit.name])),
      };
    };
    const model = buildOrganizationHierarchy({ asOf: today, roots: (kids.get(null) ?? []).map((key) => node(key, [])) });

    const people = data.chart.people;
    const unitOf = new Map(people.map((person) => [person.key, person.unitKey]));
    const staffing = new Map<string, UnitStaffingDto>();
    for (const unit of model.units) {
      const inside = new Set([unit.id, ...(model.descendantsById.get(unit.id) ?? [])]);
      const members = people.filter((person) => inside.has(person.unitKey));
      const head = members.find((person) => !person.managerKey || !inside.has(unitOf.get(person.managerKey) ?? ""));
      const asPerson = (key: string): OrgChartPersonDto | null => {
        const person = people.find((item) => item.key === key);
        return person ? {
          employeeKey: person.key, displayName: person.name, initials: person.initials, jobTitle: person.title, unit: null, workLocation: person.place,
          workEmail: null, startYear: null, startDate: null, isNew: false, managerKey: person.managerKey, dottedLineManagerKeys: [],
          directCount: person.directCount, totalCount: person.totalCount, photoUrl: null,
        } : null;
      };
      staffing.set(unit.id, {
        unitId: unit.id, people: members.length, direct: members.filter((person) => person.unitKey === unit.id).length,
        head: head ? asPerson(head.key) : null, openRoles: 0,
      });
    }
    return { model, staffing };
  }, [data.chart.people, data.chart.units, today]);

  const [collapsed, setCollapsed] = useState<Set<string>>(() =>
    new Set(model.units.filter((unit) => (model.depthById.get(unit.id) ?? 0) >= 2 && (model.childrenByParent.get(unit.id)?.length ?? 0) > 0).map((unit) => unit.id)));
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="org-stage-frame relative flex h-[calc(100dvh-16.5rem)] min-h-[30rem] flex-col overflow-hidden rounded-surface bg-section">
      <OrganizationChart
        model={model}
        staffing={staffing}
        collapsed={collapsed}
        selectedId={selected}
        canManage={false}
        readOnly
        onSelect={(id) => setSelected(selected === id ? null : id)}
        onToggle={(id) => {
          const next = new Set(collapsed);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          setCollapsed(next);
        }}
        onAddChild={() => undefined}
        onStageDragMove={() => undefined}
      />
    </div>
  );
}
