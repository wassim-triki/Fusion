"use client";

import { useState } from "react";
import { Bell, Clapping, MessageSquare, Volume2 } from "@repo/ds/icons";
import { useLocale, useTranslations } from "next-intl";
import { ApiError, type FusionSettingsModuleKey, type NotificationGroupKey } from "@repo/api";
import { useNotificationPreferences, useUpdateNotificationPreferences } from "@repo/api/query";
import { useNotificationAlerts, type NotificationAlerts, PageFailure } from "@repo/auth";
import { Button, cn, Switch } from "@repo/ds";
import {
  FUSION_MODULE_ICONS,
  NotificationEmailChoice,
  NotificationTopic,
  playChime,
  SettingsBlock,
  SettingsPage,
  SettingsSaved,
  useNotificationGroupName,
} from "@repo/ds/shell";

/**
 * How a new notification shows up while Fusion is open: a pop-up, and a chime with it, beside a small screen that
 * plays what the person picked. Both live on the account, so they follow the person to every device; each saves
 * the moment it changes.
 */
function Alerts({ onSaved, onFailed }: { onSaved: () => void; onFailed: () => void }) {
  const t = useTranslations("settings.notifications.alerts");
  const { alerts, save, saving } = useNotificationAlerts();
  const [played, setPlayed] = useState(0);
  const play = (next: NotificationAlerts) => {
    setPlayed((count) => count + 1);
    if (next.sound) playChime();
  };
  const change = (next: Partial<NotificationAlerts>) => {
    play({ ...alerts, ...next });
    save(next).then(onSaved, onFailed);
  };
  return (
    <SettingsBlock title={t("title")}>
      <div className="grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className="grid gap-3">
          <label className="flex items-center gap-3">
            <span aria-hidden className="grid size-8 place-items-center rounded-detail bg-kind-goal/15 text-kind-goal">
              <MessageSquare className="size-4" />
            </span>
            <span className="flex-1 type-label font-semibold text-foreground">{t("popups")}</span>
            <Switch aria-label={t("popups")} checked={alerts.popups} disabled={saving} onCheckedChange={(popups) => change({ popups })} />
          </label>
          <div className="flex items-center gap-3">
            <span aria-hidden className="grid size-8 place-items-center rounded-detail bg-kind-meeting/15 text-kind-meeting">
              <Volume2 className="size-4" />
            </span>
            <span className="flex-1 type-label font-semibold text-foreground">{t("sound")}</span>
            <Button variant="ghost" size="sm" disabled={!alerts.sound} onClick={() => play(alerts)}>
              {t("play")}
            </Button>
            <Switch aria-label={t("sound")} checked={alerts.sound} disabled={saving} onCheckedChange={(sound) => change({ sound })} />
          </div>
        </div>
        <div aria-hidden className="relative h-36 overflow-hidden rounded-surface bg-background ring-1 ring-border ring-inset">
          <span className="absolute end-3 top-3 grid size-8 place-items-center text-muted-foreground">
            <Bell key={played} className={cn("size-4 origin-[50%_8%]", played > 0 && "animate-bell-swing")} />
          </span>
          {alerts.popups ? (
            <span
              key={played}
              className="absolute end-3 bottom-3 flex w-60 animate-in items-center gap-2.5 rounded-surface bg-popover p-2.5 shadow-overlay fade-in-0 slide-in-from-bottom-3 duration-(--duration-reveal)"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-kind-praise/15 text-kind-praise">
                <Clapping className="size-3.5" />
              </span>
              <span className="type-meta text-foreground">{t("sample")}</span>
            </span>
          ) : (
            <span className="absolute inset-0 grid place-items-center type-meta text-muted-foreground">{t("bellOnly")}</span>
          )}
        </div>
      </div>
    </SettingsBlock>
  );
}

/** The modules that tell people things, in the order the screen lists them. */
const MODULES: { key: FusionSettingsModuleKey; label: string }[] = [
  { key: "performance", label: "Performance" },
  { key: "core", label: "Core HR" },
];

