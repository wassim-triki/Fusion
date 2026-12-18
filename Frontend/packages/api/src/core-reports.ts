import type { ApiClient } from "./types";

export type ReportMeasure =
  | "headcount"
  | "joiners-leavers"
  | "turnover"
  | "tenure"
  | "open-roles";
export interface ReportDefinition {
  measure: ReportMeasure;
  groupBy: string;
  mode: "date" | "range";
  from: string;
  to: string;
  interval: "month" | "quarter" | "year";
  filters: { field: string; values: string[]; from?: string; to?: string }[];
  fields: string[];
}
export interface ReportFieldDto {
  key: string;
  label: string;
  kind: "person" | "choice" | "date" | "number" | "tags";
}
export interface ReportSeriesDto {
  key: string;
  label: string;
  values: (number | null)[];
  change: number | null;
}
export interface ReportRunDto {
  periods: { from: string; to: string }[];
  series: ReportSeriesDto[];
  totals: (number | null)[];
  fields: ReportFieldDto[];
  people: { employeeKey: string; values: Record<string, string | null> }[];
  unit: "people" | "years" | "percent";
  /** The people a name filter already picked, so their chips read as names. */
  chosenPeople: ReportOptionDto[];
  /** The period `people`, `bands` and `roles` describe; the last one unless asked. */
  focus: number;
  /** Time here: people under 1, 1-2, 2-5, 5-8 and 8 or more years, in the focus period. */
  bands: number[] | null;
  /** Open roles in the focus period. */
  roles: ReportOpenRoleDto[] | null;
  /** Groups under 3 people, left out of averages (their value is null) but counted in Everyone. */
  small: string[] | null;
}
export interface ReportOpenRoleDto {
  id: string;
  job: string | null;
  department: string | null;
  place: string | null;
  managerKey: string | null;
  managerName: string | null;
  from: string | null;
}
/** The front page's five questions, each run from seven years back to today by division. */
export interface ReportAnswersDto {
  headcount: ReportRunDto;
  flows: ReportRunDto;
  turnover: ReportRunDto;
  /** Null when the viewer may not see time here. */
  tenure: ReportRunDto | null;
  openRoles: ReportRunDto;
}
/** A filter choice; for people, `value` is the employee key and `detail` the job when visible. */
export interface ReportOptionDto {
  value: string;
  label: string;
  detail: string | null;
}
/** Up to 50 of a field's choices matching the search, within the viewer's reach; `total` counts every match. */
export interface ReportOptionsDto {
  options: ReportOptionDto[];
  total: number;
}
export interface SavedReportDto {
  id: string;
  name: string;
  definition: ReportDefinition;
  canEdit: boolean;
  roleIds: string[];
}
export interface ReportSummaryDto {
  id: string;
  name: string;
  canEdit: boolean;
  measure: ReportMeasure;
  groupBy: string;
  /** Roles it is shared with, for its owner only. */
  shared: string[] | null;
  mine: boolean;
  /** Its figure today, as this viewer; null when it cannot run for them. */
  total: number | null;
}
export interface ReportRoleDto {
  id: string;
  name: string;
  held: boolean;
}

/** One stretch over which a person's details stay the same; `to` is exclusive, null when it runs on. */
export interface FrontPageSpanDto {
  from: string;
  to: string | null;
  job: string | null;
  place: string | null;
  firstDay: string | null;
  departmentId: string | null;
  department: string | null;
  parent: string | null;
  managerKey: string | null;
}
/** Each person once, with their dated stretches. */
export interface FrontPagePersonDto {
  employeeKey: string;
  name: string;
  photoUrl: string | null;
  spans: FrontPageSpanDto[];
}
export type CompanyUnitLevel = "Division" | "Department" | "Unit";
/** managerKey and filledByKey only when the viewer already sees that person on the page. */
export interface FrontPageRoleDto {
  id: string;
  job: string | null;
  place: string | null;
  unit: string | null;
  targetStartDate: string | null;
  managerKey: string | null;
  status: "Open" | "Filled";
  filledByKey: string | null;
  /** The day the person who filled it starts in it (yyyy-mm-dd). */
  filledOn: string | null;
}

export interface FrontPageDto {
  today: string;
  firstDate: string;
  lastDate: string;
  teamOnly: boolean;
  /** What the company calls its top-level groups. */
  unitLevel: CompanyUnitLevel;
  fields: string[];
  people: FrontPagePersonDto[];
  /** Open roles, then roles filled lately (their person starts within 30 days back or later). */
  openRoles: FrontPageRoleDto[];
  recordsToComplete: { employeeKey: string; displayName: string; jobTitle: string | null; missing: string[] }[];
}

export function createCoreReportsApi(client: ApiClient) {
  const path = "/corehr/reports";
  return {
    frontPage: (signal?: AbortSignal) => client.get<FrontPageDto>(`${path}/front-page`, { signal }),
    list: (signal?: AbortSignal) =>
      client.get<ReportSummaryDto[]>(path, { signal }),
    get: (id: string, signal?: AbortSignal) =>
      client.get<SavedReportDto>(`${path}/${encodeURIComponent(id)}`, {
        signal,
      }),
    fields: (signal?: AbortSignal) =>
      client.get<ReportFieldDto[]>(`${path}/fields`, { signal }),
    roles: (signal?: AbortSignal) =>
      client.get<ReportRoleDto[]>(`${path}/roles`, { signal }),
    answers: (signal?: AbortSignal) => client.get<ReportAnswersDto>(`${path}/answers`, { signal }),
    run: (definition: ReportDefinition, signal?: AbortSignal, focus?: number) =>
      client.post<ReportRunDto>(`${path}/run`, definition, { signal, ...(focus == null ? {} : { params: { focus } }) }),
    options: (definition: ReportDefinition, field: string, search: string, signal?: AbortSignal) =>
      client.post<ReportOptionsDto>(`${path}/options`, { definition, field, search }, { signal }),
    save: (name: string, definition: ReportDefinition, id?: string) =>
      id
        ? client.put<SavedReportDto>(`${path}/${encodeURIComponent(id)}`, {
            name,
            definition,
          })
        : client.post<SavedReportDto>(path, { name, definition }),
    share: (id: string, roleIds: string[]) =>
      client.put(`${path}/${encodeURIComponent(id)}/share`, { roleIds }),
    remove: (id: string) => client.delete(`${path}/${encodeURIComponent(id)}`),
    export: (definition: ReportDefinition, format: "csv" | "xlsx", focus?: number) =>
      client.post<Blob>(`${path}/export`, definition, {
        params: focus == null ? { format } : { format, focus },
        responseType: "blob",
      }),
  };
}
