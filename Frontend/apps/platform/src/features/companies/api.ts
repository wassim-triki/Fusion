import { createPlatformApiClient } from "@repo/api";
import type { TenantModule } from "@/features/tenants/api";

/** Platform's picture of every company (B-559, B-560): `GET platform-admin/companies`, `/activity` and `/health`. */

const BASE = "/identity/platform-admin";
const client = createPlatformApiClient();

export type CompanyStage =
  | "WaitingOnAdministrator"
  | "Activated"
  | "PeopleBroughtIn"
  | "Running";
export type CompanyStanding = "Active" | "Paused" | "Archived";
export type CompanyMarkKind =
  | "WaitingOnAdministrator"
  | "NothingBroughtIn"
  | "InvitationNotDelivered"
  | "InvitationExpired"
  | "InvitationRevoked"
  | "NoAdministrator"
  | "SignInsFalling";
export type CompanyActivityKind =
  | "Handover"
  | "Modules"
  | "Administrators"
  | "Standing"
  | "Details";

export type CompanyEvent =
  | "Opened"
  | "InvitationFailed"
  | "InvitationResent"
  | "InvitationWithdrawn"
  | "InvitationSent"
  | "Activated"
  | "Paused"
  | "Resumed"
  | "Archived"
  | "DetailsChanged"
  | "ModuleOn"
  | "ModuleOff"
  | "Administrators"
  | "PeopleBroughtIn";

export interface CompanyMark {
  kind: CompanyMarkKind;
  since: string;
}

export interface CompanyWeek {
  /** The ISO week's Monday, "YYYY-MM-DD". */
  weekStart: string;
  signedIn: number;
}

export interface CompanyModuleUse {
  module: TenantModule;
  weeks: CompanyWeek[];
}

export interface CompanyAdministrator {
  userId: string;
  name: string;
  email: string;
  canSignIn: boolean;
  grantedAt: string;
  lastSignInAt: string | null;
}

export interface CompanyInvitation {
  invitationId: string;
  name: string;
  email: string;
  state: string;
  expiresAt: string;
  lastDeliveryOutcome: string | null;
  allowedActions: string[];
}

export interface CompanyComingUp {
  at: string;
  kind: "InvitationExpires" | "FirstWeekEnds" | "PausedTwoWeeks";
  text: string;
}

export interface CompanyActivity {
  tenantId: string;
  tenantName: string;
  occurredAt: string;
  kind: CompanyActivityKind;
  text: string;
  actorName: string | null;
  warn: boolean;
  event: CompanyEvent;
  module: TenantModule | null;
  people: number | null;
}

export interface CompanySummary {
  tenantId: string;
  name: string;
  slug: string;
  brandColor: string | null;
  logoVersion: string | null;
  stage: CompanyStage;
  standing: CompanyStanding;
  /** A copy Fusion's team keeps for practice or demos: folded away, left out of every count. */
  sandbox: boolean;
  marks: CompanyMark[];
  openedAt: string;
  activatedAt: string | null;
  firstImportAt: string | null;
  pausedAt: string | null;
  noAdministratorSince: string | null;
  /** Null when Core HR couldn't be reached. */
  people: number | null;
  lastImport: { at: string; by: string; people: number; units: number } | null;
  modules: TenantModule[];
  moduleUse: CompanyModuleUse[];
  administrators: CompanyAdministrator[];
  invitation: CompanyInvitation | null;
  /** The last 12 weeks, oldest first, this week last. */
  weeks: CompanyWeek[];
  latest: CompanyActivity | null;
  comingUp: CompanyComingUp[];
}

export interface CompanyActivityFilter {
  company?: string;
  kind?: CompanyActivityKind;
  limit?: number;
}

export type FusionServiceName =
  | "SignIn"
  | "CoreHR"
  | "Performance"
  | "Learning"
  | "Assistant";

export interface FusionHealth {
  /** Learning only once a company has it. */
  services: { name: FusionServiceName; running: boolean; milliseconds: number }[];
  lastEmail: { at: string; sent: boolean } | null;
}

export function getFusionHealth(signal?: AbortSignal): Promise<FusionHealth> {
  return client.get<FusionHealth>(`${BASE}/health`, { signal });
}

export function listCompanies(signal?: AbortSignal): Promise<CompanySummary[]> {
  return client.get<CompanySummary[]>(`${BASE}/companies`, { signal });
}

export function listCompanyActivity(
  filter: CompanyActivityFilter,
  signal?: AbortSignal
): Promise<CompanyActivity[]> {
  const params = new URLSearchParams();
  if (filter.company) params.set("company", filter.company);
  if (filter.kind) params.set("kind", filter.kind);
  if (filter.limit) params.set("limit", String(filter.limit));
  const query = params.toString();
  return client.get<CompanyActivity[]>(
    `${BASE}/activity${query ? `?${query}` : ""}`,
    { signal }
  );
}
