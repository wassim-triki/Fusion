"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  createCoreReportsApi,
  createPlatformApiClient,
  type FrontPageDto,
} from "@repo/api";
import { useApiQuery, useTenantSummary } from "@repo/api/query";
import {
  canManageCoreEmployees,
  canViewCoreOrganization,
  canAccessCorePeople,
  useAuth,
  useViewAs,
} from "@repo/auth";
import { Button, PersonAvatar, Skeleton } from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { EmptyNote, PageContainer, Section } from "@repo/ds/shell";
import { useFormat } from "@repo/ds/lib/use-format";
import { OverviewContentSkeleton } from "@/shell/route-skeletons";
import { ArrowRight, BriefcaseBusiness, ChartNoAxesCombined, CircleCheck, Clock, Plus, Users } from "@repo/ds/icons";
import { TimeBar } from "@/features/organization/components/time-bar";
import { UpcomingRow } from "@/features/people/components/worker-profile/overview-tab";
import {
  addDays,
  byLabel,
  dayNumber,
  departmentColor,
  departmentKey,
  departmentLead,
  frontEvents,
  groupPeople,
  nearDay,
  OUTSIDE_DEPARTMENTS,
  peopleOn,
  yearBefore,
  type FrontEvent,
  type Grouping,
} from "../model/front-page";
import { GrowthView } from "./growth-view";
import { NextDaysStrip } from "./next-days-strip";
import { FrontFace, PeopleView } from "./people-view";

const BUILT_IN_LABELS = [
  "First name",
  "Last name",
  "Work email",
  "Phone",
  "Hire date",
  "Employment type",
  "Job",
  "Place",
  "Preferred name",
  "Personal email",
  "Date of birth",
  "Home address",
  "Emergency contact",
  "About me",
] as const;

export default function FrontPage() {
  const { user } = useAuth();
  const t = useTranslations("overview.front");
  const api = useMemo(
    () => createCoreReportsApi(createPlatformApiClient()),
    []
  );
  const query = useApiQuery(
    ["core-front-page", user?.tenantId, user?.userId],
    useCallback((signal) => api.frontPage(signal), [api])
  );
  return (
    <PageContainer width="wide" className="space-y-6 pb-10">
      {query.data ? (
        <FrontPageContent data={query.data} />
      ) : (
        <>
          <FrontHeader
            meta={<Skeleton className="mt-2 h-4 w-64" />}
            end={<AddPeople />}
          />
          {query.isLoading ? (
            <OverviewContentSkeleton />
          ) : query.error ? (
            <Section title={t("unavailable")}>
              <p role="alert" className="type-body text-muted-foreground">
                {t("loadFailed")}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => void query.refetch()}
              >
                {t("retry")}
              </Button>
            </Section>
          ) : null}
        </>
      )}
    </PageContainer>
  );
}

function AddPeople() {
  const { user } = useAuth();
  const viewing = useViewAs();
  const t = useTranslations("overview.front");
  return canManageCoreEmployees(user) && !viewing ? (
    <Button writes asChild>
      <Link href="/people/add">
        <Plus />
        {t("addPeople")}
      </Link>
    </Button>
  ) : null;
}

/** The company's logo and name; the end holds Add people, or the date the page shows with Back to today (D-141). */
function FrontHeader({ meta, end }: { meta: ReactNode; end: ReactNode }) {
  const t = useTranslations("overview.front");
  const company = useTenantSummary();
  return (
    <header className="flex flex-wrap items-center gap-4">
      <div
        className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-control bg-card type-panel-title"
        aria-hidden
      >
        {company.data?.logoUrl ? (
          <Image
            src={company.data.logoUrl}
            alt=""
            width={56}
            height={56}
            unoptimized
            className="size-full object-contain"
          />
        ) : (
          (company.data?.name?.charAt(0) ?? "")
        )}
      </div>
      <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-5rem)]">
        <h1 className="type-page-title">{company.data?.name ?? t("title")}</h1>
        {meta}
      </div>
      {end}
    </header>
  );
}

