import type { PersonLeaveDto } from "./core-people";
import type { ApiClient } from "./types";

/** A person on the org chart, shaped for the viewer by Core HR (fields the tenant hides from them are null). */
export interface OrgChartPersonDto {
  employeeKey: string;
  displayName: string;
  initials: string;
  jobTitle: string | null;
  unit: OrgChartUnitDto | null;
  workLocation: string | null;
  workEmail: string | null;
  /** Year the current employment started. */
  startYear: number | null;
  /** The full start date (yyyy-mm-dd), for HR only: the Tenure lens. */
  startDate: string | null;
  /** In the first 90 days of employment. */
  isNew: boolean;
  /** Null for the top of the company, or when the manager is outside the viewer's slice. */
  managerKey: string | null;
  dottedLineManagerKeys: string[];
  /** Whole-company counts, the same for every viewer. */
  directCount: number;
  totalCount: number;
  /** API-relative photo address with a cache version (fetch it as a blob through the client); null without a photo. */
  photoUrl: string | null;
  /** Leave they are on, or their next (today's chart only); the type is left out. */
  leave?: PersonLeaveDto | null;
}

export interface OrgChartUnitDto {
  id: string;
  name: string;
  /** The unit's top-level ancestor under the organization root; null for the root itself. */
  divisionId: string | null;
  divisionName: string | null;
}

/** People left out of the response, counted under the person they report to. */
export interface OrgChartFoldDto {
  parentKey: string;
  count: number;
  /** The viewer may see them: the window rooted at the parent brings them. False outside a DirectReports slice. */
  loadable: boolean;
}

/** What a windowed chart leaves out, so the page still speaks for the whole chart. */
export interface OrgChartWindowDto {
  /** Levels below each window root. */
  depth: number;
  /** Everyone the viewer may see on the date, loaded or not. */
  headcount: number;
  /** Every division among them, by name. */
  divisions: { id: string; name: string }[];
  /** The earliest start among them (yyyy-mm-dd), for HR only: Replay's first day. */
  firstStartDate: string | null;
}

export type OrgChartScope = "Tenant" | "DirectReports";

/** `GET /api/corehr/org-chart`: the people org chart as of a date (another date than today is for HR). */
export interface OrgChartDto {
  asOf: string;
  /** What the company calls its top-level groups. */
  unitLevel: "Division" | "Department" | "Unit";
  scope: OrgChartScope;
  /** The viewer's own employee key; null without an employee record. */
  viewerKey: string | null;
  people: OrgChartPersonDto[];
  folded: OrgChartFoldDto[];
  /** Open roles under visible managers, from today on: Open for everyone, On hold for HR. */
  openRoles: OrgChartOpenRoleDto[];
  /** Above 3,000 people, or for a root, a window: its chains and branches, the rest folded. Null for the whole chart. */
  window: OrgChartWindowDto | null;
}

/** Filled and Closed take a role off the chart. */
export type OpenRoleStatus = "Open" | "OnHold" | "Filled" | "Closed";

/** A role planned in a manager's line before anyone holds it: a dashed Hiring card. */
export interface OrgChartOpenRoleDto {
  id: string;
  jobTitle: string;
  managerKey: string;
  unit: OrgChartUnitDto | null;
  /** yyyy-mm-dd; null when not set. */
  targetStartDate: string | null;
  status: OpenRoleStatus;
  jobId?: string | null;
  placeId?: string | null;
  placeName?: string | null;
  /** While Filled: who filled it and the day they start in it (yyyy-mm-dd). */
  filledByKey?: string | null;
  filledOn?: string | null;
}

/** `POST /api/corehr/org-chart/open-roles` and `PUT …/{id}` (people admins). A new role is Open or OnHold. */
export interface OpenRoleRequest {
  jobId: string;
  placeId?: string | null;
  managerKey: string;
  orgUnitId: string;
  targetStartDate?: string | null;
  status?: OpenRoleStatus;
  /** Filled only: who filled it (someone working here on `filledOn`) and the day they start in it. */
  filledByKey?: string | null;
  filledOn?: string | null;
}

export type OrgChartChangeKind = "Join" | "Leave" | "Move";

/** A dated change: someone joins, leaves (`date` is their last day) or moves to a new manager. */
export interface OrgChartChangeDto {
  kind: OrgChartChangeKind;
  date: string;
  employeeKey: string;
  /** The manager they join or move to; null for a leaver. */
  managerKey: string | null;
  /** The joiner's card as of their first day; null for leavers and moves. */
  person: OrgChartPersonDto | null;
}

/** A person's card over a stretch of days, as HR reads it. */
export interface OrgChartStretchDto {
  /** yyyy-mm-dd, the first day it holds. */
  from: string;
  /** The first day it no longer holds; null when it holds to the window's end. */
  until: string | null;
  jobTitle: string | null;
  unit: OrgChartUnitDto | null;
  workLocation: string | null;
  startYear: number | null;
  startDate: string | null;
  managerKey: string | null;
  dottedLineManagerKeys: string[];
}

/** A person over the window: their stretches (gaps are days they weren't employed) and their leave, oldest first. */
export interface OrgChartHistoryPersonDto {
  employeeKey: string;
  displayName: string;
  initials: string;
  workEmail: string | null;
  photoUrl: string | null;
  stretches: OrgChartStretchDto[];
  leaves: { changeId: string; from: string; until: string | null; back: string | null }[];
}

