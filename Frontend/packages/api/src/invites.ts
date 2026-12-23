import type { SsoWaysInDto } from "./sso";
/** Anonymous invite validate / accept (Identity). */
import type { AccountPasswordRequirementsDto } from "./tenant-access";

export interface InviteDto {
  id: string;
  token?: string | null;
  inviteLink?: string | null;
  email: string;
  tenantId: string;
  tenantName: string;
  role: string;
  firstName: string | null;
  lastName: string | null;
  expiresAt: string;
  isExpired: boolean;
  isUsed: boolean;
  createdAt: string;
  passwordRequirements?: AccountPasswordRequirementsDto | null;
  /** How the invited address can accept: providers, and whether a password is offered (B-191). */
  waysIn?: SsoWaysInDto | null;
  /** Who the person will work with, from Core HR (B-756 2.2); absent when there's no team or it couldn't be read. */
  team?: InviteTeamDto | null;
}

/** An invited person's team: their manager and up to five people beside them, or, when `reports`, the people who report to them. */
export interface InviteTeamDto {
  managerName: string | null;
  managerJobTitle: string | null;
  people: string[];
  peopleCount: number;
  reports: boolean;
}

export interface AcceptInviteRequest {
  password: string;
  firstName?: string | null;
  lastName?: string | null;
}

export const invitePaths = {
  validate: (token: string) => `/identity/invites/${encodeURIComponent(token)}`,
  accept: (token: string) =>
    `/identity/invites/${encodeURIComponent(token)}/accept`,
} as const;

export const inviteQueryKeys = {
  all: () => ["invites"] as const,
  validate: (token: string) =>
    [...inviteQueryKeys.all(), "validate", token] as const,
} as const;
