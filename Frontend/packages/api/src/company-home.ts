import type { ApiClient } from "./types";
import type { CompanyWorkWeekDto } from "./tenant-settings";

/** Someone on the welcome (B-516), as any colleague sees them in the directory. */
export interface WelcomePersonDto {
  employeeKey: string;
  displayName: string;
  jobTitle: string | null;
  photoUrl: string | null;
  /** What they wrote about themselves. */
  about?: string | null;
  /** When their employment began (ISO date). */
  startedOn?: string | null;
}
/** The one message HR writes for every joiner, and who wrote it. */
export interface WelcomeMessageDto {
  text: string;
  author: { name: string; employeeKey: string | null; photoUrl: string | null };
  at: string;
}
/** The welcome on a joiner's Home (B-516): the message, the person, their line and their reports (up to eight, plus the count). */
export interface MyWelcomeDto {
  message: WelcomeMessageDto | null;
  me: {
    employeeKey: string;
    displayName: string;
    jobTitle: string | null;
    unit: string | null;
    parentUnit: string | null;
    place: string | null;
    /** yyyy-MM-dd */
    startedOn: string | null;
    photoUrl: string | null;
    hasAbout: boolean;
  };
  manager: WelcomePersonDto | null;
  managerUnit: string | null;
  managersManager: WelcomePersonDto | null;
  teammates: WelcomePersonDto[];
  teammateCount: number;
  reports: WelcomePersonDto[];
  reportCount: number;
}
/** The welcome message as Settings › Brand edits it; nulls until one is written. */
export interface WelcomeMessageSettingsDto {
  text: string | null;
  authorName: string | null;
  at: string | null;
}

/** One of the company's moments this week (D-114); `daysOff` in calendar days, never the leave's type. */
export interface CompanyMomentDto {
  kind: "Joins" | "Anniversary" | "Back";
  date: string;
  employeeId: string;
  employeeKey: string;
  displayName: string;
  jobTitle: string | null;
  photoUrl: string | null;
  years: number | null;
  daysOff: number | null;
}

export const companyHomeKeys = {
  workWeek: (tenantId: string) => ["company-work-week", tenantId] as const,
  administrators: (tenantId: string) => ["company-administrators", tenantId] as const,
  around: (tenantId: string, userId: string, days?: number) => ["company-around", tenantId, userId, days ?? null] as const,
  welcome: (tenantId: string, userId: string) => ["my-welcome", tenantId, userId] as const,
  welcomeMessage: (tenantId: string) => ["company-welcome-message", tenantId] as const,
};

export function createCompanyHomeApi(client: ApiClient) {
  return {
    workWeek: (signal?: AbortSignal) => client.get<CompanyWorkWeekDto>("/corehr/settings/work-week", { signal }),
    /** The company's moments a week ahead, or `days` ahead (up to 60) for a longer reach. */
    around: (signal?: AbortSignal, days?: number) => client.get<CompanyMomentDto[]>(days ? `/corehr/me/around?days=${days}` : "/corehr/me/around", { signal }),
    welcome: (signal?: AbortSignal) => client.get<MyWelcomeDto>("/corehr/me/welcome", { signal }),
    welcomeMessage: (signal?: AbortSignal) => client.get<WelcomeMessageSettingsDto>("/corehr/settings/welcome", { signal }),
    saveWelcomeMessage: (text: string) => client.put<WelcomeMessageSettingsDto>("/corehr/settings/welcome", { text }),
    administrators: (signal?: AbortSignal) =>
      client.get<CompanyAdministratorsDto>("/identity/tenant-context/administrators", { signal }),
  };
}

/** Compact contiguous weeks, explicit lists for split weeks. Uses the viewer's language. */
export function formatWorkWeek(days: readonly number[], locale: string): string {
  const sorted = [...days].sort((a, b) => a - b);
  const format = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const day = (value: number) => format.format(new Date(Date.UTC(2026, 0, 4 + value)));
  if (sorted.length > 1 && sorted.every((value, index) => index === 0 || value === sorted[index - 1]! + 1))
    return `${day(sorted[0]!)}–${day(sorted[sorted.length - 1]!)}`;
  return new Intl.ListFormat(locale, { style: "short", type: "conjunction" }).format(sorted.map(day));
}

/** Someone who can give a person access; a refused page names them (B-302). */
export interface CompanyAdministratorContactDto {
  name: string;
  firstName: string;
  email: string;
}
export interface CompanyAdministratorsDto {
  /** An administrator gets no names: a refusal never tells them to ask themselves. */
  callerIsAdministrator: boolean;
  administrators: CompanyAdministratorContactDto[];
}
