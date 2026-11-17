"use client";

import Image from "next/image";
import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  coreWorkforceAccessPaths,
  coreWorkforcePaths,
  coreWorkforceQueryKeys,
  createPerformanceApi,
  createPlatformApiClient,
  performanceQueryKeys,
  type WorkforceAccessRosterSummaryDto,
  type WorkforceAccessSubjectPageDto,
  type WorkforceRemindPendingResponseDto,
} from "@repo/api";
import { useApiMutation, useApiQuery, useTenantSummary } from "@repo/api/query";
import { PageFailure, useAuth } from "@repo/auth";
import { Button, PersonAvatar, Skeleton, cn } from "@repo/ds";
import { AsyncButton } from "@repo/ds/shell";
import { Check, ChevronRight, Mail, X } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";

/** Who has signed in, newest sign-ins first is not a sort the list has: one page holds a company on its first day. */
const SIGNED_IN = { access: "ActiveAccount", page: 1, pageSize: 100 } as const;
const DAY_STARTS = 8;
const DAY_ENDS = 18;
/** Arrivals closer than this share a column, the later ones stacked above. */
const SAME_COLUMN = 0.045;
/** Faces a column draws before the rest become "+N": the line stays inside its card. */
const COLUMN_FACES = 3;

interface Arrival {
  key: string;
  name: string;
  at: Date;
}

const hours = (date: Date) => date.getHours() + date.getMinutes() / 60;
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** The day's arrivals as columns on the line: each column at its first arrival, later ones close by stacked above. */
export function arrivalColumns(arrivals: Arrival[], from: number, to: number) {
  const place = (at: Date) => (hours(at) - from) / (to - from);
  const columns: { x: number; people: Arrival[] }[] = [];
  for (const arrival of [...arrivals].sort(
    (a, b) => a.at.getTime() - b.at.getTime()
  )) {
    const x = place(arrival.at);
    const last = columns.at(-1);
    if (last && x - last.x < SAME_COLUMN) last.people.push(arrival);
    else columns.push({ x, people: [arrival] });
  }
  return columns;
}

/**
 * The guide's finish (B-514, B-090 round 4, Today's arrivals): once every setup step is done, Home opens on the company
 * open. Its mark stamps in once, how many people are in and how many still have their invitation, and today's line
 * with each face at the time they signed in, the rest of the day still to come. Remind sends every waiting invitation
 * again; Next is the year's opening. Closing it hides the guide for good.
 */
