"use client";

import { useLocale, useTranslations } from "next-intl";
import type { FusionWorkItem } from "@repo/api";
import { Button } from "@repo/ds";
import { Pencil } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { BandLine } from "./home-band";

/** The work item that says the viewer's self-review is open (D-160, D-184). */
export const selfReviewItem = (items: FusionWorkItem[]) => items.find((item) => item.kind === "self-assessment");

/** The work item that says the viewer's released result waits to be read and acknowledged (D-188). */
export const resultItem = (items: FusionWorkItem[]) => items.find((item) => item.kind === "acknowledge-result");

/** The band's line for the thing that is only theirs: the self-review and when it's due, or their result. */
export function OwnLead({ item }: { item: FusionWorkItem }) {
  const t = useTranslations("home");
  const locale = useLocale();
  if (item.kind === "acknowledge-result") return <BandLine>{t("result.title", { round: item.title.replace(/^.*? your /, "") })}</BandLine>;
  const due = item.dueOn ? dateFormatter({ weekday: "short", day: "numeric", month: "short" }, locale).format(new Date(`${item.dueOn}T12:00:00`)) : null;
  return <BandLine>{due ? t("selfReview.titleDue", { due }) : t("selfReview.title")}</BandLine>;
}

/** Its way in, the band's main button. */
export function OwnLeadButton({ item }: { item: FusionWorkItem }) {
  const t = useTranslations("home");
  const result = item.kind === "acknowledge-result";
  return (
    <Button asChild>
      <a href={item.href}>{result ? null : <Pencil data-icon="inline-start" aria-hidden />}{result ? t("result.read") : t("selfReview.start")}</a>
    </Button>
  );
}
