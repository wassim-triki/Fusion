import type { OrgChartSettingsDto, SelfServiceSettingsDto } from "./tenant-settings";
import type { ApiClient } from "./types";

// ── Fusion Settings (B-071) ──
//
// One Settings for everyone: a static You group, then a group per module the person can view a section of.
// Each module serves its own sections for the caller (SharedKernel `FusionSettingsSectionDto`); the list is
// advisory, and every read and write is checked again by the module.

export type FusionSettingsAccess = "view" | "manage";

/** Who last changed a section and when. `actorName` is "Someone" when the module couldn't resolve it. */
export interface FusionSettingsLastChange {
  at: string;
  actorName: string;
}

/** One section the caller may open (`GET /api/{module}/settings/sections`). */
export interface FusionSettingsSection {
  id: string;
  label: string;
  order: number;
  /** Absolute in-app path of the section's page. */
  path: string;
  access: FusionSettingsAccess;
  lastChange: FusionSettingsLastChange | null;
  /** When the section's record was created; shown while it was never changed. */
  setUpAt?: string | null;
}

export type FusionSettingsModuleKey = "core" | "performance";
export type FusionSettingsGroupKey = "you" | FusionSettingsModuleKey;

export const fusionSettingsPaths = {
  sections: (module: FusionSettingsModuleKey) =>
    module === "core" ? "/corehr/settings/sections" : "/performance/settings/sections",
  notificationPreferences: (module: FusionSettingsModuleKey) =>
    module === "core" ? "/corehr/notification-preferences" : "/performance/notification-preferences",
  fieldVisibility: () => "/corehr/settings/field-visibility",
  notificationDefaults: (module: FusionSettingsModuleKey) =>
    module === "core" ? "/corehr/settings/notifications" : "/performance/settings/notifications",
} as const;

export const fusionSettingsQueryKeys = {
  all: () => ["fusion-settings"] as const,
  sections: (module: FusionSettingsModuleKey, tenantId: string | null) =>
    [...fusionSettingsQueryKeys.all(), "sections", module, tenantId ?? "none"] as const,
  notificationPreferences: (module: FusionSettingsModuleKey, tenantId: string | null, userId: string | null) =>
    [...fusionSettingsQueryKeys.all(), "notification-preferences", module, tenantId ?? "none", userId ?? "none"] as const,
  fieldVisibility: (tenantId: string | null) => [...fusionSettingsQueryKeys.all(), "field-visibility", tenantId ?? "none"] as const,
  notificationDefaults: (module: FusionSettingsModuleKey, tenantId: string | null) =>
    [...fusionSettingsQueryKeys.all(), "notification-defaults", module, tenantId ?? "none"] as const,
};

// ── The You group: the shell serves it, so it is static ──

export const PREFERENCES_PATH = "/settings";
export const NOTIFICATIONS_PATH = "/settings/notifications";

/**
 * Everyone has Preferences; a tenant member also has Notifications. A platform administrator has no tenant.
 * Labels here and in {@link YOU_GROUP_LABEL} are `@repo/ds` message keys: the sidebar shows them in the person's language.
 */
export const YOU_GROUP_LABEL = "settings.you";

export function youSections(hasTenant: boolean): FusionSettingsSection[] {
  const preferences: FusionSettingsSection = {
    id: "preferences",
    label: "settings.preferences",
    order: 1,
    path: PREFERENCES_PATH,
    access: "manage",
    lastChange: null,
  };
  if (!hasTenant) return [preferences];
  return [
    preferences,
    { id: "notifications", label: "settings.notifications", order: 2, path: NOTIFICATIONS_PATH, access: "manage", lastChange: null },
  ];
}

/** The modules that serve settings sections, in group order. */
export const FUSION_SETTINGS_MODULES: readonly { key: FusionSettingsModuleKey; label: string }[] = [
  // Core HR serves the company-wide pages (brand, sign-in, AI, notifications), so its group reads as the company.
  { key: "core", label: "settings.company" },
  { key: "performance", label: "Performance" },
];

