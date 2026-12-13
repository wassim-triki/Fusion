"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import type { FusionSettingsModuleKey, FusionSettingsSection, NotificationDefaults } from "@repo/api";
import {
  useNotificationDefaults,
  useSettingsConflictSaver,
  useSettingsSections,
  useUpdateNotificationDefaults,
} from "@repo/api/query";
import { useStagedSettings } from "@repo/api/react";
import { NotificationModeList, SettingsPage, SettingsSaveStatus, useSettingsSectionName } from "@repo/ds/shell";
import { useSaveFailure } from "../say";
import { NotificationsSkeleton } from "../section-skeletons";
import { PageFailure } from "@repo/auth";

/** One module's email modes, saved through that module, which checks the write itself. */
function ModuleNotifications({ module, name, sectionId, editable }: {
  module: FusionSettingsModuleKey;
  name: string | null;
  sectionId: string;
  editable: boolean;
}) {
  const t = useTranslations("ds.settings");
  const failure = useSaveFailure();
  const query = useNotificationDefaults(module);
  const { mutateAsync } = useUpdateNotificationDefaults(module);
  const version = query.data?.version ?? 0;
  const persist = useCallback(
    (draft: NotificationDefaults) =>
      mutateAsync({ expectedVersion: version, modes: Object.fromEntries(draft.groups.map((group) => [group.key, group.mode])) }),
    [mutateAsync, version]
  );
  const staged = useStagedSettings(query.data, persist, {
    onReload: () => void query.refetch(),
    leaveMessage: t("leavePending"),
  });
  const saver = useSettingsConflictSaver(module, [sectionId], staged.conflict);
  const draft = staged.draft;

  if (query.error && !query.data) {
    return name ? null : <PageFailure error={query.error} onRetry={() => void query.refetch()} headingLevel={2} />;
  }
  if (!draft) return null;

  return (
    <div className="contents" {...staged.saveOn}>
      {name ? <h2 className="pt-4 type-section-title text-foreground">{name}</h2> : null}
      <NotificationModeList
        groups={draft.groups}
        editable={editable}
        onChange={(key, mode) =>
          staged.update((current) => ({
            ...current,
            groups: current.groups.map((group) => (group.key === key ? { ...group, mode } : group)),
          }))
        }
      />
      {editable && query.data ? (
        <SettingsSaveStatus
          saving={staged.saving}
          savedCount={staged.savedCount}
          error={failure(staged.error, t("notificationModes.notSaved"))}
          conflict={saver}
          conflictPending={staged.conflict && !saver}
          onRetry={staged.retry}
          onReload={staged.reload}
        />
      ) : null}
    </div>
  );
}

/**
 * Settings › Notifications: the company's email mode per group, for every module the person can set (B-002 N7).
 * People's own choices are kept and read against the new modes; the bell is never affected.
 */
export function NotificationsSettings({ section }: { section: FusionSettingsSection }) {
  const title = useSettingsSectionName()(section);
  const editable = section.access === "manage";
  const core = useNotificationDefaults("core");
  const performanceSections = useSettingsSections("performance");
  const performance = performanceSections.data?.[0];

  return (
    <SettingsPage
      title={title}
      lastChange={section.lastChange}
      setUpAt={section.setUpAt}
      viewOnly={!editable && performance?.access !== "manage"}
      loading={(!core.data && !core.error) || performanceSections.isLoading}
      skeleton={<NotificationsSkeleton />}
    >
      <ModuleNotifications module="core" name={performance ? "Core HR" : null} sectionId={section.id} editable={editable} />
      {performance ? (
        <ModuleNotifications module="performance" name="Performance" sectionId="notifications"
          editable={performance.access === "manage"} />
      ) : null}
    </SettingsPage>
  );
}
