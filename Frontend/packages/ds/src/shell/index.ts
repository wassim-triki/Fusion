// @repo/ds/shell — shared Platform, Core, and Performance product shell
// (sidebar, app frame, and page-layout kit).

export { ModuleSidebar } from "./module-sidebar";
export { FusionSidebar, pagePaths, useSettingsSectionName } from "./fusion-sidebar";
export {
  SidebarActiveMark,
  SidebarCount,
  SidebarDivider,
  SidebarFrame,
  sidebarRowClass,
  withSidebarTooltip,
  type SidebarFrameProps,
} from "./sidebar-frame";
export { FUSION_MODULE_ICONS } from "./modules";
export { AppShell } from "./app-shell";
export type { AppShellProps } from "./app-shell";
export { ThemeProvider, ThemeToggle, useTheme } from "./theme";
export { LanguageMenu } from "./language-menu";
export type { LanguageMenuValue } from "./language-menu";
export { TopBar } from "./top-bar";
export type { TopBarProps } from "./top-bar";
export { AppBreadcrumb } from "./app-breadcrumb";
export { EmptyChart, EmptyFiltered, EmptyGhost, EmptyNote, EmptyPage, EmptyPart, EmptySearch, EmptyWaiting } from "./empty-state";
export { BreadcrumbOverridesProvider, useBreadcrumbLabel, useBreadcrumbOverridesMap } from "./breadcrumb-overrides";
export type { AppBreadcrumbProps } from "./app-breadcrumb";
export { PageContainer, PageHeader } from "./page";
export type {
  PageContainerProps,
  PageHeaderProps,
} from "./page";
export {
  PageListSkeleton,
  PageLoading,
  PagePermissionNotice,
  PageSkeleton,
  PageState,
  onOpenTopBarSearch,
  openTopBarSearch,
} from "./page-states";
export type {
  PageListSkeletonProps,
  PageLoadingProps,
  PageSkeletonProps,
  PageStateProps,
} from "./page-states";
export { ReferenceCode } from "./reference-code";
export { PageStateDrawing } from "./page-state-drawings";
export type { PageStateDrawingKind } from "./page-state-drawings";
export { PasswordStrengthField, passwordRuleChecks } from "./password-strength-field";
export type { PasswordCheck, PasswordRequirements, PasswordRule } from "./password-strength-field";
export { AsyncButton } from "./async-button";
export { StatusBadge } from "./status-badge";
export type { StatusBadgeProps, StatusTone } from "./status-badge";
export { Section } from "./section";
export { ProgressSegments } from "./progress-segments";
export { Bar } from "./bar";
export type { BarTone } from "./bar";
export { StateWord } from "./state-word";
export type { StateTone } from "./state-word";
export { FlowSteps } from "./flow-steps";
export type { FlowStep } from "./flow-steps";
export { InPlacePreview, PreviewRow } from "./in-place-preview";
export { RECORD_PANEL_WIDTH, RecordPanel, RecordPanelBody, RecordPanelFact, RecordPanelFacts, RecordPanelFooter, RecordPanelGroup, RecordPanelHeader, RecordPanelMark, recordPanelFloating } from "./record-panel";
export { LinkTabs } from "./link-tabs";
export { Said } from "./said";
export type { SaidProps } from "./said";
export { KindMark, KIND_ICON, KIND_TEXT } from "./kind-mark";
export type { Kind } from "./kind-mark";
export type { LinkTab, LinkTabsProps } from "./link-tabs";
export type { SectionProps } from "./section";
export type {
  ShellNavItem,
  ShellNavSection,
  ShellModule,
  ModuleSidebarProps,
  FusionSidebarModule,
  FusionSidebarProps,
  FusionSidebarRecord,
  FusionSidebarSettings,
  FusionSidebarSettingsGroup,
  FusionSidebarSettingsSection,
} from "./types";
export { NotificationBell, notificationDay, relativeStamp } from "./notification-bell";
export type { NotificationDay, StampWords } from "./notification-bell";
export { claimChime, playChime } from "./notification-arrival";
export type {
  NotificationBellArrival,
  NotificationBellBadge,
  NotificationBellItem,
  NotificationBellModule,
  NotificationBellProps,
  NotificationBellWaiting,
  NotificationReaction,
} from "./notification-bell";
export { WorkList, daysUntil, dueLabel, useDueWords } from "./work-list";
export type { DueWords, RenderWorkLink, WorkListItem, WorkListModule, WorkListProps } from "./work-list";
export { agendaEntries, momentDay, orderWork } from "./home";
export type { HomeMoment, HomeWorkItem } from "./home";
export {
  LastChange,
  SettingsBlock,
  SettingsBreadcrumb,
  SettingsPage,
  SettingsRow,
  SettingsRows,
  SettingsSaveStatus,
  useSettingsSaveToast,
  SettingsHistory,
  SettingsSaved,
  SettingsSkeleton,
  SettingsValue,
  ViewOnlyBadge,
  settingsWhen,
  useSettingsWhen,
} from "./settings";
export {
  NotificationEmailChoice,
  NotificationModeChoice,
  NotificationTopic,
  NotificationTurnedOff,
  useNotificationGroupName,
} from "./notification-modes";
export type { NotificationModeValue } from "./notification-modes";
export type {
  SettingsAction,
  SettingsBlockProps,
  SettingsConflict,
  SettingsLastChangeValue,
  SettingsPageProps,
  SettingsRowProps,
  SettingsSaveStatusProps,
} from "./settings";
export { TeamBand, TeamBandSkeleton, teamNext } from "./team-band";
export type { TeamBandEventKind, TeamBandPerson, TeamBandProps, TeamBandTab, TeamNext } from "./team-band";
