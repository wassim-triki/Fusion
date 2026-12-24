"use client";

import { useLocale, useTranslations } from "next-intl";
import type { useFusionUpcoming } from "@repo/api/query";
import { usePhoto } from "@repo/api/query";
import { usePersonPhoto } from "@repo/api/photo";
import { Button, PersonAvatar, Skeleton, cn } from "@repo/ds";
import { Cake, CalendarDays, Check, Joins, LogOut, OneOnOnes, Party, TreePalm, type IconComponent } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { agendaEntries, momentDay, type HomeMoment } from "@repo/ds/shell";
import { HomeCard } from "./home-card";

/** The week shown: today and the six days after it. */
const WEEK_DAYS = 6;

const ICONS: Record<string, IconComponent> = {
  "one-on-one": OneOnOnes,
  "mid-year-check-in": OneOnOnes,
  anniversary: Party,
  Anniversary: Party,
  birthday: Cake,
  Birthday: Cake,
  Joins: Joins,
  MovesIn: Joins,
  Leaves: LogOut,
  MovesOut: LogOut,
  LeaveStarts: TreePalm,
  LeaveEnds: TreePalm,
};

const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Today and the six days after it, as local days. */
function weekOf(today: Date): Date[] {
  return Array.from({ length: WEEK_DAYS + 1 }, (_, index) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + index, 12));
}

/**
 * This week on Home (D-113, drawn as one line by D-151): the seven days on one line, today first, each moment pinned under
 * its day with the person's face, what it is and its time, opening where it lives. A week with nothing is one line with
 * the week's dots and Book a 1:1. A module that couldn't answer is named in one quiet line.
 */
