"use client";

import { useLocale, useTranslations } from "next-intl";
import type { useFusionUpcoming } from "@repo/api/query";
import { Skeleton, cn } from "@repo/ds";
import {
  CalendarDays,
  Cake,
  LogOut,
  OneOnOnes,
  Party,
  TreePalm,
  UserPlus,
  type IconComponent,
} from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { agendaEntries, momentDay, type HomeMoment } from "@repo/ds/shell";
import { HomeCard } from "./home-card";

/** The week shown: today and the six days after it. */
const WEEK_DAYS = 6;

const ICONS: Record<string, IconComponent> = {
  "one-on-one": OneOnOnes,
  anniversary: Party,
  Anniversary: Party,
  birthday: Cake,
  Birthday: Cake,
  Joins: UserPlus,
  MovesIn: UserPlus,
  Leaves: LogOut,
  MovesOut: LogOut,
  LeaveStarts: TreePalm,
  LeaveEnds: TreePalm,
};

const localDate = (iso: string) => new Date(`${iso}T12:00:00`);

/**
 * This week on Home (D-113): the week by day, today first: 1:1s with their times, joiners, anniversaries, due dates,
 * each opening where it lives. A module that couldn't answer is named in one quiet line.
 */
export function HomeWeek({
  upcoming,
}: {
  upcoming: ReturnType<typeof useFusionUpcoming>;
}) {
  const t = useTranslations("home.week");
  const locale = useLocale();
  const today = new Date();
  const busy = upcoming.modules.some((module) => module.status === "loading");
  const failed = upcoming.modules.filter((module) => module.status === "error");
  const days = new Map<string, HomeMoment[]>();
  for (const moment of agendaEntries({
    moments: upcoming.items,
    today,
    days: WEEK_DAYS,
  })) {
    const day = momentDay(moment);
    days.set(day, [...(days.get(day) ?? []), moment]);
  }
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const weekday = dateFormatter({ weekday: "short" }, locale);
  const time = dateFormatter({ hour: "2-digit", minute: "2-digit" }, locale);

  return (
    <HomeCard id="home-week" title={t("title")}>
      {busy && days.size === 0 ? (
        <div aria-label={t("loading")} className="grid gap-3">
          <Skeleton className="h-10 w-full rounded-inset" />
          <Skeleton className="h-10 w-full rounded-inset" />
        </div>
      ) : days.size === 0 ? (
        <p className="type-body-secondary text-muted-foreground">
          {t("nothing")}
        </p>
      ) : (
        <ol className="grid grid-cols-[52px_minmax(0,1fr)] gap-x-3 gap-y-2.5">
          {[...days].map(([day, moments], index, all) => {
            const isToday = day === todayIso;
            const date = localDate(day);
            return (
              <li key={day} className="contents">
                <span className="pt-[3px] text-xs leading-tight text-muted-foreground">
                  {isToday ? t("today") : weekday.format(date)}
                  <b
                    className={cn(
                      "block text-[15px] font-semibold tabular-nums",
                      isToday ? "text-primary-ink" : "text-foreground"
                    )}
                  >
                    {isToday
                      ? `${weekday.format(date)} ${date.getDate()}`
                      : date.getDate()}
                  </b>
                </span>
                <ul
                  className={cn(
                    "grid gap-2",
                    index < all.length - 1 && "border-b border-border pb-2.5"
                  )}
                >
                  {moments.map((moment) => {
                    const Icon = ICONS[moment.kind] ?? CalendarDays;
                    const context = [
                      moment.at ? time.format(new Date(moment.at)) : null,
                      moment.context,
                    ]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <li key={moment.id}>
                        <a
                          href={moment.href}
                          className="flex min-w-0 items-center gap-[9px] rounded-inset text-[13.5px] text-foreground hover:text-primary-ink"
                        >
                          <Icon
                            aria-hidden
                            className="size-[17px] shrink-0 text-muted-foreground"
                          />
                          <span className="min-w-0">
                            <span className="block truncate">
                              {moment.title}
                            </span>
                            {context ? (
                              <small className="block truncate text-xs text-muted-foreground">
                                {context}
                              </small>
                            ) : null}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ol>
      )}
      {failed.map((module) => (
        <p
          key={module.key}
          role="status"
          className="type-meta text-muted-foreground"
        >
          {t("failed", { module: module.label })}
        </p>
      ))}
    </HomeCard>
  );
}
