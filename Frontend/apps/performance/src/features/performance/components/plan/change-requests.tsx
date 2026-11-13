"use client";

import { useState } from "react";
import { Check } from "@repo/ds/icons";
import type { PlanChangeRequestDto } from "@repo/api";
import { Avatar, AvatarFallback } from "@repo/ds/components/ui/avatar";
import { Button } from "@repo/ds/components/ui/button";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { AsyncButton } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";

import { initials } from "./plan-lib";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";

export const CHANGE_REQUEST_MAX = 500;

/**
 * The owner's view of a change requested on this objective: who asked and when, the request, and Mark
 * addressed — with an optional reply — once they've dealt with it. Editing the objective is how it's fixed.
 */
export function OwnerChangeRequest({ request, reviewerName, decidedAt, canAddress, onAddress }: {
  request: PlanChangeRequestDto;
  reviewerName: string;
  decidedAt: string;
  canAddress: boolean;
  onAddress: (reply: string | null) => Promise<boolean>;
}) {
  const format = useFormat();
  const t = useTranslations("plan.OwnerChangeRequest");
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState("");
  const [pending, setPending] = useState(false);
  const addressed = request.state !== "Open";

  return (
    <div className={cn("rounded-control px-3 py-3", addressed ? "bg-inlay" : "bg-primary-tint ring-1 ring-inset ring-primary-ring")}>
      <div className="flex items-start gap-3">
        <Avatar className="size-7 shrink-0">
          <AvatarFallback hue={reviewerName} className="type-mark">{initials(reviewerName)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="type-meta text-muted-foreground">
            <span className="font-semibold text-foreground">{t("askedForAChange", { reviewerName })}</span> ·{" "}
            <time dateTime={decidedAt}>{format.date(decidedAt.slice(0, 10))}</time>
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words type-body text-foreground">{request.text}</p>
          {addressed ? (
            <p className="mt-2 flex items-start gap-1.5 type-meta text-muted-foreground">
              <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
              <span>
                <span className="font-medium text-foreground">{t("addressed")}</span>
                {request.reply ? ` · ${request.reply}` : ""}
              </span>
            </p>
          ) : null}
        </div>
        {!addressed && canAddress && !replying ? (
          <Button size="sm" variant="outline" className="shrink-0" onClick={() => setReplying(true)}>
            <Check className="size-3.5" data-icon="inline-start" /> {t("markAddressed")}
          </Button>
        ) : null}
      </div>
      {replying ? (
        <div className="mt-3 space-y-2 ps-10">
          <label className="type-meta-strong text-muted-foreground" htmlFor={`reply-${request.id}`}>
            {t("reply")} <span className="font-normal">{t("optional")}</span>
          </label>
          <Textarea
            id={`reply-${request.id}`}
            rows={2}
            maxLength={CHANGE_REQUEST_MAX}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            className="min-h-14 resize-none bg-background"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => setReplying(false)}>{t("cancel")}</Button>
            <AsyncButton
              size="sm"
              pending={pending}
              onClick={async () => {
                setPending(true);
                const done = await onAddress(reply.trim() || null);
                setPending(false);
                if (done) setReplying(false);
              }}
            >
              {t("markAddressed")}
            </AsyncButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
