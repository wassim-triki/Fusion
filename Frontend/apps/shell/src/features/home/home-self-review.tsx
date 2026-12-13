"use client";

import { useLocale, useTranslations } from "next-intl";
import type { FusionWorkItem } from "@repo/api";
import { usePhoto } from "@repo/api/query";
import { Button, PersonAvatar } from "@repo/ds";
import { Pencil } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { firstName } from "./welcome-model";

/** The work item that says the viewer's self-review is open (D-160, D-184). */
export const selfReviewItem = (items: FusionWorkItem[]) => items.find((item) => item.kind === "self-assessment");

/** The band's lead the day the round opens (D-184): the self-review, when it's due, who reads it next, and the way in. */
export function SelfReviewLead({ item, managerName }: { item: FusionWorkItem; managerName: string | null | undefined }) {
  const t = useTranslations("home.selfReview");
  const locale = useLocale();
  const due = item.dueOn ? dateFormatter({ weekday: "short", day: "numeric", month: "short" }, locale).format(new Date(`${item.dueOn}T12:00:00`)) : null;
  const manager = managerName ? firstName(managerName) : null;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-inset bg-inlay py-[18px] ps-[22px] pe-[18px]">
      <Pencil aria-hidden className="size-[18px] shrink-0 text-primary-ink" />
      <div className="grid min-w-0 flex-1 gap-1">
        <p className="font-editorial text-2xl leading-tight text-foreground">{t("title")}</p>
        <p className="type-label font-semibold text-foreground">{[due ? t("due", { due }) : null, manager ? t("after", { manager }) : null].filter(Boolean).join(" ")}</p>
      </div>
      <Button asChild>
        <a href={item.href}>{t("start")}</a>
      </Button>
    </div>
  );
}

/** The work item that says the viewer's released result waits to be read and acknowledged (D-188). */
export const resultItem = (items: FusionWorkItem[]) => items.find((item) => item.kind === "acknowledge-result");

/** The band's lead on results day (D-188): the manager's face, that the review is out, and the way in. */
export function ResultLead({ item, manager }: { item: FusionWorkItem; manager: { displayName: string; photoUrl: string | null } | null | undefined }) {
  const t = useTranslations("home.result");
  const photo = usePhoto(manager?.photoUrl ?? null);
  const round = item.title.replace(/^.*? your /, "");
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-inset bg-inlay py-[18px] ps-[22px] pe-[18px]">
      {manager ? <PersonAvatar name={manager.displayName} photo={photo} size="md" /> : null}
      <div className="grid min-w-0 flex-1 gap-1">
        <p className="font-editorial text-2xl leading-tight text-foreground">{t("title", { round })}</p>
        {manager ? <p className="type-label font-semibold text-foreground">{t("from", { manager: firstName(manager.displayName) })}</p> : null}
      </div>
      <Button asChild>
        <a href={item.href}>{t("read")}</a>
      </Button>
    </div>
  );
}
