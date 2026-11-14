import type { OrgChartDto, UnitStaffingDto } from "@repo/api";
import type { OrganizationHierarchyModel } from "./hierarchy";

/**
 * The day whose hierarchy holds on `day`: the last day the structure changed on or before it (B-420). Before the first
 * known change, the day itself.
 */
export function structureDayOf(unitDays: readonly string[] | undefined, day: string): string {
  if (!unitDays?.length || day < unitDays[0]!) return day;
  let found = unitDays[0]!;
  for (const candidate of unitDays) {
    if (candidate > day) break;
    found = candidate;
  }
  return found;
}

/**
 * Every unit's staffing on the chart's day, as Core HR counts it (`OrganizationStaffing`): people in the unit and under
 * it, those placed in it, its head (whoever in it reports outside it or to nobody, leading the most), and its open roles.
 * Built from the dated chart, so moving the date asks Core HR for nothing (B-420).
 */
export function staffingFrom(model: OrganizationHierarchyModel, chart: OrgChartDto, withHeads: boolean): Map<string, UnitStaffingDto> {
  const placed = new Map<string, OrgChartDto["people"]>();
  for (const person of chart.people) {
    const unit = person.unit?.id;
    if (unit) placed.set(unit, [...(placed.get(unit) ?? []), person]);
  }
  const roles = new Map<string, number>();
  for (const role of chart.openRoles) {
    const unit = role.unit?.id;
    if (unit) roles.set(unit, (roles.get(unit) ?? 0) + 1);
  }
  const result = new Map<string, UnitStaffingDto>();
  for (const unit of model.units) {
    const subtree = [unit.id, ...(model.descendantsById.get(unit.id) ?? [])];
    const people = subtree.flatMap((id) => placed.get(id) ?? []);
    const inside = new Set(people.map((person) => person.employeeKey));
    const head = withHeads
      ? people
        .filter((person) => !person.managerKey || !inside.has(person.managerKey))
        .sort((a, b) => b.totalCount - a.totalCount || (a.employeeKey < b.employeeKey ? -1 : a.employeeKey > b.employeeKey ? 1 : 0))[0] ?? null
      : null;
    result.set(unit.id, {
      unitId: unit.id,
      people: people.length,
      direct: placed.get(unit.id)?.length ?? 0,
      head,
      openRoles: subtree.reduce((sum, id) => sum + (roles.get(id) ?? 0), 0),
    });
  }
  return result;
}