export function HomeOpen({ onClose }: { onClose: () => void }) {
  const t = useTranslations("home.open");
  const locale = useLocale();
  const { user } = useAuth();
  const tenant = useTenantSummary().data;
  const performance = Boolean(
    user?.moduleEntitlements?.includes("Performance")
  );
  const api = useMemo(() => {
    const client = createPlatformApiClient();
    return { client, perf: createPerformanceApi(client) };
  }, []);
  const summary = useApiQuery(
    coreWorkforceQueryKeys.accessSubjectsSummary(),
    (signal) =>
      api.client.get<WorkforceAccessRosterSummaryDto>(
        coreWorkforcePaths.accessSubjectsSummary(),
        { signal }
      )
  );
  const signedIn = useApiQuery(
    coreWorkforceQueryKeys.accessSubjects(SIGNED_IN),
    (signal) =>
      api.client.get<WorkforceAccessSubjectPageDto>(
        `${coreWorkforcePaths.accessSubjects()}?access=${SIGNED_IN.access}&page=${SIGNED_IN.page}&pageSize=${SIGNED_IN.pageSize}`,
        { signal }
      )
  );
  const years = useApiQuery(
    performanceQueryKeys.workspaceContext(null),
    (signal) => api.perf.getWorkspaceContext(null, signal),
    {
      enabled: performance,
    }
  );
  const remind = useApiMutation(
    () =>
      api.client.post<WorkforceRemindPendingResponseDto>(
        coreWorkforceAccessPaths.remind(),
        {}
      ),
    {
      invalidateQueries: [
        { queryKey: coreWorkforceQueryKeys.accessSubjectsSummary() },
      ],
    }
  );

  const now = new Date();
  const time = dateFormatter({ hour: "numeric", minute: "2-digit" }, locale);
  const arrivals: Arrival[] = (signedIn.data?.items ?? []).flatMap((person) => {
    const at = person.lastActivityAt ? new Date(person.lastActivityAt) : null;
    return at && sameDay(at, now)
      ? [
          {
            key: person.employeeId,
            name:
              person.preferredName || person.firstName || person.displayName,
            at,
          },
        ]
      : [];
  });
  const inCount = summary.data?.activeAccountCount ?? 0;
  // Reminded people still wait; the count the button names is the one it was pressed for.
  const waiting = summary.data?.invitePendingCount ?? 0;
  const year = [...(years.data?.cycles ?? [])].sort((a, b) =>
    b.startDate.localeCompare(a.startDate)
  )[0];

  return (
    <section aria-labelledby="open-title" className="grid gap-[22px] pt-2.5">
      <div className="grid gap-4">
        <p className="type-meta text-muted-foreground">
          {dateFormatter(
            { weekday: "long", day: "numeric", month: "long" },
            locale
          ).format(now)}
        </p>
        <div className="flex flex-wrap items-center gap-5">
          <span className="grid size-[60px] shrink-0 animate-in place-items-center overflow-hidden rounded-control bg-primary font-editorial text-[28px] font-medium text-primary-foreground duration-500 ease-emphasized fade-in-0 zoom-in-50">
            {tenant?.logoUrl ? (
              <Image
                src={tenant.logoUrl}
                alt=""
                width={60}
                height={60}
                unoptimized
                className="size-full bg-card object-contain"
              />
            ) : (
              tenant?.name?.trim().charAt(0).toUpperCase()
            )}
          </span>
          <div className="grid min-w-0 flex-1 gap-1">
            <h1
              id="open-title"
              className="type-display text-[2.5rem] leading-tight text-foreground"
            >
              {t("title", { company: tenant?.name ?? "" })}
            </h1>
            {summary.data ? (
              <p className="type-body text-muted-foreground">
                <strong className="font-semibold text-foreground">
                  {waiting
                    ? t("in", { count: inCount })
                    : t("all", { count: inCount })}
                </strong>{" "}
                {waiting ? t("rest", { count: waiting }) : null}
              </p>
            ) : (
              <Skeleton className="h-5 w-72" />
            )}
          </div>
          <div className="flex items-center gap-2 self-start">
            {waiting || remind.data ? (
              remind.data ? (
                <span
                  role="status"
                  className="inline-flex items-center gap-2 type-control font-medium text-success"
                >
                  <Check className="size-4" aria-hidden />
                  {t("reminded", { count: remind.data.reminded })}
                </span>
              ) : (
                <AsyncButton
                  writes
                  variant="outline"
                  pending={remind.isLoading}
                  onClick={() =>
                    void remind.mutateAsync().catch(() => undefined)
                  }
                >
                  <Mail aria-hidden className="size-4" />
                  {remind.isLoading
                    ? t("reminding")
                    : t("remind", { count: waiting })}
                </AsyncButton>
              )
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground"
              aria-label={t("close")}
              onClick={onClose}
            >
              <X className="size-4" aria-hidden />
            </Button>
          </div>
        </div>
        {remind.error ? (
          <p role="alert" className="text-end type-meta text-destructive">
            {t("remindFailed")}
          </p>
        ) : null}
      </div>

      {signedIn.error && !signedIn.data ? (
        <PageFailure
          error={signedIn.error}
          size="row"
          title={t("failed")}
          onRetry={() => void signedIn.refetch()}
        />
      ) : (
        <TodayLine
          arrivals={arrivals}
          now={now}
          waiting={waiting}
          loading={!signedIn.data}
          time={time}
        />
      )}

      {year ? (
        <p className="flex items-center gap-3 type-body">
          <span className="text-muted-foreground">{t("next")}</span>
          <a
            href="/performance/year"
            className="inline-flex items-center gap-1 font-semibold text-foreground underline decoration-border decoration-2 underline-offset-[6px] hover:decoration-primary"
          >
            {new Date(year.startDate) > now
              ? t("opens", {
                  name: year.name,
                  date: dateFormatter(
                    { weekday: "short", day: "numeric", month: "short" },
                    locale
                  ).format(new Date(year.startDate)),
                })
              : t("opened", { name: year.name })}
            <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
          </a>
        </p>
      ) : null}
    </section>
  );
}

/** Today from morning to evening: the day so far a line up to now, each arrival a face over its time, the rest hatched. */
function TodayLine({
  arrivals,
  now,
  waiting,
  loading,
  time,
}: {
  arrivals: Arrival[];
  now: Date;
  waiting: number;
  loading: boolean;
  time: Intl.DateTimeFormat;
}) {
  const t = useTranslations("home.open");
  const from = Math.min(
    DAY_STARTS,
    ...arrivals.map((arrival) => Math.floor(hours(arrival.at)))
  );
  const to = Math.max(DAY_ENDS, Math.ceil(hours(now)));
  const nowX = Math.min(1, (hours(now) - from) / (to - from));
  const columns = arrivalColumns(arrivals, from, to);
  const ticks = Array.from(
    { length: Math.floor((to - from) / 2) + 1 },
    (_, index) => from + index * 2
  ).filter((hour) => hour <= to);
  const clock = (hour: number) =>
    time.format(
      new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour)
    );
  const at = (x: number) => ({ insetInlineStart: `${x * 100}%` });
  const newest = arrivals.reduce<Arrival | null>(
    (latest, arrival) => (!latest || arrival.at > latest.at ? arrival : latest),
    null
  );

  return (
    <div className="rounded-surface bg-card px-7 pt-6 pb-5">
      <p className="type-meta text-muted-foreground">{t("today")}</p>
      {loading ? (
        <Skeleton className="mt-4 h-[200px] w-full" />
      ) : (
        <div
          role="img"
          aria-label={t("label")}
          className="relative mt-2 h-[236px]"
        >
          {/* The rest of the day, still to come. */}
          <div
            aria-hidden
            className="absolute inset-y-0 end-0 bg-[repeating-linear-gradient(135deg,var(--color-border)_0_1px,transparent_1px_12px)] opacity-70"
            style={{ insetInlineStart: `${nowX * 100}%` }}
          />
          {nowX < 1 ? (
            <span
              className="absolute top-1 ms-7 type-meta font-semibold text-primary-ink"
              style={at(nowX)}
            >
              {t("now", { time: time.format(now) })}
            </span>
          ) : null}
          {/* The line: the day so far in the company's colour. */}
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-[46px] h-px bg-border"
          />
          <div
            aria-hidden
            className="absolute start-0 bottom-[45.5px] h-[2px] rounded-full bg-primary"
            style={{ width: `${nowX * 100}%` }}
          />
          <span
            aria-hidden
            className="absolute bottom-[40px] -ms-1.5 size-3 rounded-full bg-primary ring-4 ring-primary/25"
            style={at(nowX)}
          />

          {columns.map((column) => {
            const first = column.people[0]!;
            const last = column.people.at(-1)!;
            const shown = column.people.slice(0, COLUMN_FACES);
            const more = column.people.length - shown.length;
            return (
              <div
                key={first.key}
                className="absolute bottom-[46px] -ms-[18px] flex w-9 flex-col-reverse items-center"
                style={at(column.x)}
              >
                <span aria-hidden className="h-4 w-px bg-input" />
                {shown.map((person) => (
                  <span
                    key={person.key}
                    title={t("arrival", {
                      name: person.name,
                      time: time.format(person.at),
                    })}
                    className={cn(
                      "mb-2 rounded-full",
                      person === newest &&
                        "ring-2 ring-primary ring-offset-2 ring-offset-card"
                    )}
                  >
                    <PersonAvatar name={person.name} size="md" />
                  </span>
                ))}
                {more ? (
                  <span
                    dir="ltr"
                    className={cn(
                      "mb-2 grid size-9 place-items-center rounded-full bg-inlay text-xs font-semibold text-muted-foreground tabular-nums",
                      newest &&
                        !shown.includes(newest) &&
                        last === newest &&
                        "ring-2 ring-primary ring-offset-2 ring-offset-card"
                    )}
                  >
                    +{more}
                  </span>
                ) : null}
                <span className="absolute -bottom-6 whitespace-nowrap type-meta text-muted-foreground">
                  {t("arrival", {
                    name: first.name,
                    time: time.format(first.at),
                  })}
                </span>
                {last === newest && waiting ? (
                  <span className="absolute bottom-[26px] start-full ms-3 whitespace-nowrap type-meta text-muted-foreground">
                    {t("toCome", { count: waiting })}
                  </span>
                ) : null}
              </div>
            );
          })}
          {!newest && waiting ? (
            <span
              className="absolute bottom-[58px] ms-4 type-meta text-muted-foreground"
              style={at(nowX)}
            >
              {t("toCome", { count: waiting })}
            </span>
          ) : null}

          {ticks.map((hour) => (
            <span
              key={hour}
              className="absolute bottom-0 -translate-x-1/2 type-meta text-muted-foreground tabular-nums rtl:translate-x-1/2"
              style={at((hour - from) / (to - from))}
            >
              {clock(hour)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