function CompanyMeta({ data, date }: { data: FrontPageDto; date: string }) {
  const t = useTranslations("overview.front");
  const format = useFormat();
  const people = peopleOn(data.people, date);
  const departments = new Set(
    people.filter((person) => person.department !== null).map(departmentKey)
  ).size;
  const places = new Set(people.map((p) => p.place).filter(Boolean)).size;
  return (
    <p className="mt-1 type-body text-muted-foreground">
      {[
        data.teamOnly ? t("yourTeam") : null,
        t("count", { count: people.length }),
        t(`level.${data.unitLevel}.count`, { count: departments }),
        data.fields.includes("place") ? t("places", { count: places }) : null,
        t("since", {
          date: format.parts(data.firstDate, {
            month: "long",
            year: "numeric",
          }),
        }),
      ]
        .filter(Boolean)
        .join(" · ")}
    </p>
  );
}

export function FrontPageContent({ data }: { data: FrontPageDto }) {
  const t = useTranslations("overview.front");
  const locale = useLocale();
  const format = useFormat();
  const { user } = useAuth();
  const [view, setView] = useState<"growth" | "people">("growth");
  const [by, setBy] = useState<Grouping>("department");
  const [date, setDate] = useState(data.today);
  const [replaying, setReplaying] = useState(false);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const stop = () => {
    cancelAnimationFrame(frame.current);
    setReplaying(false);
  };
  const selectDate = (next: string) => {
    stop();
    setDate(next);
  };
  const replay = () => {
    if (replaying) {
      stop();
      return;
    }
    const start = performance.now();
    const first = dayNumber(data.firstDate),
      today = dayNumber(data.today);
    setReplaying(true);
    setDate(data.firstDate);
    let lastFrame = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / 4600);
      if (now - lastFrame >= 70 || progress === 1) {
        lastFrame = now;
        setDate(
          addDays(
            data.firstDate,
            Math.round((today - first) * (1 - Math.pow(1 - progress, 2)))
          )
        );
      }
      if (progress < 1) frame.current = requestAnimationFrame(step);
      else setReplaying(false);
    };
    frame.current = requestAnimationFrame(step);
  };
  const people = useMemo(
    () => peopleOn(data.people, date),
    [data.people, date]
  );
  const events = useMemo(() => frontEvents(data.people), [data.people]);
  const allGroups = useMemo(() => {
    const groups = new Map<string, { key: string; label: string | null }>();
    data.people.forEach((person) =>
      person.spans.forEach((span) =>
        groups.set(departmentKey(span), {
          key: departmentKey(span),
          label: span.department,
        })
      )
    );
    return [...groups.values()].sort(byLabel);
  }, [data.people]);
  const departments = groupPeople(people, "department", date);
  const before = peopleOn(data.people, yearBefore(date));
  const upcoming = events.filter(
    (event) => event.date >= data.today && event.date <= addDays(data.today, 30)
  );
  const number = (value: number) => new Intl.NumberFormat(locale).format(value);
  const latest = events
    .filter((event) => event.kind === "joins" && event.date <= date)
    .at(-1);
  const canOpenUnit = canViewCoreOrganization(user);
  const managers = new Map(
    peopleOn(data.people, data.today).map((p) => [p.employeeKey, p])
  );
  const canOpenPeople = canAccessCorePeople(user);
  // Who filled a role may only start later, so names come from everyone on the page, not today's people.
  const names = new Map(data.people.map((p) => [p.employeeKey, p.name]));
  const open = data.openRoles.filter((role) => role.status === "Open").length;
  const filled = data.openRoles.length - open;
  const startDay = (iso: string) => nearDay(iso, data.today, format, locale);
  const eventTitle = (event: FrontEvent) =>
    t(event.kind, {
      name: event.person.name,
      department:
        event.person.department ??
        event.person.parent ??
        t(`level.${data.unitLevel}.outside`),
      job: event.person.job ?? "",
      place: event.person.place ?? t("unassigned"),
    });
  const recordLabel = (label: string) => {
    const builtIn = BUILT_IN_LABELS.find((key) => key === label);
    return builtIn ? t(`recordLabels.${builtIn}`) : label;
  };
  return (
    <>
      <FrontHeader
        meta={<CompanyMeta data={data} date={date} />}
        end={
          date !== data.today && !replaying ? (
            <p className="flex h-10 items-center gap-2 rounded-full border border-primary-ring bg-primary-tint ps-3.5 pe-1.5 type-label text-primary-ink">
              <Clock className="size-4" aria-hidden />
              <span aria-live="polite">{format.date(date, { year: "always" })}</span>
              <Button size="sm" variant="outline" className="ms-1.5 h-8 rounded-full" onClick={() => selectDate(data.today)}>
                {t("backToToday")}
              </Button>
            </p>
          ) : (
            <AddPeople />
          )
        }
      />
      <section
        className="grid gap-5 rounded-surface bg-section px-7 pt-6 pb-3 max-sm:px-4"
        aria-label={t("history")}
      >
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="grid gap-1.5">
            <p className="flex items-baseline gap-2.5">
              <span className="type-metric-lg" data-testid="front-count">
                {number(people.length)}
              </span>
              <span className="type-panel-title text-muted-foreground">
                {t("peopleNoun")}
              </span>
            </p>
            <p className="type-meta text-muted-foreground">
              {date === data.today
                ? t("today")
                : date > data.today
                  ? t("planned", { date: format.date(date) })
                  : t("onDate", {
                      date: format.date(date, { year: "always" }),
                    })}
              {latest
                ? ` · ${t("lastJoined", { date: format.date(latest.date), name: latest.person.name })}`
                : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {view === "people" ? (
              <Segmented
                label={t("groupBy")}
                value={by}
                onChange={setBy}
                options={[
                  { value: "department", label: t(`level.${data.unitLevel}.label`) },
                  ...(data.fields.includes("place")
                    ? [{ value: "place" as const, label: t("place") }]
                    : []),
                  ...(data.fields.includes("first-day")
                    ? [{ value: "time" as const, label: t("timeHere") }]
                    : []),
                ]}
              />
            ) : null}
            <Segmented
              label={t("view")}
              value={view}
              onChange={(next) => {
                stop();
                setView(next);
              }}
              options={[
                {
                  value: "growth",
                  label: t("growth"),
                  icon: <ChartNoAxesCombined />,
                },
                { value: "people", label: t("people"), icon: <Users /> },
              ]}
            />
          </div>
        </div>
        {view === "growth" ? (
          <GrowthView
            data={data}
            date={date}
            replaying={replaying}
            highlighted={highlighted}
            groups={allGroups}
            onDate={selectDate}
          />
        ) : (
          <PeopleView people={people} by={by} date={date} unitLevel={data.unitLevel} />
        )}
        <TimeBar
          embedded
          span={{ lo: data.firstDate, today: data.today, hi: data.lastDate }}
          date={date}
          planned={events
            .filter((event) => event.date > data.today)
            .map((event) => ({ day: event.date, title: eventTitle(event) }))}
          people={null}
          replaying={replaying}
          onDate={selectDate}
          onReplay={replay}
        />
      </section>

      {departments.length ? (
        <div
          className="grid items-start gap-3.5 md:grid-cols-2 xl:grid-cols-3"
          aria-label={t(`level.${data.unitLevel}.cards`)}
        >
          {departments.map((group) => {
            const outside = group.key === OUTSIDE_DEPARTMENTS;
            const lead = outside ? undefined : departmentLead(group.people);
            const first = group.people[0]!;
            const delta =
              group.people.length -
              before.filter((person) => departmentKey(person) === group.key)
                .length;
            const next = events.find(
              (event) =>
                event.date > date &&
                event.date <= addDays(date, 30) &&
                departmentKey(event.person) === group.key
            );
            const members = group.people.filter(
              (person) => person.employeeKey !== lead?.employeeKey
            );
            const hue = departmentColor(
              allGroups.findIndex((g) => g.key === group.key),
              group.key
            );
            const subtitle = outside
              ? [...new Set(group.people.map((p) => p.parent).filter(Boolean))]
                  .sort()
                  .join(" · ")
              : (first.parent ?? (data.teamOnly ? t("yourTeam") : ""));
            return (
              <article
                key={group.key}
                className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 rounded-surface bg-card px-5 pt-5"
                onMouseEnter={() => setHighlighted(group.key)}
                onMouseLeave={() => setHighlighted(null)}
                onFocus={() => setHighlighted(group.key)}
                onBlur={() => setHighlighted(null)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="flex items-start gap-2 type-section-title">
                      <i
                        aria-hidden
                        className="mt-1.5 size-2.5 shrink-0 rounded-detail"
                        style={{ background: hue }}
                      />
                      {canOpenUnit && first.departmentId ? (
                        <Link
                          href={`/organization/units/${first.departmentId}?asOf=${date}`}
                          className="hover:underline"
                        >
                          {group.label ?? t(`level.${data.unitLevel}.outside`)}
                        </Link>
                      ) : (
                        (group.label ?? t(`level.${data.unitLevel}.outside`))
                      )}
                    </h2>
                    <p
                      className="mt-1 truncate type-meta text-muted-foreground"
                      title={subtitle}
                    >
                      {subtitle}
                    </p>
                  </div>
                  <div className="shrink-0 text-end">
                    <p className="type-metric-md">
                      {number(group.people.length)}
                    </p>
                    <p className="mt-1 type-meta text-muted-foreground">
                      {delta
                        ? t("yearChange", {
                            count: delta,
                            change: `${delta > 0 ? "+" : ""}${number(delta)}`,
                          })
                        : t("noChange")}
                    </p>
                  </div>
                </div>
                {lead ? (
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FrontFace person={lead} size="md" />
                    <div className="min-w-0">
                      <p className="truncate type-label">{lead.name}</p>
                      <p className="truncate type-meta text-muted-foreground">
                        {data.teamOnly
                          ? t("inScope")
                          : t("leads", {
                              department: group.label ?? "",
                            })}
                      </p>
                    </div>
                  </div>
                ) : null}
                <div className="flex h-7 items-center">
                  <div className="flex -space-x-1.5 rtl:space-x-reverse">
                    {members.slice(0, 6).map((person) => (
                      <span
                        key={person.employeeKey}
                        title={person.name}
                        className="rounded-full ring-2 ring-card"
                      >
                        <FrontFace person={person} size="xs" />
                      </span>
                    ))}
                  </div>
                  {members.length > 6 ? (
                    <span className="ms-2 type-meta-strong text-muted-foreground">
                      +{number(members.length - 6)}
                    </span>
                  ) : null}
                </div>
                <div className="flex min-h-14 items-center gap-2.5 border-t border-border py-3">
                  <span className="type-body text-muted-foreground">
                    {next ? eventTitle(next) : t("nothingPlanned")}
                    {next ? (
                      <span className="mt-0.5 block type-meta">
                        {format.date(next.date)}
                      </span>
                    ) : null}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Section title={t(`level.${data.unitLevel}.cards`)}>
          <p className="type-body text-muted-foreground">{t("noPeople")}</p>
        </Section>
      )}

      <Section
        title={t("next30")}
        flush={upcoming.length > 0}
        action={
          canOpenUnit ? (
            <Link
              href="/organization"
              className="inline-flex items-center gap-1.5 type-label text-primary-ink"
            >
              {t("plannedChanges")}
              <ArrowRight className="size-3.5 rtl:rotate-180" />
            </Link>
          ) : undefined
        }
      >
        {upcoming.length ? (
          <>
          <div className="hidden px-5 pt-1 pb-3 md:block">
            <NextDaysStrip
              today={data.today}
              events={upcoming.map((event) => ({
                key: `${event.date}-${event.kind}-${event.person.employeeKey}`,
                date: event.date,
                title: eventTitle(event),
                face: <FrontFace person={event.person} size="xs" />,
                href: canOpenPeople ? `/people/${event.person.employeeKey}` : undefined,
              }))}
            />
          </div>
          <ul className="divide-y divide-border md:hidden">
            {upcoming.map((event) => (
              <UpcomingRow
                key={`${event.date}-${event.kind}-${event.person.employeeKey}`}
                item={{
                  key: `${event.date}-${event.person.employeeKey}`,
                  at: event.date,
                  when: {
                    top: format.parts(event.date, { weekday: "short" }),
                    main: format.parts(event.date, { day: "numeric" }),
                  },
                  title: eventTitle(event),
                  meta: [
                    event.person.job,
                    event.person.department ?? event.person.parent,
                  ]
                    .filter(Boolean)
                    .join(" · "),
                  source: null,
                  href: canOpenPeople
                    ? `/core/people/${event.person.employeeKey}`
                    : undefined,
                  face: <FrontFace person={event.person} size="sm" />,
                }}
              />
            ))}
          </ul>
          </>
        ) : (
          <EmptyNote>{t("nothingPlanned")}</EmptyNote>
        )}
      </Section>
      {/* Records and open roles share one card, one line once all is done (D-141). */}
      {!data.recordsToComplete.length && !open ? (
        <section className="flex flex-wrap items-center gap-2.5 rounded-surface bg-card px-6 py-4 type-body">
          <CircleCheck aria-hidden className="size-[18px] text-success" />
          <span>{t("allRecordsDone")}</span>
          <span aria-hidden className="text-muted-foreground">·</span>
          <span className="text-muted-foreground">{t("noOpenRoles")}</span>
        </section>
      ) : (
        <Section
          title={t("toComplete")}
          meta={[
            data.recordsToComplete.length ? t("recordsCount", { count: data.recordsToComplete.length }) : null,
            t("openRolesCount", { count: open }),
            filled ? t("filledCount", { count: filled }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          <div className="grid gap-x-9 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            {data.recordsToComplete.length ? (
              <ul aria-label={t("records")} className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start">
                {data.recordsToComplete.map((record) => (
                  <li key={record.employeeKey} className="flex min-h-11 items-center gap-2.5">
                    <PersonAvatar name={record.displayName} photo={null} size="sm" />
                    <span className="shrink-0 type-label">{record.displayName}</span>
                    <span className="min-w-0 flex-1 truncate type-meta text-muted-foreground">
                      {record.missing.map(recordLabel).join(", ")}
                    </span>
                    {canOpenPeople ? (
                      <Link
                        href={`/people/${record.employeeKey}?tab=personal`}
                        aria-label={t("completeFor", { name: record.displayName })}
                        className="shrink-0 type-meta font-medium text-primary-ink hover:underline"
                      >
                        {t("complete")}
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex min-h-11 items-center gap-2 self-start type-body">
                <CircleCheck aria-hidden className="size-4 text-success" />
                {t("allRecordsDone")}
              </p>
            )}
            {data.openRoles.length ? (
              <ul aria-label={t("openRoles")} className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start">
                {data.openRoles.map((role) => (
                  <li key={role.id} className="flex min-h-11 items-center gap-2.5">
                    {managers.get(role.managerKey ?? "") ? (
                      <FrontFace person={managers.get(role.managerKey ?? "")!} size="sm" />
                    ) : (
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-inlay text-muted-foreground">
                        <BriefcaseBusiness className="size-4" />
                      </span>
                    )}
                    <span className="max-w-[45%] shrink-0 truncate type-label">{role.job ?? t("openRole")}</span>
                    <span className="min-w-0 flex-1 truncate type-meta text-muted-foreground">
                      {(role.status === "Filled"
                        ? [
                            role.unit,
                            role.filledOn
                              ? names.get(role.filledByKey ?? "")
                                ? t("filledBy", {
                                    name: names.get(role.filledByKey ?? "")!,
                                    day: startDay(role.filledOn),
                                  })
                                : t("filledOn", { day: startDay(role.filledOn) })
                              : null,
                          ]
                        : [
                            role.unit,
                            managers.get(role.managerKey ?? "")
                              ? t("hiringFor", {
                                  name: managers.get(role.managerKey ?? "")!.name,
                                })
                              : null,
                            role.targetStartDate
                              ? t("from", { date: format.date(role.targetStartDate) })
                              : null,
                          ]
                      )
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {role.status === "Filled" ? (
                      <span className="inline-flex h-6 shrink-0 items-center rounded-full border border-primary-ring bg-primary-tint px-[9px] type-meta font-medium text-primary-ink">
                        {t("filled")}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex min-h-11 items-center gap-2 self-start type-body">
                <CircleCheck aria-hidden className="size-4 text-success" />
                {t("noOpenRoles")}
              </p>
            )}
          </div>
        </Section>
      )}
    </>
  );
}
