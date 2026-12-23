"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { CheckDto, CompanyImportDto } from "@repo/api";

/**
 * Whether Fusion suggests this choice (✦, filled): only where it inferred the answer (a near match, the later row, one
 * job). A plain default, like today's date for a missing start, is offered as a choice, not suggested (B-785).
 */
const DEFAULT_ONLY = new Set(["noStart", "noTitle"]);
export const suggested = (check: CheckDto, option: CheckDto["options"][number]) => option.lean && !DEFAULT_ONLY.has(check.kind);

/** What a check asks, what each choice does, and who it's about, in words. */
export function useCheckWords(data: CompanyImportDto) {
  const t = useTranslations("companyImport.check");
  const format = useFormatter();
  const day = (iso: string) => format.dateTime(new Date(`${iso}T00:00:00`), { day: "numeric", month: "short", year: "numeric" });
  const person = (key: string | null) => data.chart.people.find((item) => item.key === key);
  const unit = (key: string) => data.chart.units.find((item) => item.key === key)?.name ?? key;

  const title = (check: CheckDto): string => {
    const name = person(check.subject)?.name ?? check.title ?? "";
    switch (check.kind) {
      case "unitMissing": return check.count === 1
        ? t("unitMissing.one", { name, unit: check.title ?? "", file: check.detail ?? t("theFiles") })
        : t("unitMissing.many", { count: check.count, unit: check.title ?? "", file: check.detail ?? t("theFiles") });
      case "unitParent": return t("unitParent", { unit: check.title ?? "", value: check.detail ?? "" });
      case "managerMissing": return t("managerMissing", { name: check.title ?? "", value: check.detail ?? "" });
      case "twice": return t(`twice.${check.detail ?? "manager"}` as "twice.manager", { name: check.title ?? "" });
      case "sameJob": return t("sameJob", { titles: check.title ?? "" });
      case "managerLoop": return t("managerLoop", { names: check.title ?? "" });
      case "noStart": return check.count === 1 ? t("noStart.one", { name: check.title ?? "" }) : t("noStart.many", { count: check.count });
      case "noTitle": return check.count === 1 ? t("noTitle.one", { name: check.title ?? "" }) : t("noTitle.many", { count: check.count });
      case "notInFile": return t("notInFile", { name: check.title ?? "" });
      case "firstPersonStart": {
        const dates = { current: day(check.options.find((option) => option.key === "keep")?.label ?? ""), file: day(check.options.find((option) => option.key === "file")?.label ?? "") };
        return person(check.subject)?.you ? t("firstStart.you", dates) : t("firstStart.other", { name: check.title ?? "", ...dates });
      }
    }
  };

  const option = (check: CheckDto, key: string, text: string, from: string | null): string => {
    switch (check.kind) {
      case "firstPersonStart": return t(key === "keep" ? "option.keepStart" : "option.fileStart", { date: day(text) });
      case "unitMissing": return key === "add" ? t("option.addUnit", { name: text })
        : check.count === 1 ? t("option.putIn", { name: (person(check.subject)?.name ?? "").split(" ")[0] ?? "", unit: text }) : t("option.putThemIn", { unit: text });
      case "unitParent": return key === "root" ? t("option.underRoot", { company: data.companyName }) : t("option.under", { unit: unit(key) });
      case "managerMissing": return key === "none" ? t("option.noManager") : t("option.manager", { name: text });
      case "sameJob": return t(`option.${key === "merge" ? "merge" : "keep"}`);
      case "managerLoop": return t("option.cut", { name: text });
      case "noStart": return key === "out" ? t("option.leaveOut") : t("option.startOn", { date: day(text) });
      case "noTitle": return key === "out" ? t("option.leaveOut") : t("option.giveJob", { title: text });
      case "notInFile": return t(key === "end" ? "option.hasLeft" : "option.keepPerson");
      case "twice": return from ? t("option.fromFile", { value: text, file: from }) : text;
    }
  };

  return { title, option, person };
}
