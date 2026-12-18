"use client";

import { useCallback, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { ReportDefinition, ReportFieldDto } from "@repo/api";
import { formatDateParts } from "@repo/ds/lib/dates";

const PERFORMANCE = new Set(["rating", "review"]);
export const isPerformanceField = (key: string) => PERFORMANCE.has(key);

/** Numbers, shares and field names in the viewer's language. */
export function useReportWords(fields: ReportFieldDto[] = []) {
  const t = useTranslations("reports");
  const locale = useLocale();
  return useMemo(() => {
    const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    const field = (key: string) => {
      const known = fields.find((f) => f.key === key);
      if (key.startsWith("field:") || isPerformanceField(key)) return known?.label ?? key.replace(/^field:/, "");
      // The server names this one with the company's own word for its top level.
      if (key === "division" && known) return t(`field.${known.label.toLowerCase() as "division"}`);
      return t(`field.${key as "name"}`);
    };
    return {
      number: (value: number) => decimal.format(value),
      decimal: (value: number) => decimal.format(value),
      percent: (value: number) => `${decimal.format(value)}%`,
      field,
    };
  }, [fields, locale, t]);
}

/**
 * A period's words: on an axis short ("2025", "Mar 2025", "Q1 2025"), in a sentence its full name. A report on a
 * date is named by its day.
 */
export function usePeriodLabel() {
  const locale = useLocale();
  return useCallback(
    (period: { to: string }, interval: ReportDefinition["interval"], mode: ReportDefinition["mode"], style: "axis" | "name") => {
      if (mode === "date") return formatDateParts(period.to, { day: "numeric", month: "short", year: "numeric" }, "–", locale);
      const year = period.to.slice(0, 4);
      if (interval === "year") return year;
      if (interval === "quarter") return `Q${Math.floor((Number(period.to.slice(5, 7)) - 1) / 3) + 1} ${year}`;
      return formatDateParts(period.to, { month: style === "axis" ? "short" : "long", year: "numeric" }, "–", locale);
    },
    [locale]
  );
}
