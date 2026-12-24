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

function ActivityRowsSkeleton() {
  return ["w-3/5", "w-2/5", "w-1/2", "w-3/5", "w-1/3", "w-1/2", "w-2/5", "w-3/5"].map((width, index) => (
    <div key={index} className="flex h-[45px] items-center gap-4 border-t border-border">
      <Skeleton className="size-6 shrink-0 rounded-full" />
      <Skeleton className={`h-4 ${width}`} />
      <Skeleton className="ms-auto h-3.5 w-16" />
    </div>
  ));
}

/** Activity's own shape: the title, the company and kind filters, then the lines. */
export function ActivitySkeleton() {
  const t = useTranslations("home.activity");
  return (
    <div aria-busy className="mx-auto grid w-full max-w-[960px] content-start gap-[22px] px-10 pt-[30px] pb-14 max-sm:grid-cols-1 max-sm:px-4 max-sm:pt-6">
      <h1 className="type-moment">{t("title")}</h1>
      <section className="rounded-surface bg-card px-6 pb-[18px] max-sm:min-w-0 max-sm:px-4">
        <div className="flex h-[60px] items-center gap-2.5 max-sm:h-auto max-sm:flex-wrap max-sm:py-3">
          <Skeleton className="h-8 w-[250px]" />
          <Skeleton className="h-8 w-[430px] max-w-full" />
        </div>
        <ActivityRowsSkeleton />
      </section>
    </div>
  );
}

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
    <div className="mx-auto grid w-full max-w-[960px] content-start gap-[22px] px-10 pt-[30px] pb-14 max-sm:grid-cols-1 max-sm:px-4 max-sm:pt-6">
      <h1 className="type-moment">{t("title")}</h1>
      <section className="rounded-surface bg-card px-6 pb-[18px] max-sm:min-w-0 max-sm:px-4">
        <div className="flex h-[60px] flex-wrap items-center gap-2.5 max-sm:h-auto max-sm:py-3">
          <NativeSelect
            aria-label={t("company")}
            value={company}
            onChange={(event) => {
              setCompany(event.target.value);
              setLimit(PAGE);
            }}
            className="w-[250px] max-sm:w-full"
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
          <ActivityRowsSkeleton />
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
