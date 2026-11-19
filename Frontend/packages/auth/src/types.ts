import type {
  AccessProfileAssignmentSummaryDto,
  EffectivePermissionGrantDto,
} from "@repo/api";

// ── Request DTOs (matches backend models) ───────────────────────────

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  department?: string;
  jobTitle?: string;
  hireDate: string; // ISO date string
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

// ── Response DTOs ────────────────────────────────────────────────────

export interface AuthResponse {
  userId: string;
  /** Present only when the account has exactly one Active tenant membership. */
  tenantId: string | null;
  /** Membership that authorizes the customer tenant context. */
  tenantMembershipId: string | null;
  /** Modules enabled for that tenant. Empty without a customer context. */
  moduleEntitlements: string[];
  email: string;
  fullName: string;
  roles: string[];
  accessToken: string;
  refreshToken: string;
  accessTokenExpiration: string; // ISO date string
  employeeId?: string | null;
  accessProfiles: AccessProfileAssignmentSummaryDto[];
  effectivePermissions: EffectivePermissionGrantDto[];
  /** The person's language: their choice, else their tenant's, else `en`. */
  language: string;
  /** Whether new notifications slide in as pop-ups, and whether they chime. */
  notificationPopups: boolean;
  notificationSound: boolean;
}

// ── Client-side auth state ───────────────────────────────────────────

export interface AuthUser {
  userId: string;
  /**
   * Customer tenant, derived solely from exactly one Active membership. Null for
   * a Platform Administrator, and null when membership cardinality is corrupted,
   * so the UI can never render a workspace the backend would refuse.
   */
  tenantId: string | null;
  tenantMembershipId: string | null;
  /** Modules enabled for the customer tenant. Empty without a customer context. */
  moduleEntitlements: string[];
  email: string;
  fullName: string;
  roles: string[];
  employeeId?: string | null;
  accessProfiles: AccessProfileAssignmentSummaryDto[];
  effectivePermissions: EffectivePermissionGrantDto[];
  /** As Identity resolved it. Sessions stored before it existed lack it. */
  language?: string;
  /** Pop-ups and their chime for new notifications; sessions stored before they existed lack them (on). */
  notificationPopups?: boolean;
  notificationSound?: boolean;
}

export interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface StoredAuth {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiration: string;
  user: AuthUser;
}

/** Why a sign-in didn't succeed: the server's status (null when it couldn't be reached) and its messages. */
export interface LoginFailure {
  status: number | null;
  messages: string[];
  /** Where the account signs in instead, when it belongs to another company than the address names (B-545). */
  address?: string | null;
}