/**
 * `GET /api/corehr/org-chart/history`: the whole company's chart over a window, each person once (HR who see the whole
 * chart). The page builds any day of the window from it, so the time slider and Replay need no request per date.
 */
export interface OrgChartHistoryDto {
  from: string;
  to: string;
  people: OrgChartHistoryPersonDto[];
  /** Each unit counts on the days before `until` (null: still). */
  units: { id: string; until: string | null }[];
  /**
   * The days the structure changes within the window, `from` first: the hierarchy on any day is the one on the last of
   * these on or before it, so Units and List read one hierarchy per change, never one per day (B-420).
   */
  unitDays: string[];
}

/** One unit as of a date: people in it and below, those placed in it, its head (whole-chart viewers only), open roles below it. */
export interface UnitStaffingDto {
  unitId: string;
  people: number;
  direct: number;
  head: OrgChartPersonDto | null;
  openRoles: number;
}

/** `GET /api/corehr/org-chart/staffing`: every unit as of a date (another date than today is for HR). */
export interface OrganizationStaffingDto {
  asOf: string;
  /** The company's first day in Fusion (yyyy-mm-dd): where the time slider starts. */
  firstDate: string | null;
  units: UnitStaffingDto[];
}

/** `GET /api/corehr/org-chart/units/{id}`: a unit's page (whole-chart viewers with Organization view). */
export interface OrganizationUnitPeopleDto {
  unitId: string;
  asOf: string;
  head: OrgChartPersonDto | null;
  /** Everyone in the unit and the units under it; each card carries its unit. */
  people: OrgChartPersonDto[];
  openRoles: OrgChartOpenRoleDto[];
}

export const coreOrgChartPaths = {
  chart: () => "/corehr/org-chart",
  search: () => "/corehr/org-chart/search",
  changes: () => "/corehr/org-chart/changes",
  history: () => "/corehr/org-chart/history",
  staffing: () => "/corehr/org-chart/staffing",
  unit: (id: string) => `/corehr/org-chart/units/${encodeURIComponent(id)}`,
  openRoles: () => "/corehr/org-chart/open-roles",
  openRole: (id: string) => `/corehr/org-chart/open-roles/${encodeURIComponent(id)}`,
} as const;

export const coreOrgChartQueryKeys = {
  all: () => ["core-org-chart"] as const,
  chart: (asOf: string | null) => [...coreOrgChartQueryKeys.all(), asOf ?? "today"] as const,
  branch: (asOf: string | null, root: string) => [...coreOrgChartQueryKeys.all(), asOf ?? "today", "branch", root] as const,
  search: (asOf: string | null, query: string) => [...coreOrgChartQueryKeys.all(), asOf ?? "today", "search", query] as const,
  changes: (from: string, to: string) => [...coreOrgChartQueryKeys.all(), "changes", from, to] as const,
  history: (from: string, to: string) => [...coreOrgChartQueryKeys.all(), "history", from, to] as const,
  staffing: (asOf: string) => [...coreOrgChartQueryKeys.all(), asOf, "staffing"] as const,
  unit: (id: string, asOf: string) => [...coreOrgChartQueryKeys.all(), asOf, "unit", id] as const,
};

export function createCoreOrgChartApi(client: ApiClient) {
  return {
    chart: (asOf: string | null, signal?: AbortSignal) =>
      client.get<OrgChartDto>(coreOrgChartPaths.chart(), { params: asOf ? { asOf } : undefined, signal }),
    /** A window rooted at someone: their chain to the top and their branch, deeper levels folded. */
    branch: (asOf: string | null, root: string, signal?: AbortSignal) =>
      client.get<OrgChartDto>(coreOrgChartPaths.chart(), { params: asOf ? { asOf, root } : { root }, signal }),
    /** At most eight people whose name, or job title or unit as the viewer sees them, contains the text. */
    search: (asOf: string | null, q: string, signal?: AbortSignal) =>
      client.get<OrgChartPersonDto[]>(coreOrgChartPaths.search(), { params: asOf ? { asOf, q } : { q }, signal }),
    /** `GET /api/corehr/org-chart/changes`: HR only, both days included, two years at most. */
    changes: (from: string, to: string, signal?: AbortSignal) =>
      client.get<OrgChartChangeDto[]>(coreOrgChartPaths.changes(), { params: { from, to }, signal }),
    /** `GET /api/corehr/org-chart/history`: HR who see the whole chart, both days included; refused above 3,000 people. */
    history: (from: string, to: string, signal?: AbortSignal) =>
      client.get<OrgChartHistoryDto>(coreOrgChartPaths.history(), { params: { from, to }, signal }),
    staffing: (asOf: string, signal?: AbortSignal) =>
      client.get<OrganizationStaffingDto>(coreOrgChartPaths.staffing(), { params: { asOf }, signal }),
    unit: (id: string, asOf: string, signal?: AbortSignal) =>
      client.get<OrganizationUnitPeopleDto>(coreOrgChartPaths.unit(id), { params: { asOf }, signal }),
    createOpenRole: (request: OpenRoleRequest) => client.post<OrgChartOpenRoleDto>(coreOrgChartPaths.openRoles(), request),
    updateOpenRole: (id: string, request: OpenRoleRequest) => client.put<OrgChartOpenRoleDto>(coreOrgChartPaths.openRole(id), request),
  };
}

export type CoreOrgChartApi = ReturnType<typeof createCoreOrgChartApi>;
