"use client";
import { cn } from "@repo/ds";

import { useMemo, useState, type ReactNode } from "react";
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
export function useCompanyYear(enabled: boolean) {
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
    enabled: enabled && Boolean(cycleId),
    staleTime: 60_000,
    retry: false,
  });
  return { api, year: year.data, administers };
}

/**
 * The running year everyone's Home leads with, or null when there's none; `runs` when it is the administrator's
 * company-wide read, with its one number to act on.
 */
export function useLeadYear(enabled: boolean) {
  const { api, year, administers } = useCompanyYear(enabled);
  const running = year && year.state === "Active" && year.phase ? year : null;
  return { api, year: running, runs: administers && running?.scope === "Company" };
}

const pct = (value: number) => `${Math.min(100, Math.max(0, value * 100))}%`;

/**
 * The administrator's lead in Home's band (D-148, from D-115): the year as one line from its first day to its last, today
 * marked with its day, the step behind and the one ahead named under it; then the one number to act on with its people's
 * faces and Nudge them (the number opens its people). Everyone done: the step's calm line instead.
 */
export function HomeYearLead({
  year,
  nudge,
  children,
}: {
  year: YearDto;
  /** The administrator's: the one number to act on and Nudge them. Without it, `children` sits under the line. */
  nudge?: (standings: YearStanding[]) => Promise<{ nudged: number }>;
  children?: ReactNode;
}) {
  const t = useTranslations("home.company");
  const locale = useLocale();
  const [nudged, setNudged] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const phase = year.phase!;
  const first = dayOf(year.startDate);
  const total = dayOf(year.endDate) - first + 1;
  const day = dayOf(year.today) - first + 1;
  const at = (iso: string) => (dayOf(iso) - first) / total;
  // Near either end, today takes that end's place instead of writing over its date.
  const nearStart = day / total < 0.08;
  const nearEnd = day / total > 0.92;
  const groups = (year.steps.find((s) => s.phase === phase)?.groups ?? []).filter((group) => ACT[phase].includes(group.standing));
  const count = groups.reduce((sum, group) => sum + group.count, 0);
  const people: YearPersonDto[] = groups.flatMap((group) => group.people);
  // What's behind is named where it began, unless that's under today's marker, where the heading already says it.
  const last = year.steps.filter((s) => s.state === "Done").at(-1);
  const behind = last && day / total - at(last.start) > 0.15 ? last : undefined;
  const ahead = year.steps.find((s) => s.state === "Ahead");
  const short = (iso: string) => dateFormatter({ day: "numeric", month: "short" }, locale).format(new Date(`${iso}T12:00:00`));

  const send = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setNudged((await nudge!(ACT[phase])).nudged);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-[18px]">
      <div className="flex items-center gap-2.5">
        <span className="text-[15px] font-medium text-foreground">{t(`heading.${phase}`, { year: year.name })}</span>
        {nudge ? <span className="ms-auto"><HomeLink href="/performance">{t("year")}</HomeLink></span> : null}
      </div>
      <div className="relative h-[54px]" role="img" aria-label={t("day", { phase: t(`phase.${phase}`), day, total })}>
        <span className="absolute inset-x-0 top-[22px] h-2 overflow-hidden rounded-full bg-muted">
          <span className="absolute inset-y-0 start-0 bg-[color-mix(in_oklab,var(--foreground)_55%,var(--muted))]" style={{ width: pct(day / total) }} />
        </span>
        <span className="absolute top-3 h-7 w-0.5 -translate-x-1/2 rounded-full bg-primary rtl:translate-x-1/2" style={{ insetInlineStart: pct(day / total) }} />
        {nearStart ? null : <span className="absolute -top-1 start-0 text-[11.5px] text-muted-foreground">{short(year.startDate)}</span>}
        <span
          className={cn("absolute -top-1 text-[11.5px] font-semibold whitespace-nowrap text-primary-ink", nearStart ? "start-0" : nearEnd ? "end-0" : "-translate-x-1/2 rtl:translate-x-1/2")}
          style={nearStart || nearEnd ? undefined : { insetInlineStart: pct(day / total) }}
        >
          {t("today", { day })}
        </span>
        {nearEnd ? null : <span className="absolute -top-1 end-0 text-[11.5px] text-muted-foreground">{short(year.endDate)}</span>}
        {behind ? (
          <span className="absolute top-9 max-w-[45%] truncate text-[11.5px] text-muted-foreground" style={{ insetInlineStart: pct(Math.max(0.04, at(behind.start))) }}>
            {t(`done.${behind.phase}`)}
          </span>
        ) : null}
        {ahead ? (
          <span className="absolute top-9 -translate-x-1/2 text-[11.5px] whitespace-nowrap text-muted-foreground rtl:translate-x-1/2" style={{ insetInlineStart: pct(Math.min(0.88, at(ahead.start))) }}>
            {t(`opens.${ahead.phase}`, { day: short(ahead.start) })}
          </span>
        ) : null}
      </div>
      {!nudge ? children : count > 0 ? (
        <div className="flex flex-wrap items-center gap-4 rounded-inset bg-inlay px-[18px] py-4">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="rounded-control-sm font-editorial text-[40px] leading-none font-medium text-foreground tabular-nums hover:text-primary-ink"
                aria-label={`${count} ${t(`act.${phase}`, { count })}`}
              >
                {count}
              </button>
            </PopoverTrigger>
            <PeopleList people={people} count={count} label={t(`act.${phase}`, { count })} more={(n) => t("more", { count: n })} />
          </Popover>
          <div className="grid min-w-0 flex-1 gap-1.5">
            <span className="text-[14.5px] font-medium text-foreground">{t(`act.${phase}`, { count })}</span>
            <span className="flex -space-x-1.5 rtl:space-x-reverse">
              {people.slice(0, 6).map((person) => (
                <span key={person.employeeId} className="rounded-full ring-2 ring-inlay">
                  <CompanyFace name={person.name} employeeId={person.employeeId} size="sm" className="border-foreground/20 bg-muted" />
                </span>
              ))}
            </span>
          </div>
          {nudged !== null ? (
            <span role="status" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-success">
              <Check aria-hidden className="size-4" />
              {t("nudged", { count: nudged })}
            </span>
          ) : (
            <Button writes size="sm" disabled={busy} onClick={() => void send()} title={t("nudgeTitle")}>
              <Bell data-icon="inline-start" aria-hidden />
              {t("nudge")}
            </Button>
          )}
          {failed ? <span role="alert" className="basis-full type-meta text-destructive">{t("failed")}</span> : null}
        </div>
      ) : (
        <p className="flex items-center gap-2 rounded-inset bg-inlay px-[18px] py-4 text-[14.5px] font-medium text-foreground">
          <Check aria-hidden className="size-4 text-success" />
          {t(`clear.${phase}`)}
        </p>
      )}
    </div>
  );
}

function PeopleList({ people, count, label, more }: { people: YearPersonDto[]; count: number; label: string; more: (count: number) => string }) {
  return (
    <PopoverContent align="start" className="grid max-h-80 w-72 gap-2 overflow-y-auto">
      <p className="type-meta text-muted-foreground">{label}</p>
      <ul className="grid gap-1.5">
        {people.map((person) => (
          <li key={person.employeeId} className="flex min-w-0 items-center gap-2">
            <CompanyFace name={person.name} employeeId={person.employeeId} />
            <span className="min-w-0 truncate type-body text-foreground">{person.name}</span>
            {person.unitName ? <span className="ms-auto shrink-0 type-meta text-muted-foreground">{person.unitName}</span> : null}
          </li>
        ))}
      </ul>
      {people.length < count ? <p className="type-meta text-muted-foreground">{more(count - people.length)}</p> : null}
    </PopoverContent>
  );
}

/** A face in the lead, with their photo when they have one (B-483). */
function CompanyFace({ name, employeeId, size = "xs", className }: { name: string; employeeId: string; size?: "xs" | "sm"; className?: string }) {
  const photo = usePersonPhoto(employeeId);
  return <PersonAvatar name={name} photo={photo} size={size} className={className} />;
}