// ── Notifications (each module's groups, the caller's own email choices) ──

export type NotificationGroupKey =
  | "team-and-job-changes"
  | "plans-and-goals"
  | "reviews-and-calibration"
  | "one-on-ones"
  | "feedback-and-praise"
  | "deadline-reminders";

export interface NotificationPreferenceItem {
  label: string;
  /** About the person's team rather than themselves. */
  team: boolean;
  /** Every kind on the line is in a group the company requires. */
  always: boolean;
  /** How many notification kinds the line covers. */
  count: number;
}

export interface NotificationPreferenceGroup {
  key: NotificationGroupKey;
  label: string;
  summary: string;
  email: boolean;
  /** The company requires this group's email (B-002 N7). */
  locked: boolean;
  count: number;
  items: NotificationPreferenceItem[];
}

export interface NotificationPreferences {
  emailAddress: string | null;
  groups: NotificationPreferenceGroup[];
  /** 0 before the person first saved. */
  version: number;
}

export interface UpdateNotificationPreferencesRequest {
  expectedVersion: number;
  /** Every group the person wants no email for; the module stores only what differs from the company. */
  emailOff: NotificationGroupKey[];
}

// ── Company email modes per group (B-002 N7), each module's Settings › Notifications ──

/** Required: always emailed. On: people may turn it off. Off: people may turn it on. The bell is never affected. */
export type NotificationEmailMode = "required" | "on" | "off";

export interface NotificationDefaultGroup {
  key: NotificationGroupKey;
  label: string;
  summary: string;
  mode: NotificationEmailMode;
  /** Where a new company starts. */
  fusionDefault: NotificationEmailMode;
  /** How many people turned this group's email off, and the first few of them. */
  turnedOff?: number;
  turnedOffPeople?: Array<{ displayName: string; photoUrl?: string | null }> | null;
}

export interface NotificationDefaults {
  groups: NotificationDefaultGroup[];
  /** 0 before the company first saved. */
  version: number;
}

export interface UpdateNotificationDefaultsRequest {
  expectedVersion: number;
  modes: Partial<Record<NotificationGroupKey, NotificationEmailMode>>;
}

// ── Field visibility (Core HR's field policy, readable by every member) ──

export interface FieldVisibilityRule {
  required: boolean;
  visibleToEmployee: boolean;
  visibleToManager: boolean;
}

export interface FieldVisibility {
  fields: Record<string, FieldVisibilityRule>;
  selfService: SelfServiceSettingsDto;
  /** Who sees the org chart, so every surface can hide what leads to it. */
  orgChart: OrgChartSettingsDto;
}

export function createFusionSettingsApi(client: ApiClient) {
  return {
    getSections: (module: FusionSettingsModuleKey, signal?: AbortSignal) =>
      client.get<FusionSettingsSection[]>(fusionSettingsPaths.sections(module), { signal }),
    getNotificationPreferences: (module: FusionSettingsModuleKey, signal?: AbortSignal) =>
      client.get<NotificationPreferences>(fusionSettingsPaths.notificationPreferences(module), { signal }),
    updateNotificationPreferences: (module: FusionSettingsModuleKey, request: UpdateNotificationPreferencesRequest) =>
      client.put<NotificationPreferences>(fusionSettingsPaths.notificationPreferences(module), request),
    getFieldVisibility: (signal?: AbortSignal) =>
      client.get<FieldVisibility>(fusionSettingsPaths.fieldVisibility(), { signal }),
    getNotificationDefaults: (module: FusionSettingsModuleKey, signal?: AbortSignal) =>
      client.get<NotificationDefaults>(fusionSettingsPaths.notificationDefaults(module), { signal }),
    updateNotificationDefaults: (module: FusionSettingsModuleKey, request: UpdateNotificationDefaultsRequest) =>
      client.put<NotificationDefaults>(fusionSettingsPaths.notificationDefaults(module), request),
  };
}

export type FusionSettingsApi = ReturnType<typeof createFusionSettingsApi>;
