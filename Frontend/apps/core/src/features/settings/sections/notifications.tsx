"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import type { FusionSettingsModuleKey, FusionSettingsSection, NotificationDefaults } from "@repo/api";
import {
  useNotificationDefaults,
  useSettingsConflictSaver,
  useSettingsSections,
  useUpdateNotificationDefaults,
  usePhotos,
} from "@repo/api/query";
import { useStagedSettings } from "@repo/api/react";
import {
  NotificationModeChoice,
  NotificationTopic,
  NotificationTurnedOff,
  SettingsBlock,
  SettingsPage,
  SettingsSaveStatus,
  useNotificationGroupName,
  useSettingsSectionName,
  type NotificationModeValue,
} from "@repo/ds/shell";
import { PageFailure } from "@repo/auth";
import { useSaveFailure } from "../say";
import { NotificationsSkeleton } from "../section-skeletons";

/** One module's groups as table rows, saved through that module, which checks the write itself. */
function ModuleRows({ module, name, sectionId, editable }: {
  module: FusionSettingsModuleKey;
  name: string;
  sectionId: string;
  editable: boolean;
}) {
  const t = useTranslations("ds.settings");
  const groupName = useNotificationGroupName();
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
  const photos = usePhotos(query.data?.groups.flatMap((group) => (group.turnedOffPeople ?? []).map((person) => person.photoUrl)) ?? []);

  if (query.error && !query.data) {
    return module === "core" ? <PageFailure error={query.error} onRetry={() => void query.refetch()} headingLevel={2} /> : null;
  }
  if (!draft) return null;

  const set = (key: string, mode: NotificationModeValue) =>
    staged.update((current) => ({ ...current, groups: current.groups.map((group) => (group.key === key ? { ...group, mode } : group)) }));

  return (
    <SettingsBlock title={name}>
      <ul {...staged.saveOn} className="-mt-2">
        {draft.groups.map((group) => {
          const label = groupName(group.key, group.label);
          return (
            <NotificationTopic
              key={group.key}
              groupKey={group.key}
              name={label}
              choice={<NotificationModeChoice name={label} mode={group.mode} disabled={!editable} onChange={(mode) => set(group.key, mode)} />}
              aside={
                group.mode === "on" ? (
                  <NotificationTurnedOff count={group.turnedOff ?? 0} people={group.turnedOffPeople ?? []} photos={photos} />
                ) : null
              }
            />
          );
        })}
      </ul>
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
    </SettingsBlock>
  );
}

/**
 * Settings › Notifications (B-805, B-808): every topic is in Fusion; per topic, the company picks Fusion only, email
 * that people choose, or always email, beside one notification of the kind and who turned its email off.
 * People's own choices are kept and read against the new modes.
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
      wide
      loading={(!core.data && !core.error) || performanceSections.isLoading}
      skeleton={<NotificationsSkeleton />}
    >
      <ModuleRows module="core" name="Core HR" sectionId={section.id} editable={editable} />
      {performance ? (
        <ModuleRows module="performance" name="Performance" sectionId="notifications" editable={performance.access === "manage"} />
      ) : null}
    </SettingsPage>
  );
}