export function HomeWeek({
  upcoming,
  canBook = false,
  todayLine = false,
  quiet = false,
}: {
  upcoming: ReturnType<typeof useFusionUpcoming>;
  /** Offers Book a 1:1 when the week is empty. */
  canBook?: boolean;
  /** A 1:1 today is the whole week in one line, with its agenda (D-180). */
  todayLine?: boolean;
  /** Says nothing until the week holds something. */
  quiet?: boolean;
}) {
  const t = useTranslations("home.week");
  const locale = useLocale();
  const today = new Date();
  const busy = upcoming.modules.some((module) => module.status === "loading");
  const failed = upcoming.modules.filter((module) => module.status === "error");
  const byDay = new Map<string, HomeMoment[]>();
  for (const moment of agendaEntries({ moments: upcoming.items, today, days: WEEK_DAYS })) {
    const day = momentDay(moment);
    byDay.set(day, [...(byDay.get(day) ?? []), moment]);
  }
  const days = weekOf(today);
  const weekday = dateFormatter({ weekday: "short" }, locale);
  const empty = !busy && byDay.size === 0;
  const oneOnOne = todayLine && !busy ? (byDay.get(isoDay(today)) ?? []).find((moment) => moment.kind === "one-on-one") : undefined;

  if (quiet && byDay.size === 0 && !failed.length) return null;
  if (oneOnOne)
    return (
      <HomeCard id="home-week" title={t("title")}>
        <div className="flex flex-wrap items-center gap-3 px-1.5">
          <span className="text-[14.5px] font-semibold text-primary-ink">
            {t("today")}{oneOnOne.at ? ` ${dateFormatter({ hour: "2-digit", minute: "2-digit" }, locale).format(new Date(oneOnOne.at))}` : ""}
          </span>
          {oneOnOne.subject ? <Face name={oneOnOne.subject.displayName} photoUrl={oneOnOne.subject.photoUrl ?? null} employeeId={oneOnOne.subject.employeeId ?? null} size="sm" /> : null}
          <span className="min-w-0 flex-1 text-[14.5px] font-medium text-foreground">
            {oneOnOne.context ? `${oneOnOne.title}, ${oneOnOne.context}` : oneOnOne.title}
          </span>
          <Button asChild size="sm" variant="outline"><a href={oneOnOne.href}>{t("agenda")}</a></Button>
        </div>
      </HomeCard>
    );

  return (
    <HomeCard
      id="home-week"
      title={t("title")}
      meta={empty ? <WeekDots days={days} label={(day, index) => (index === 0 ? t("today") : weekday.format(day).charAt(0))} /> : undefined}
    >
      {busy && byDay.size === 0 ? (
        <div aria-label={t("loading")} className="grid gap-3">
          <Skeleton className="h-6 w-full rounded-inset" />
          <Skeleton className="h-20 w-full rounded-inset" />
        </div>
      ) : empty ? (
        <div className="flex items-center gap-3 px-1.5">
          <span aria-hidden className="grid size-[22px] shrink-0 place-items-center rounded-full bg-success text-background">
            <Check className="size-3.5" strokeWidth={2.4} />
          </span>
          <p className="min-w-0 flex-1 text-[14.5px] font-medium text-foreground">{t("nothing")}</p>
          {canBook ? (
            <Button asChild size="sm" variant="outline">
              <a href="/performance/one-on-ones"><OneOnOnes data-icon="inline-start" aria-hidden />{t("book")}</a>
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <ol className="relative grid min-w-[640px] grid-cols-7 pb-1 max-sm:min-w-0 max-sm:grid-cols-1 max-sm:gap-4">
            <span aria-hidden className="absolute inset-x-0 top-[34px] h-0.5 rounded-full bg-muted max-sm:hidden" />
            {days.map((day, index) => {
              const moments = byDay.get(isoDay(day)) ?? [];
              const label = index === 0 ? t("today") : `${weekday.format(day)} ${day.getDate()}`;
              return (
                <li key={index} className={cn("relative grid justify-items-center content-start max-sm:grid-cols-[52px_minmax(0,1fr)] max-sm:justify-items-start max-sm:gap-x-3", !moments.length && "max-sm:hidden")} aria-label={moments.length ? label : undefined}>
                  <span className={cn("h-[22px] text-[11.5px] whitespace-nowrap", index === 0 ? "font-semibold text-primary-ink" : "text-muted-foreground")}>
                    {label}
                  </span>
                  {index === 0 ? (
                    <span aria-hidden className="relative z-10 mt-[7px] size-2.5 rounded-full bg-primary max-sm:hidden shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_22%,transparent)]" />
                  ) : (
                    <span aria-hidden className="h-3 w-px bg-border max-sm:hidden" />
                  )}
                  {moments.length ? (
                    <ul className={cn("grid justify-items-center gap-3 max-sm:mt-0 max-sm:w-full max-sm:justify-items-start", index === 0 ? "mt-1.5" : "mt-0")}>
                      {moments.map((moment, at) => (
                        <WeekPin key={moment.id} moment={moment} stem={at === 0} />
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {failed.map((module) => (
        <p key={module.key} role="status" className="type-meta text-muted-foreground">
          {t("failed", { module: module.label })}
        </p>
      ))}
    </HomeCard>
  );
}

/** The empty week as seven dots beside the title, today first (D-151). */
function WeekDots({ days, label }: { days: Date[]; label: (day: Date, index: number) => string }) {
  return (
    <span aria-hidden className="ms-2 inline-flex items-center gap-1.5 align-middle">
      {days.map((day, index) => (
        <span key={index} className={cn("grid w-[26px] justify-items-center gap-1 text-[11px] leading-none", index === 0 ? "font-semibold text-primary-ink" : "text-muted-foreground")}>
          {label(day, index)}
          <i className="size-1.5 rounded-full bg-muted" />
        </span>
      ))}
    </span>
  );
}

/** One moment on the line: a stem, the person's face (else its icon), what it is and when. */
function WeekPin({ moment, stem }: { moment: HomeMoment; stem: boolean }) {
  const locale = useLocale();
  const time = dateFormatter({ hour: "2-digit", minute: "2-digit" }, locale);
  const Icon = ICONS[moment.kind] ?? CalendarDays;
  const when = [moment.at ? time.format(new Date(moment.at)) : null, moment.context].filter(Boolean)[0];
  return (
    <li className="grid max-w-[150px] justify-items-center text-center max-sm:max-w-full max-sm:justify-items-start max-sm:text-start">
      {stem ? <span aria-hidden className="h-3.5 w-[1.5px] bg-muted max-sm:hidden" /> : null}
      <a href={moment.href} className="mt-1.5 grid justify-items-center gap-1.5 rounded-inset px-1 max-sm:mt-0 max-sm:flex max-sm:items-center max-sm:gap-3 max-sm:px-0 text-foreground outline-none hover:text-primary-ink focus-visible:ring-2 focus-visible:ring-ring">
        {moment.subject ? (
          <Face name={moment.subject.displayName} photoUrl={moment.subject.photoUrl ?? null} employeeId={moment.subject.employeeId ?? null} />
        ) : (
          <span aria-hidden className="grid size-10 place-items-center rounded-full bg-inlay text-muted-foreground">
            <Icon className="size-[18px]" />
          </span>
        )}
        <span className="grid gap-0.5">
          <span className="line-clamp-2 text-[13px] font-semibold leading-tight">{moment.title}</span>
          {when ? (
            <span className="inline-flex items-center justify-center gap-1 text-xs max-sm:justify-start text-muted-foreground">
              <Icon aria-hidden className="size-3 shrink-0" />
              <span className="truncate">{when}</span>
            </span>
          ) : null}
        </span>
      </a>
    </li>
  );
}

/** Their photo from the moment's address, else looked up by who they are (a 1:1 from Performance carries no address). */
export function Face({ name, photoUrl, employeeId, size = "md", preloaded }: {
  name: string;
  photoUrl: string | null;
  employeeId?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  /** A photo already read (the team band's), used as it is. */
  preloaded?: string | null;
}) {
  const byAddress = usePhoto(preloaded === undefined ? photoUrl : null);
  const byPerson = usePersonPhoto(preloaded === undefined && !photoUrl ? employeeId : null);
  return <PersonAvatar name={name} photo={preloaded === undefined ? (byAddress ?? byPerson) : preloaded} size={size} />;
}