/** One module's groups: what it tells the person, always in Fusion, and by email per group. */
function ModuleNotifications({
  module,
  label,
  preferences,
  onSaved,
}: {
  module: FusionSettingsModuleKey;
  label: string;
  preferences: ReturnType<typeof useNotificationPreferences>;
  onSaved: () => void;
}) {
  const t = useTranslations("settings.notifications");
  const groupName = useNotificationGroupName();
  const update = useUpdateNotificationPreferences(module);
  const [failed, setFailed] = useState(false);
  const data = preferences.data;
  if (!data) return null;

  const changeEmail = (key: NotificationGroupKey, email: boolean) => {
    const emailOff = data.groups
      .filter((group) => !group.locked && (group.key === key ? !email : !group.email))
      .map((group) => group.key);
    setFailed(false);
    update.mutate(
      { expectedVersion: data.version, emailOff },
      {
        onSuccess: onSaved,
        onError: () => {
          setFailed(true);
          void preferences.refetch();
        },
      },
    );
  };

  const Icon = FUSION_MODULE_ICONS[module];
  return (
    <SettingsBlock
      title={
        <span className="flex items-center gap-2.5">
          <span className="grid size-7 place-items-center rounded-detail bg-primary-tint text-primary-ink">
            {Icon ? <Icon aria-hidden className="size-4" /> : null}
          </span>
          {label}
        </span>
      }
    >
      {failed ? (
        <p role="alert" className="type-meta text-destructive">
          {t("notSaved")}
        </p>
      ) : null}
      <ul className="-mt-2">
        {data.groups.map((group) => {
          const name = groupName(group.key, group.label);
          return (
            <NotificationTopic
              key={group.key}
              groupKey={group.key}
              name={name}
              choice={
                <NotificationEmailChoice
                  name={name}
                  email={group.email}
                  locked={group.locked}
                  disabled={update.isPending}
                  onChange={(email) => changeEmail(group.key, email)}
                />
              }
            />
          );
        })}
      </ul>
    </SettingsBlock>
  );
}

const isUnavailable = (error: unknown) => error instanceof ApiError && error.status === 403;

/**
 * Settings › Notifications (B-808): pop-ups and their chime with a preview, then each module's topics, each with one
 * notification of its kind and the person's choice: Fusion only, or Fusion and email. A module that tells the person
 * nothing (403) shows no block; a topic the company always emails shows a lock. Each choice saves the moment it changes.
 */
export function Notifications() {
  const t = useTranslations("settings.notifications");
  const locale = useLocale();
  const performance = useNotificationPreferences("performance");
  const core = useNotificationPreferences("core");
  const byModule = { performance, core };
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [alertsFailed, setAlertsFailed] = useState(false);
  const saved = () => {
    setAlertsFailed(false);
    setSavedAt(Date.now());
  };

  const queries = MODULES.map((module) => byModule[module.key]);
  const broken = queries.find((query) => query.isError && !isUnavailable(query.error));
  if (broken) {
    return (
      <div lang={locale} className="contents">
        <SettingsPage title={t("title")}>
          <PageFailure error={broken.error} onRetry={() => void broken.refetch()} headingLevel={2} />
        </SettingsPage>
      </div>
    );
  }

  const loading = queries.some((query) => query.isPending && !isUnavailable(query.error));
  const none = queries.every((query) => isUnavailable(query.error) || !query.data);
  const emailAddress = queries.map((query) => query.data?.emailAddress).find(Boolean);
  return (
    <div lang={locale} className="contents">
      <SettingsPage title={t("title")} loading={loading} aside={<SettingsSaved at={savedAt} />}>
        {emailAddress ? (
          <p className="-mt-6 type-meta text-muted-foreground">
            {t.rich("emailGoesTo", {
              address: emailAddress,
              b: (chunks) => <span className="font-semibold text-foreground">{chunks}</span>,
            })}
          </p>
        ) : null}
        {alertsFailed ? (
          <p role="alert" className="type-meta text-destructive">
            {t("notSaved")}
          </p>
        ) : null}
        <Alerts onSaved={saved} onFailed={() => setAlertsFailed(true)} />
        {none ? <p className="type-body-secondary text-muted-foreground">{t("none")}</p> : null}
        {MODULES.map((module) => (
          <ModuleNotifications
            key={module.key}
            module={module.key}
            label={module.label}
            preferences={byModule[module.key]}
            onSaved={saved}
          />
        ))}
      </SettingsPage>
    </div>
  );
}
