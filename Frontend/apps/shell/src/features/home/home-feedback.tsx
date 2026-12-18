"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, cn } from "@repo/ds";
import { MessageSquare } from "@repo/ds/icons";
import { RequestPanel, feedbackRequestId } from "@repo/performance-ui";

export { feedbackRequestId };

/** Answer, opening the request over Home; answering clears the row. */
export function AnswerFeedbackButton({
  requestId,
  quiet = false,
}: {
  requestId: string;
  quiet?: boolean;
}) {
  const t = useTranslations("home.row");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size="sm"
        variant={quiet ? "secondary" : "default"}
        className={cn(quiet && "bg-inlay")}
        onClick={() => setOpen(true)}
      >
        <MessageSquare data-icon="inline-start" aria-hidden />
        {t("answer")}
      </Button>
      <RequestPanel
        requestId={open ? requestId : null}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
