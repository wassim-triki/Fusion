"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RequestPanel, feedbackRequestId } from "@repo/performance-ui";
import { useFusionBell } from "@repo/auth";
import { NotificationBell } from "@repo/ds/shell";

/**
 * The Fusion bell on the home. Every notification path belongs to a module app, so opening one
 * marks it read, waits for that to land, then fully navigates; a feedback request opens over the home.
 */
export function ShellNotificationBell() {
  const router = useRouter();
  const [request, setRequest] = useState<string | null>(null);
  const bell = useFusionBell((href) => window.location.assign(href));
  if (!bell.enabled) return null;

  return (
    <>
      <NotificationBell
        {...bell.props}
        onOpenSettings={() => router.push("/settings/notifications")}
        onOpenItem={(item) => {
          const notification = bell.find(item);
          if (!notification) return;
          const requestId = feedbackRequestId(notification.href);
          if (requestId) {
            void bell.markRead(notification);
            setRequest(requestId);
            return;
          }
          void bell.markRead(notification).finally(() => window.location.assign(notification.href));
        }}
      />
      <RequestPanel requestId={request} onClose={() => setRequest(null)} />
    </>
  );
}
