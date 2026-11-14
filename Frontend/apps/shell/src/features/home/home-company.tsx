"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
  createPerformanceApi,
  createPlatformApiClient,
  performanceQueryKeys,
  YEAR_NOT_UPDATED,
  type CyclePhase,
  type YearDto,
  type YearPersonDto,
  type YearStanding,
} from "@repo/api";
import { Button } from "@repo/ds";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/ds/components/ui/popover";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { usePersonPhoto } from "@repo/api/photo";
import { Bell, Check } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { HomeLink } from "./home-card";

/** The one number to act on in each phase, by the standings that make it (the Year page's nudges reach them). */
const ACT: Record<CyclePhase, YearStanding[]> = {
  Planning: ["notStarted", "drafting", "returned"],
  Execution: YEAR_NOT_UPDATED,
  Review: ["selfReview", "withManager"],
  ResultsOut: ["released"],
};

const dayOf = (iso: string) =>
  Date.UTC(
    Number(iso.slice(0, 4)),
    Number(iso.slice(5, 7)) - 1,
    Number(iso.slice(8, 10))
  ) / 86_400_000;

/** The year an administrator runs, when Performance says they do: the Year's own read, company-wide. */
function useCompanyYear(enabled: boolean) {
  const api = useMemo(
    () => createPerformanceApi(createPlatformApiClient()),
    []
  );
  const context = useQuery({
    queryKey: performanceQueryKeys.workspaceContext(null),
    queryFn: ({ signal }) => api.getWorkspaceContext(null, signal),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
  const administers = Boolean(context.data?.capabilities.administers);
  const cycleId = context.data?.selected?.id ?? null;
  const year = useQuery({
    queryKey: performanceQueryKeys.year(cycleId ?? ""),
    queryFn: ({ signal }) => api.year(cycleId!, signal),
    enabled: enabled && administers && Boolean(cycleId),
    staleTime: 60_000,
    retry: false,
  });
  return { api, year: administers ? year.data : undefined };
}

/**
 * The company on the administrator's Home (D-115): the year's day, the one number to act on with its action (the
 * number opens its people), and what's next for everyone, with the way to the Year and Insights. Never a second
 * dashboard: three figures, all live. Only for people who run the year, while it runs.
 */
export function HomeCompany({ enabled }: { enabled: boolean }) {
  const { api, year } = useCompanyYear(enabled);
  if (
    !year ||
    year.state !== "Active" ||
    !year.phase ||
    year.scope !== "Company"
  )
    return null;
  return (
    <Strip
      year={year}
      nudge={(standings) => api.nudge(year.cycleId, { standings })}
    />
  );
}

function Strip({
  year,
  nudge,
}: {
  year: YearDto;
  nudge: (standings: YearStanding[]) => Promise<{ nudged: number }>;
}) {
  const t = useTranslations("home.company");
  const locale = useLocale();
  const [nudged, setNudged] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const phase = year.phase!;
  const day = dayOf(year.today) - dayOf(year.startDate) + 1;
  const total = dayOf(year.endDate) - dayOf(year.startDate) + 1;
  const step = year.steps.find((s) => s.phase === phase);
  const groups = (step?.groups ?? []).filter((group) =>
    ACT[phase].includes(group.standing)
  );
  const count = groups.reduce((sum, group) => sum + group.count, 0);
  const people: YearPersonDto[] = groups.flatMap((group) => group.people);
  const ahead = year.steps.find((s) => s.state === "Ahead");
  const date = (iso: string) =>
    dateFormatter(
      { weekday: "short", day: "numeric", month: "short" },
      locale
    ).format(new Date(`${iso}T12:00:00`));

  const send = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setNudged((await nudge(ACT[phase])).nudged);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label={t("label")}
      className="flex flex-wrap items-center gap-x-[22px] gap-y-3 rounded-surface bg-card px-[22px] py-4"
    >
      <div className="grid gap-0.5">
        <span className="type-eyebrow uppercase text-muted-foreground">
          {t("eyebrow", { year: year.name })}
        </span>
        <span className="font-semibold text-foreground">
          {t("day", { phase: t(`phase.${phase}`), day, total })}
        </span>
      </div>
      <span aria-hidden className="w-px self-stretch bg-border" />
      {count > 0 ? (
        <div className="flex items-center gap-3">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="rounded-control-sm font-editorial text-[28px] leading-none font-medium text-foreground tabular-nums hover:text-primary-ink"
                aria-label={`${count} ${t(`act.${phase}`, { count })}`}
              >
                {count}
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="grid max-h-80 w-72 gap-2 overflow-y-auto"
            >
              <p className="type-meta text-muted-foreground">
                {t(`act.${phase}`, { count })}
              </p>
              <ul className="grid gap-1.5">
                {people.map((person) => (
                  <li
                    key={person.employeeId}
                    className="flex min-w-0 items-center gap-2"
                  >
                    <CompanyFace name={person.name} employeeId={person.employeeId} />
                    <span className="min-w-0 truncate type-body text-foreground">
                      {person.name}
                    </span>
                    {person.unitName ? (
                      <span className="ms-auto shrink-0 type-meta text-muted-foreground">
                        {person.unitName}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
              {people.length < count ? (
                <p className="type-meta text-muted-foreground">
                  {t("more", { count: count - people.length })}
                </p>
              ) : null}
            </PopoverContent>
          </Popover>
          <span className="max-w-[190px] text-[13px] leading-snug text-foreground">
            {t(`act.${phase}`, { count })}
          </span>
          {nudged !== null ? (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-success"
            >
              <Check aria-hidden className="size-4" />
              {t("nudged", { count: nudged })}
            </span>
          ) : (
            <Button
              writes
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void send()}
              title={t("nudgeTitle")}
            >
              <Bell data-icon="inline-start" aria-hidden />
              {t("nudge")}
            </Button>
          )}
          {failed ? (
            <span role="alert" className="type-meta text-destructive">
              {t("failed")}
            </span>
          ) : null}
        </div>
      ) : (
        <span className="text-[13px] text-muted-foreground">
          {t(`clear.${phase}`)}
        </span>
      )}
      <span aria-hidden className="w-px self-stretch bg-border" />
      <div className="grid gap-0.5">
        <span className="text-[13px] text-muted-foreground">{t("next")}</span>
        <span className="font-semibold text-foreground">
          {ahead
            ? t(`opens.${ahead.phase}`, { day: date(ahead.start) })
            : t("ends", { day: date(year.endDate) })}
        </span>
      </div>
      <span className="ms-auto flex items-center gap-4">
        <HomeLink href="/core/insights/performance">{t("insights")}</HomeLink>
        <HomeLink href="/performance">{t("year")}</HomeLink>
      </span>
    </section>
  );
}

/** A face in the strip's list, with their photo when they have one (B-483). */
function CompanyFace({ name, employeeId }: { name: string; employeeId: string }) {
  const photo = usePersonPhoto(employeeId);
  return <PersonAvatar name={name} photo={photo} size="xs" />;
}
