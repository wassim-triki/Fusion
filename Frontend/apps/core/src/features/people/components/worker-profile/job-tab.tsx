"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import type { PeopleChangeFieldDto, PeopleJobHistoryRowDto, PeopleTimelineEventDto } from "@repo/api";
import { Button, Skeleton, cn } from "@repo/ds";
import { Section } from "@repo/ds/shell";
import {
  DataTable,
  DataTableCellEmpty,
  createDataTableColumnHelper,
  useDataTable,
} from "@repo/ds/data-table";
import { ArrowRight, Briefcase, CalendarDays, IdCard, LogOut, MapPin, Plus, RefreshCw, Sun, UserRoundPlus, Users, type IconComponent } from "@repo/ds/icons";
import { Monogram, useWorkforceDate } from "../workforce-ui";
import { useTenure } from "./worker-profile";
import { formatEmploymentType, type WorkerProfileView } from "./worker-profile-view";
import { useSay } from "@repo/ds/lib/say";

export interface JobHistoryState {
  rows: PeopleJobHistoryRowDto[] | undefined;
  isLoading: boolean;
  failed: boolean;
  retry: () => void;
}

/**
 * The Job tab: employment figures, then the job's record (Job information for HR and the branch manager), the
 * dotted lines and what is coming up, then the change history.
 */
export function JobTab({
  view,
  jobHistory,
  timeline,
  dottedLines,
  comingUp,
  onSchedule,
}: {
  view: WorkerProfileView;
  /** Undefined when the viewer may not read job history (the person themselves). */
  jobHistory?: JobHistoryState;
  /** Undefined when the viewer may not read the history. */
  timeline?: { events: PeopleTimelineEventDto[]; isLoading: boolean };
  dottedLines?: ReactNode;
  /** Undefined hides the section; an empty list shows "Nothing scheduled". */
  comingUp?: ReactNode[];
  /** Offered on an empty Coming up. */
  onSchedule?: () => void;
}) {
  const t = useTranslations("profile.job");
  return (
    <div className="space-y-5">
      <TheJob
        view={view}
        rows={jobHistory?.rows}
        records={jobHistory ? (
          <div className="mt-6 border-t border-border pt-5">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h3 className="type-label font-semibold text-foreground">{t("information")}</h3>
              {jobHistory.rows ? <span className="type-meta text-muted-foreground">{t("records", { count: jobHistory.rows.length })}</span> : null}
            </div>
            {jobHistory.failed ? (
              <div className="flex items-center justify-between gap-4 rounded-surface border border-dashed px-5 py-4">
                <p className="type-body text-muted-foreground">{t("historyFailed")}</p>
                <Button variant="ghost" size="sm" onClick={jobHistory.retry}>
                  <RefreshCw className="size-4" aria-hidden /> {t("retry")}
                </Button>
              </div>
            ) : (
              <JobInformation rows={jobHistory.rows} isLoading={jobHistory.isLoading} />
            )}
          </div>
        ) : null}
      />
      <div className="grid items-start gap-5">
        {timeline && (timeline.isLoading || timeline.events.length > 0) ? (
          <JobSection title={t("history")}>
            {timeline.isLoading && timeline.events.length === 0 ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-2/3" />
              </div>
            ) : (
              <ProfileTimeline events={timeline.events} />
            )}
          </JobSection>
        ) : null}
      </div>


      {dottedLines ? <JobSection title={t("dottedLines")}>{dottedLines}</JobSection> : null}

      {comingUp ? (
        <JobSection title={t("comingUp")}>
          {comingUp.length > 0 ? (
            <div className="grid gap-2.5">{comingUp}</div>
          ) : (
            <div className="flex min-h-14 items-center justify-between gap-4 rounded-surface border border-dashed px-5 py-3">
              <p className="type-body text-muted-foreground">{t("nothingScheduled")}</p>
              {onSchedule ? (
                <Button variant="ghost" size="sm" onClick={onSchedule}>
                  <Plus className="size-4" aria-hidden /> {t("schedule")}
                </Button>
              ) : null}
            </div>
          )}
        </JobSection>
      ) : null}

    </div>
  );
}

function JobSection({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <Section title={title} meta={aside}>
      {children}
    </Section>
  );
}

export interface JobFact {
  label: string;
  value: string | null | undefined;
  icon: IconComponent;
  /** A person's fact (the manager) leads with their face and opens their page. */
  person?: { name: string; href: string; photoUrl?: string | null };
}

