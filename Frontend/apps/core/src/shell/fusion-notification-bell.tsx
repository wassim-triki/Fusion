"use client";

import { useRouter } from "next/navigation";
import { useFusionBell } from "@repo/auth";
import { NotificationBell } from "@repo/ds/shell";

const BASE_PATH = "/core";

/**
 * The Fusion bell in Core HR's top bar. Opening an entry marks it read, then navigates: inside
 * Core HR with the router, to another app with a full navigation (each app is its own MFE).
 */
export function FusionNotificationBell() {
  const router = useRouter();
  const go = (href: string, read?: Promise<unknown>) => {
    if (href === BASE_PATH || href.startsWith(`${BASE_PATH}/`)) router.push(href.slice(BASE_PATH.length) || "/");
    // A full navigation unloads the page, so let the read land first.
    else void (read ?? Promise.resolve()).finally(() => window.location.assign(href));
  };
  const bell = useFusionBell((href) => go(href));
  if (!bell.enabled) return null;

  return (
    <NotificationBell
      {...bell.props}
      onOpenSettings={() => window.location.assign("/settings/notifications")}
      onOpenItem={(item) => {
        const notification = bell.find(item);
        if (notification) go(notification.href, bell.markRead(notification));
      }}
    />
  );
}
