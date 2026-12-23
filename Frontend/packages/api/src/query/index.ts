export { keepPreviousData } from "@tanstack/react-query";
export type { QueryClient, QueryKey } from "@tanstack/react-query";
export {
  ApiQueryProvider,
  createApiQueryClient,
  createApiQueryDefaultOptions,
  SHARED_QUERY_DEFAULTS,
  useApiQueryClient,
  type ApiQueryKey,
  type ApiQueryProviderProps,
} from "./provider";
export {
  useApiQuery,
  type UseApiQueryOptions,
  type UseApiQueryResult,
} from "./useApiQuery";
export {
  useApiMutation,
  type ApiMutationInvalidation,
  type UseApiMutationOptions,
  type UseApiMutationResult,
} from "./useApiMutation";
export {
  FUSION_NOTIFICATION_FALLBACK_POLL_MS,
  FUSION_NOTIFICATION_POLL_MS,
  FUSION_UPCOMING_DAYS,
  orderWorkItems,
  useFusionNotifications,
  useRefreshFusionAttention,
  useFusionUpcoming,
  useFusionWork,
  type FusionModuleLoadStatus,
  type FusionModuleState,
  type FusionNotificationArrival,
  type UseFusionAttentionOptions,
} from "./useFusionAttention";
export {
  useCompanyValues,
  usePraiseFeed,
  useReactToPraise,
  type ReactToPraiseArgs,
  type UsePraiseOptions,
} from "./usePraise";
export { usePersonPhoto, usePhoto, usePhotoByKey, usePhotos } from "./usePhoto";
export {
  useFusionNavigation,
  useMyCard,
  useTenantSummary,
  type FusionNavigationModule,
  type FusionNavigationState,
  type UseFusionNavigationOptions,
} from "./useFusionNavigation";
export {
  useFieldVisibility,
  useFusionSettings,
  useNotificationDefaults,
  useNotificationPreferences,
  useSettingsConflictSaver,
  useSettingsSections,
  useUpdateNotificationDefaults,
  useUpdateNotificationPreferences,
  type FusionSettingsGroup,
  type FusionSettingsGroupStatus,
  type SettingsConflictSaver,
  type UseFusionSettingsOptions,
} from "./useFusionSettings";
export { useMyTeam, useTeamBand, useTeamPerformance, type TeamBandMember } from "./useTeam";
export { useGuidance, type UseGuidanceResult } from "./useGuidance";
export { useSetupGuide, type SetupGuide, type SetupStep, type SetupStepKey } from "./useSetupGuide";

export * from "./useCompanyHome";
export { useFusionSearch } from "./useFusionSearch";
export { ARRIVALS_SHOWN, useCompanyArrivals, type ArrivingPerson, type CompanyArrivals } from "./useCompanyArrivals";
