"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PageFailure } from "@repo/auth";
import { Segmented } from "@repo/ds/choice";
import { Button } from "@repo/ds/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@repo/ds/components/ui/native-select";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import type { CompanyActivityKind } from "@/features/companies/api";
import { useCompanies, useCompanyActivity } from "@/features/companies/queries";
import { ActivityLine } from "./home-page";

const KINDS: ("all" | CompanyActivityKind)[] = [
  "all",
  "Handover",
  "Modules",
  "Administrators",
  "Standing",
  "Details",
];
const PAGE = 50;
const MAX = 200;

/** Everything Fusion did to and saw happen at every company, newest first, narrowed by company and kind. */
export function ActivityPage() {
  const t = useTranslations("home.activity");
  const [now] = useState(() => new Date());
  const [company, setCompany] = useState("");
  const [kind, setKind] = useState<"all" | CompanyActivityKind>("all");
  const [limit, setLimit] = useState(PAGE);
  const companies = useCompanies();
  const activity = useCompanyActivity({
    company: company || undefined,
    kind: kind === "all" ? undefined : kind,
    limit,
  });
  const byId = new Map(
    (companies.data ?? []).map((entry) => [entry.tenantId, entry])
  );

  return (
    <div className="mx-auto grid w-full max-w-[960px] content-start gap-[22px] px-10 pt-[30px] pb-14">
      <h1 className="type-moment">{t("title")}</h1>
      <section className="rounded-surface bg-card px-6 pb-[18px]">
        <div className="flex h-[60px] flex-wrap items-center gap-2.5">
          <NativeSelect
            aria-label={t("company")}
            value={company}
            onChange={(event) => {
              setCompany(event.target.value);
              setLimit(PAGE);
            }}
            className="w-[250px]"
          >
            <NativeSelectOption value="">
              {t("everyCompany")}
            </NativeSelectOption>
            {(companies.data ?? [])
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((entry) => (
                <NativeSelectOption key={entry.tenantId} value={entry.tenantId}>
                  {entry.name}
                </NativeSelectOption>
              ))}
          </NativeSelect>
          <Segmented
            tone="quiet"
            size="sm"
            label={t("kind")}
            value={kind}
            onChange={(next) => {
              setKind(next);
              setLimit(PAGE);
            }}
            options={KINDS.map((value) => ({
              value,
              label: t(`kinds.${value}`),
            }))}
          />
        </div>
        {activity.error ? (
          <PageFailure
            size="card"
            error={activity.error}
            onRetry={() => void activity.refetch()}
          />
        ) : !activity.data ? (
          Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="my-3 h-5" />
          ))
        ) : activity.data.length === 0 ? (
          <p className="border-t border-border py-2.5 type-body text-muted-foreground">
            {t("empty")}
          </p>
        ) : (
          <>
            {activity.data.map((entry, index) => (
              <ActivityLine
                key={`${entry.occurredAt}-${index}`}
                entry={entry}
                company={byId.get(entry.tenantId)}
                now={now}
              />
            ))}
            {activity.data.length >= limit && limit < MAX ? (
              <div className="border-t border-border pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setLimit((value) => Math.min(MAX, value + PAGE))
                  }
                >
                  {t("older")}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