/**
 * Facts about someone's job in the band's glance grammar: a mark in the company colour (or the person's face), the
 * label over the value. Values wrap; a long job title or team name is never cut.
 */
export function JobFacts({ facts, columns = 2 }: { facts: JobFact[]; columns?: 2 | 3 | "row" }) {
  const shown = facts.filter((fact) => Boolean(fact.value));
  return (
    <dl className={cn("grid gap-x-8 gap-y-5", columns === "row" ? "gap-x-6 sm:grid-cols-2 lg:auto-cols-fr lg:grid-flow-col" : columns === 3 ? "sm:grid-cols-2 xl:grid-cols-3" : "sm:grid-cols-2")}>
      {shown.map(({ label, value, icon: Icon, person }) => (
        <div key={label} className="flex min-w-0 items-center gap-3">
          {person ? (
            <Monogram name={person.name} photoUrl={person.photoUrl} size="md" className="shrink-0" />
          ) : (
            <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-tint text-primary-ink">
              <Icon className="size-4" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <dt className="type-meta text-muted-foreground">{label}</dt>
            <dd className="break-words type-label text-foreground">
              {person ? (
                <Link href={person.href} className="underline-offset-4 outline-none hover:underline focus-visible:rounded-control focus-visible:ring-2 focus-visible:ring-ring">
                  {value}
                </Link>
              ) : (
                value
              )}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

/**
 * The job (D-144): its title big, in the serif, with its family and level under it, then three facts: the unit, the
 * place and who they report to.
 */
function TheJob({ view, rows, records }: { view: WorkerProfileView; rows?: PeopleJobHistoryRowDto[]; records?: ReactNode }) {
  const t = useTranslations("profile.job");
  const say = useSay("profile");
  const workforceDate = useWorkforceDate();
  const tenureOf = useTenure();
  const facts: JobFact[] = [
    { label: t("unit"), value: view.orgUnitName, icon: Users },
    { label: t("location"), value: view.workLocation, icon: MapPin },
    {
      label: t("reportsTo"),
      value: view.manager?.name,
      icon: Users,
      person: view.manager ? { name: view.manager.name, href: view.manager.href, photoUrl: view.manager.photoUrl } : undefined,
    },
    { label: t("started"), value: view.employmentStart ? workforceDate(view.employmentStart, { month: "short" }) : null, icon: CalendarDays },
    { label: t("type"), value: view.employmentType ? formatEmploymentType(view.employmentType, { say }) : null, icon: Briefcase },
    { label: t("employeeNumber"), value: view.employeeNumber, icon: IdCard },
  ];
  // Time with the company, in the job and in the unit: one figure when they are the same, three when they differ.
  const inJob = rows?.length ? sinceOf(rows, (row, current) => row.jobTitle === current.jobTitle) : view.assignmentEffectiveFrom;
  const inUnit = rows?.length ? sinceOf(rows, (row, current) => row.orgUnitId === current.orgUnitId) : null;
  const company = tenureOf(view.employmentStart);
  const job = tenureOf(inJob);
  const unit = tenureOf(inUnit);
  const tenures = !company ? [] : (job ?? company) === company && (unit ?? company) === company
    ? [{ key: "all", value: company, label: t("withCompany") }]
    : [
        { key: "company", value: company, label: t("company") },
        ...(job ? [{ key: "job", value: job, label: t("thisJob") }] : []),
        ...(unit ? [{ key: "unit", value: unit, label: t("thisUnit") }] : []),
      ];
  const kind = [view.jobFamily, view.jobLevel].filter(Boolean).join(" · ");
  if (!view.jobTitle && !facts.some((fact) => fact.value) && !records) return null;
  return (
    <Section title={t("theJob")}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        {view.jobTitle ? (
          <div className="min-w-0">
            <p className="font-editorial text-[1.75rem] leading-tight text-foreground">{view.jobTitle}</p>
            {kind ? <p className="mt-1 type-body text-muted-foreground">{kind}</p> : null}
          </div>
        ) : <span />}
        {tenures.length ? (
          <dl className="flex flex-wrap gap-x-7 gap-y-3">
            {tenures.map((tenure) => (
              <div key={tenure.key} className="flex flex-col-reverse">
                <dt className="mt-0.5 type-meta text-muted-foreground">{tenure.label}</dt>
                <dd className="font-editorial text-xl leading-tight text-foreground tabular-nums">{tenure.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      <JobFacts facts={facts} columns="row" />
      {records}
    </Section>
  );
}

/** The oldest row of the current run where `same` holds: since when the job (or unit) has been what it is. */
function sinceOf(rows: PeopleJobHistoryRowDto[], same: (row: PeopleJobHistoryRowDto, current: PeopleJobHistoryRowDto) => boolean) {
  const current = rows.find((row) => row.isCurrent) ?? rows[0];
  if (!current) return null;
  let since = current.effectiveDate;
  for (const row of rows.slice(rows.indexOf(current) + 1)) {
    if (!same(row, current)) break;
    since = row.effectiveDate;
  }
  return since;
}

const column = createDataTableColumnHelper<PeopleJobHistoryRowDto>();

function JobInformation({ rows, isLoading }: { rows: PeopleJobHistoryRowDto[] | undefined; isLoading: boolean }) {
  const t = useTranslations("profile.job");
  const workforceDate = useWorkforceDate();
  const columns = useMemo(
    () => [
      column.accessor("effectiveDate", {
        header: t("effective"),
        cell: ({ row }) => (
          <span className="flex flex-col">
            <span className={cn("type-body tabular-nums", !row.original.isCurrent && "text-muted-foreground")}>
              {workforceDate(row.original.effectiveDate, { month: "short" })}
            </span>
            {row.original.isCurrent ? <span className="type-meta text-primary-ink">{t("current")}</span> : null}
          </span>
        ),
        meta: { width: "18%" },
      }),
      column.accessor("jobTitle", {
        header: t("jobTitle"),
        enableSorting: false,
        cell: ({ row }) => <Muted current={row.original.isCurrent}>{row.original.jobTitle}</Muted>,
      }),
      column.accessor("unitName", {
        header: t("unit"),
        enableSorting: false,
        cell: ({ row }) => <Muted current={row.original.isCurrent}>{row.original.unitName}</Muted>,
      }),
      column.accessor("location", {
        header: t("location"),
        enableSorting: false,
        cell: ({ row }) =>
          row.original.location ? <Muted current={row.original.isCurrent}>{row.original.location}</Muted> : <DataTableCellEmpty />,
        meta: { width: "14%" },
      }),
      column.accessor((row) => row.manager?.displayName ?? "", {
        id: "manager",
        header: t("reportsTo"),
        enableSorting: false,
        cell: ({ row }) =>
          row.original.manager ? (
            <Link href={`/people/${row.original.manager.employeeKey}`} className="group flex min-w-0 items-center gap-2">
              <Monogram name={row.original.manager.displayName} photoUrl={row.original.manager.photoUrl} size="xs" />
              <span className="truncate type-body text-foreground group-hover:underline">{row.original.manager.displayName}</span>
            </Link>
          ) : (
            <span className="type-body text-muted-foreground">{t("noManager")}</span>
          ),
        meta: { width: "24%" },
      }),
    ],
    [t, workforceDate]
  );
  const model = useDataTable({
    data: rows,
    columns,
    getRowId: (row) => `${row.effectiveDate}-${row.jobTitle}-${row.orgUnitId}`,
    initialSorting: [{ id: "effectiveDate", desc: true }],
  });
  return <DataTable model={model} isLoading={isLoading} skeletonRows={3} noun={[t("record"), t("recordPlural")]} minWidth="40rem" />;
}

function Muted({ current, children }: { current: boolean; children: ReactNode }) {
  return <span className={cn("block truncate type-body", current ? "text-foreground" : "text-muted-foreground")}>{children}</span>;
}

/** from → to for a single changed field; a field with neither (a section the person updated) is its name alone. */
function ChangeField({ field }: { field: PeopleChangeFieldDto }) {
  return (
    <p className="type-meta">
      <span className="text-muted-foreground">{field.label} </span>
      {field.from ? (
        <>
          <span className="text-muted-foreground line-through decoration-muted-foreground/40">{field.from}</span>
          <ArrowRight aria-hidden className="mx-1.5 inline size-3.5 -translate-y-px text-muted-foreground rtl:rotate-180" />
        </>
      ) : null}
      <span className="font-medium text-foreground">{field.to ?? "–"}</span>
    </p>
  );
}

/** Section names the server writes on "Updated contact details", in the viewer's language. */
const PERSONAL_SECTIONS: Record<string, string> = {
  "Preferred name": "preferredName",
  Mobile: "mobile",
  "Personal email": "personalEmail",
  "Home address": "address",
  "Date of birth": "dateOfBirth",
  "Emergency contacts": "emergency",
};

const MARKS: Record<PeopleTimelineEventDto["kind"], { icon: IconComponent; tone: string }> = {
  EmploymentStarted: { icon: UserRoundPlus, tone: "bg-success-subtle text-success" },
  EmploymentEnded: { icon: LogOut, tone: "bg-inlay text-muted-foreground" },
  Manager: { icon: Users, tone: "bg-primary-tint text-primary-ink" },
  Work: { icon: Briefcase, tone: "bg-primary-tint text-primary-ink" },
  WorkEstablished: { icon: Briefcase, tone: "bg-inlay text-muted-foreground" },
  PersonalDetails: { icon: IdCard, tone: "bg-inlay text-muted-foreground" },
  Leave: { icon: Sun, tone: "bg-info-subtle text-info" },
};

/** What kind of moment it was, at a glance: a small tinted well with its icon; what is still to come is outlined. */
function TimelineMark({ kind, future }: { kind: PeopleTimelineEventDto["kind"]; future: boolean }) {
  const mark = MARKS[kind] ?? MARKS.Work;
  const Icon = mark.icon;
  return (
    <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", future ? "border-[1.5px] border-dashed border-primary bg-card text-primary-ink" : mark.tone)}>
      <Icon className="size-3.5" />
    </span>
  );
}

export function ProfileTimeline({ events }: { events: PeopleTimelineEventDto[] }) {
  const t = useTranslations("profile.history");
  const tp = useTranslations("profile.personal");
  const workforceDate = useWorkforceDate();
  if (events.length === 0) {
    return (
      <p className="flex items-center gap-3.5">
        <span aria-hidden className="size-7 shrink-0 rounded-full border-[1.5px] border-dashed border-border" />
        <span className="type-label text-foreground">{t("empty")}</span>
      </p>
    );
  }
  // Oldest first: the timeline reads as a life-of-record story top to bottom. On the day someone starts there is no
  // "before": the record line that repeats the start goes, and its changes show only where they landed.
  const starts = new Set(events.filter((event) => event.kind === "EmploymentStarted").map((event) => event.effectiveDate));
  const ordered = [...events]
    .filter((event) => !(event.kind === "WorkEstablished" && starts.has(event.effectiveDate)))
    .sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate) || Number(b.kind === "EmploymentStarted") - Number(a.kind === "EmploymentStarted"))
    .map((event) => (starts.has(event.effectiveDate) ? { ...event, fields: event.fields.map((field) => ({ ...field, from: null })) } : event));
  return (
    <ol className="divide-y divide-border">
      {ordered.map((event, index) => {
        const personal = event.kind === "PersonalDetails";
        const leave = event.kind === "Leave" ? event.leave : null;
        return (
          <li key={`${event.kind}-${event.effectiveDate}-${index}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 py-3 first:pt-0 last:pb-0">
            <TimelineMark kind={event.kind} future={event.isFuture} />
            <div className="min-w-0">
              <p className="type-label text-foreground">
                {personal
                  ? t("personalDetails")
                  : leave
                    ? leave.type
                      ? t("leave", { type: leave.type, count: leave.workingDays })
                      : t("leaveUntyped", { count: leave.workingDays })
                    : event.title}
              </p>
              {leave ? (
                <p className="mt-0.5 type-meta text-muted-foreground">
                  {t("leaveDates", { from: workforceDate(leave.from), until: workforceDate(leave.until) })}
                </p>
              ) : personal ? (
                event.fields.length > 0 ? (
                  <p className="mt-0.5 type-meta text-muted-foreground">
                    {event.fields
                      .map((field) => (PERSONAL_SECTIONS[field.label] ? tp(PERSONAL_SECTIONS[field.label] as "mobile") : field.label))
                      .join(", ")}
                  </p>
                ) : null
              ) : event.fields.length > 0 ? (
                <div className="mt-0.5 space-y-0.5">
                  {event.fields.map((field) => (
                    <ChangeField key={field.label} field={field} />
                  ))}
                </div>
              ) : null}
            </div>
            <span className={cn("type-meta tabular-nums", event.isFuture ? "text-primary-ink" : "text-muted-foreground")}>{workforceDate(event.effectiveDate)}</span>
          </li>
        );
      })}
    </ol>
  );
}
