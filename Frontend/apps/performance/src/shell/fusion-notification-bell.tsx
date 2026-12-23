"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RequestPanel, feedbackRequestId } from "@repo/performance-ui";
import { useFusionBell } from "@repo/auth";
import { NotificationBell } from "@repo/ds/shell";

const BASE_PATH = "/performance";

/**
 * The Fusion bell in Performance's top bar. Opening an entry marks it read, then navigates: inside
 * Performance with the router, to another app with a full navigation (each app is its own MFE).
 */
export function FusionNotificationBell() {
  const router = useRouter();
  const [request, setRequest] = useState<string | null>(null);
  const go = (href: string, read?: Promise<unknown>) => {
    // A feedback request opens over the screen you're on.
    const requestId = feedbackRequestId(href);
    if (requestId) return setRequest(requestId);
    if (href === BASE_PATH || href.startsWith(`${BASE_PATH}/`)) {
      router.push(href.slice(BASE_PATH.length) || "/");
      // The router changes the hash without a hashchange event; pages that land on an item listen for one.
      if (href.includes("#")) setTimeout(() => window.dispatchEvent(new HashChangeEvent("hashchange")), 0);
    } else {
      // A full navigation unloads the page, so let the read land first.
      void (read ?? Promise.resolve()).finally(() => window.location.assign(href));
    }
  };
  const bell = useFusionBell((href) => go(href));
  if (!bell.enabled) return null;

  return (
    <>
      <NotificationBell
        {...bell.props}
        onOpenSettings={() => window.location.assign("/settings/notifications")}
        onOpenItem={(item) => {
          const notification = bell.find(item);
          if (notification) go(notification.href, bell.markRead(notification));
        }}
      />
      <RequestPanel requestId={request} onClose={() => setRequest(null)} />
    </>
  );
}
