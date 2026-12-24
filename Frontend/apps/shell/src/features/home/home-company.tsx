"use client";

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
import { FIRST_YEAR_HREF } from "@repo/auth";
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
import { BandLine } from "./home-band";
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
  // A company that never had a year: its administrator's Home offers the first one.
  const none = administers && context.data?.cycles.length === 0;
  return { api, year: year.data, administers, none, pending: context.isLoading || year.isLoading };
}

/**
 * The running year everyone's Home leads with, or null when there's none; `runs` when it is the administrator's
 * company-wide read, with its one number to act on.
 */
export function useLeadYear(enabled: boolean) {
  const { api, year, administers, none, pending } = useCompanyYear(enabled);
  const running = year && year.state === "Active" && year.phase ? year : null;
  return { api, year: running, none, pending, runs: administers && running?.scope === "Company" };
}

/** Before the company's first year, the administrator's band offers it (B-756). */
export function FirstYearButton() {
  const t = useTranslations("home.company");
  return <Button asChild><a href={FIRST_YEAR_HREF}>{t("firstYear")}</a></Button>;
}

/** The year along the band's foot: its four steps as one bar, filled up to today; where it stands and what's next above it. */
export function YearFoot({ year, link }: { year: YearDto; /** Whoever runs the year opens it from here. */ link?: boolean }) {
  const t = useTranslations("home.company");
  const locale = useLocale();
  const phase = year.phase!;
  const first = dayOf(year.startDate);
  const total = dayOf(year.endDate) - first + 1;
  const day = dayOf(year.today) - first + 1;
  const starts = year.steps.map((step, index) => (index === 0 ? 0 : Math.max(0, dayOf(step.start) - first)));
  const ahead = year.steps.find((step) => step.state === "Ahead");
  // Results are still going out for whoever runs the year while a ready one waits for them to release it, and for anyone
  // else while their own, or one of their people's, isn't out (B-869).
  const waiting = phase === "ResultsOut"
    && (year.scope === "Company" ? year.nextMove !== null : year.steps.some((step) => step.phase === "Review" && step.count > 0));
  const heading = t(waiting ? "heading.goingOut" : `heading.${phase}`, { year: year.name });
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[14px] text-foreground">
        {link ? <HomeLink href="/performance">{heading}</HomeLink> : <span className="font-medium">{heading}</span>}
        {ahead ? <span>{t(`opens.${ahead.phase}`, { day: dateFormatter({ day: "numeric", month: "short" }, locale).format(new Date(`${ahead.start}T12:00:00`)) })}</span> : null}
      </div>
      <div role="img" aria-label={t("day", { phase: t(`phase.${phase}`), day, total })} className="flex h-2.5 gap-1">
        {year.steps.map((step, index) => {
          const from = starts[index]!;
          const length = Math.max(1, (starts[index + 1] ?? total) - from);
          const done = Math.min(1, Math.max(0, (day - from) / length));
          return (
            <span key={step.phase} className="min-w-2 overflow-hidden rounded-full bg-muted" style={{ flexGrow: length, flexBasis: 0 }}>
              {done > 0 ? <span className="block h-full min-w-2.5 rounded-full bg-primary" style={{ width: `${done * 100}%` }} /> : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The administrator's lead in Home's band (D-148, from D-115): the one number to act on in the year they run, opening its
 * people, with Nudge them beside the everyday action. Nobody left: the step's calm line instead.
 */
export function NudgeLead({ year, nudge, beside }: {
  year: YearDto;
  nudge: (standings: YearStanding[]) => Promise<{ nudged: number }>;
  /** The everyday actions: `true` beside Nudge them, `false` on their own. */
  beside: (second: boolean) => ReactNode;
}) {
  const t = useTranslations("home.company");
  const [nudged, setNudged] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const phase = year.phase!;
  const groups = (year.steps.find((s) => s.phase === phase)?.groups ?? []).filter((group) => ACT[phase].includes(group.standing));
  const count = groups.reduce((sum, group) => sum + group.count, 0);
  const people: YearPersonDto[] = groups.flatMap((group) => group.people);
  const act = t(`act.${phase}`, { count });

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
    <>
      {count > 0 ? (
        <BandLine>
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" aria-label={`${count} ${act}`}
                className="rounded-control-sm text-primary-ink tabular-nums underline decoration-2 underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {count}
              </button>
            </PopoverTrigger>
            <PeopleList people={people} count={count} label={act} more={(n) => t("more", { count: n })} />
          </Popover>{" "}
          {act}
        </BandLine>
      ) : (
        <BandLine>{t(`clear.${phase}`)}</BandLine>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {count === 0 ? null : nudged !== null ? (
          <span role="status" className="me-2 inline-flex items-center gap-1.5 text-[14px] font-semibold text-success">
            <Check aria-hidden className="size-4" />
            {t("nudged", { count: nudged })}
          </span>
        ) : (
          <Button writes disabled={busy} onClick={() => void send()} title={t("nudgeTitle")}>
            <Bell data-icon="inline-start" aria-hidden />
            {t("nudge")}
          </Button>
        )}
        {beside(count > 0)}
        {failed ? <span role="alert" className="basis-full type-meta text-destructive">{t("failed")}</span> : null}
      </div>
    </>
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

/** A face in the list, with their photo when they have one (B-483). */
function CompanyFace({ name, employeeId }: { name: string; employeeId: string }) {
  const photo = usePersonPhoto(employeeId);
  return <PersonAvatar name={name} photo={photo} size="xs" />;
}
