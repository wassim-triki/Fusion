"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  createPlatformApiClient,
  getFusionAttentionModule,
  type FusionAttentionModuleKey,
  type FusionNotification,
  type FusionWorkItem,
} from "@repo/api";
import { useFusionNotifications, useFusionWork, usePhotos, useReactToPraise } from "@repo/api/query";
import type { NotificationBellBadge, NotificationBellProps, NotificationBellWaiting } from "@repo/ds/shell";
import { useAuth } from "./auth-context";
import { resolveFusionAttentionModules } from "./customer-workspace-access";
import { useNotificationAlerts } from "./notification-alerts";

/** The mark a waiting work item wears, by its kind. */
function badgeOf(kind: string): NotificationBellBadge {
  if (/plan|goal|update-request/.test(kind)) return "plan";
  if (/feedback|peer-input/.test(kind)) return "feedback";
  if (kind.startsWith("one-on-one")) return "meeting";
  if (/review|assessment|acknowledge|round|check-in/.test(kind)) return "review";
  return "action";
}

/**
 * Everything the Fusion bell shows, for any app's top bar: notifications with their photos and the person's alert
 * choices, and first what waits on them, from their work, answered in the row: Approve or a work item's own one-click
 * answers post to its module; anything else opens where it's done. A notification about the same thing as a waiting
 * item isn't listed twice. Each host adds only how it opens a notification.
 */
export function useFusionBell(onOpenWork: (href: string) => void) {
  const { user } = useAuth();
  const t = useTranslations("ds.notifications.answer");
  const enabled = Boolean(user?.tenantId);
  const modules = resolveFusionAttentionModules(user);
  const notifications = useFusionNotifications(modules, { enabled });
  const work = useFusionWork(modules, { enabled });
  const { alerts } = useNotificationAlerts();
  const react = useReactToPraise();
  const client = useMemo(() => createPlatformApiClient(), []);
  // Answers given while the panel is open, said in their row; reactions given before the feed refetches.
  const [done, setDone] = useState<ReadonlyMap<string, string>>(new Map());
  const [reacted, setReacted] = useState<ReadonlyMap<string, readonly string[]>>(new Map());

  const waitingWork = work.items.filter((item) => item.waitingSince || done.has(item.id));
  const waitingHrefs = new Set(waitingWork.map((item) => item.href));
  const items = notifications.items
    .filter((item) => !waitingHrefs.has(item.href))
    .map((item) => {
      const mine = reacted.get(`${item.module}:${item.id}`);
      return mine && item.praise ? { ...item, praise: { ...item.praise, mine } } : item;
    });
  const photos = usePhotos([
    ...notifications.items.map((item) => item.actorPhotoUrl),
    ...waitingWork.map((item) => item.subject?.photoUrl ?? null),
  ]);

  const answer = async (item: FusionWorkItem, path: string, said: string) => {
    setDone((current) => new Map(current).set(item.id, said));
    try {
      await client.post(`${getFusionAttentionModule(item.module as FusionAttentionModuleKey).apiBase}${path}`, {});
      for (const notification of notifications.items.filter((candidate) => candidate.href === item.href && !candidate.readAt))
        void notifications.markRead(notification);
      notifications.refresh();
    } catch {
      setDone((current) => {
        const next = new Map(current);
        next.delete(item.id);
        return next;
      });
    }
  };

  const waiting: NotificationBellWaiting[] = waitingWork.map((item) => {
    const open = { label: item.actionLabel ?? t("open"), onClick: () => onOpenWork(item.href) };
    const buttons: NotificationBellWaiting["buttons"] = item.decision
      ? [
          {
            label: item.decision.approveLabel ?? t("approve"),
            primary: true,
            onClick: () => void answer(item, item.decision!.approvePath, item.decision!.approved?.title ?? t("done")),
          },
          { label: t("open"), onClick: open.onClick },
        ]
      : item.actions?.length
        ? item.actions.map((action) => ({
            label: action.label,
            primary: action.primary,
            onClick: () => void answer(item, action.path, action.done?.title ?? t("done")),
          }))
        : [{ ...open, primary: true }];
    // Someone asking for an update leads with who asked; the button already says "Update progress".
    const goal = item.kind === "update-request" && item.context ? notifications.items.find((candidate) => candidate.href === item.href)?.context : null;
    return {
      key: item.id,
      ...(goal ? { title: item.context!, about: goal } : { title: item.title, context: item.context }),
      quote: item.quote,
      since: item.waitingSince,
      // The button answers; the card itself leads to the page, with nothing open on it.
      onOpen: () => onOpenWork(item.kind === "update-request" && item.section ? `${item.section}?tab=you` : item.href),
      personName: item.subject?.displayName ?? null,
      personPhotoUrl: item.subject?.photoUrl ?? null,
      badge: badgeOf(item.kind),
      buttons,
      done: done.get(item.id) ?? null,
    };
  });

  const find = (item: { id: string; module: string }): FusionNotification | undefined =>
    notifications.items.find((candidate) => candidate.id === item.id && candidate.module === item.module);

  const props = {
    items,
    unreadCount: notifications.unreadCount,
    modules: notifications.modules,
    waiting,
    arrival: notifications.arrival,
    popups: alerts.popups,
    sound: alerts.sound,
    photos,
    onMarkAllRead: () => void notifications.markAllRead(),
    onMarkRead: (item) => {
      const notification = find(item);
      if (notification) void notifications.markRead(notification);
    },
    onReact: (item, reaction, add) => {
      const praise = find(item)?.praise;
      if (!praise) return;
      const key = `${item.module}:${item.id}`;
      const before = reacted.get(key) ?? praise.mine;
      setReacted((current) =>
        new Map(current).set(key, add ? [...before.filter((kind) => kind !== reaction), reaction] : before.filter((kind) => kind !== reaction)),
      );
      react.mutateAsync({ praiseId: praise.id, kind: reaction, add }).catch(() => setReacted((current) => new Map(current).set(key, before)));
    },
    onRetry: () => notifications.refresh(),
  } satisfies Omit<NotificationBellProps, "onOpenItem">;

  return { enabled, props, find, markRead: notifications.markRead };
}
