"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AsyncButton } from "@repo/ds/shell";
import { saveFile } from "@repo/ds/data-table";
import { Download } from "@repo/ds/icons";
import { useApis } from "../../api/use-performance";
import { reportPerformanceFailure } from "../../api/performance-failure";

/** A round's results as a spreadsheet (B-434), released or not. Fetched, since a plain link can't carry the sign-in. */
export function ExportResults({ roundId, name }: { roundId: string; name: string }) {
  const t = useTranslations("reviews.ExportResults");
  const { performance } = useApis();
  const [pending, setPending] = useState(false);
  const save = async () => {
    setPending(true);
    try {
      saveFile(await performance.exportReviewRoundResults(roundId), `${name} ${t("fileName")}.csv`);
    } catch (error) {
      reportPerformanceFailure(error, t("failed"));
    } finally {
      setPending(false);
    }
  };
  return (
    <AsyncButton variant="outline" pending={pending} onClick={() => void save()}>
      <Download className="size-4" aria-hidden />{t("label")}
    </AsyncButton>
  );
}
