"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { CompanyMomentDto, FusionWorkItem } from "@repo/api";
import { useAroundTheCompany, useTenantSummary } from "@repo/api/query";
import { PageFailure } from "@repo/auth";
import { Skeleton, cn } from "@repo/ds";
import { ArrowLeftRight, Joins, Party, TreePalm, type IconComponent } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { HomeCard, HomeLink } from "./home-card";
import { Face } from "./home-week";
import { firstName } from "./welcome-model";

/** The line's reach (D-149): today and the 30 days after it. */
export const LINE_DAYS = 30;
const PIN = 124;
/** Pins in the order lanes fill: under the line, then lower. */
const LANES = [0, 104, 208] as const;

const dayNumber = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;
const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const addDays = (iso: string, days: number) => {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return isoDay(date);
};

/** One person on the line: who, what, the day; amber when it waits for the viewer. */
export interface LinePin {
  key: string;
  date: string;
  name: string;
  employeeId: string | null;
  photoUrl: string | null;
  what: string;
  icon: IconComponent;
  href: string;
  waits?: boolean;
}

/** The pins: each moment, and each change waiting for the viewer on its date. */
export function linePins(
  moments: CompanyMomentDto[],
  work: FusionWorkItem[],
  words: { years: (count: number) => string; back: string; joins: string },
  today: string
): LinePin[] {
  const icons: Record<CompanyMomentDto["kind"], IconComponent> = { Anniversary: Party, Back: TreePalm, Joins: Joins };
  const end = addDays(today, LINE_DAYS);
  const pins: LinePin[] = moments
    .filter((moment) => moment.date >= today && moment.date <= end)
    .map((moment) => ({
      key: `${moment.kind}-${moment.employeeId}-${moment.date}`,
      date: moment.date,
      name: moment.displayName,
      employeeId: moment.employeeId,
      photoUrl: moment.photoUrl,
      what: moment.kind === "Anniversary" ? words.years(moment.years ?? 1) : moment.kind === "Back" ? words.back : (moment.jobTitle ?? words.joins),
      icon: icons[moment.kind],
      href: `/core/people/${encodeURIComponent(moment.employeeKey)}`,
    }));
  for (const item of work)
    if (item.kind === "change-request" && item.dueOn && item.dueOn >= today && item.dueOn <= end && item.subject)
      pins.push({
        key: item.id,
        date: item.dueOn,
        name: item.subject.displayName,
        employeeId: item.subject.employeeId ?? null,
        photoUrl: item.subject.photoUrl ?? null,
        what: item.context ?? item.title,
        icon: ArrowLeftRight,
        href: "#home-needs",
        waits: true,
      });
  return pins.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

/**
 * HR's next 30 days (D-149): the company's people on one line across the month, a mark per week, each person pinned on
 * their day with what it is (an anniversary, a return from leave, a joiner) and the day; a change that waits for the
 * viewer is amber and leads to its answer in Needs you. Pins that would collide drop to the next lane.
 */
export function HomeLine({ work }: { work: FusionWorkItem[] }) {
  const t = useTranslations("home.line");
  const locale = useLocale();
  const company = useTenantSummary().data?.name;
  const month = useAroundTheCompany(true, LINE_DAYS);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1040);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth || 1040);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [month.data]);
  const today = isoDay(new Date());
  const x = (iso: string) => 16 + ((dayNumber(iso) - dayNumber(today)) / LINE_DAYS) * (width - 32);
  const short = dateFormatter({ day: "numeric", month: "short" }, locale);
  const weekday = dateFormatter({ weekday: "short", day: "numeric" }, locale);
  const dayWords = (iso: string) => {
    const date = new Date(`${iso}T12:00:00`);
    return dayNumber(iso) - dayNumber(today) < 7 ? weekday.format(date) : `${weekday.format(date)} ${short.formatToParts(date).find((p) => p.type === "month")?.value ?? ""}`.trim();
  };
  const pins = month.data
    ? linePins(month.data, work, { years: (count) => t("years", { count }), back: t("back"), joins: t("joins") }, today)
    : [];
  const ends = LANES.map(() => -Infinity);
  const placed: { pin: LinePin; lane: number; more: number }[] = [];
  for (const pin of pins) {
    const left = x(pin.date) - PIN / 2;
    const lane = ends.findIndex((end) => end + 8 <= left);
    if (lane === -1) {
      placed.at(-1)!.more += 1;
      continue;
    }
    ends[lane] = left + PIN;
    placed.push({ pin, lane, more: 0 });
  }
  const lanes = Math.max(1, ...placed.map((p) => p.lane + 1));
  const weeks = [0, 7, 14, 21, 28].map((d) => addDays(today, d));

  return (
    <HomeCard id="home-line" title={t("title")} meta={company ? t("meta", { company }) : undefined}
      link={<HomeLink href="/core/people">{t("people")}</HomeLink>} className="px-7 pt-6 pb-2.5">
      {month.isLoading ? (
        <Skeleton aria-label={t("loading")} className="h-40 w-full rounded-inset" />
      ) : month.error ? (
        <PageFailure error={month.error} size="row" title={t("failed")} onRetry={() => month.refetch()} />
      ) : (
        <div ref={box} className="relative" style={{ height: 96 + LANES[lanes - 1]! + 116 }}>
          <span aria-hidden className="absolute inset-x-0 top-[74px] h-0.5 rounded-full bg-muted" />
          {weeks.map((day, index) => (
            <span key={day} aria-hidden>
              <span className="absolute top-[46px] -translate-x-1/2 text-[11.5px] whitespace-nowrap text-muted-foreground" style={{ left: x(day) }}>
                {index === 0 ? t("today") : short.format(new Date(`${day}T12:00:00`))}
              </span>
              <span className="absolute top-[66px] h-3.5 w-px bg-border" style={{ left: x(day) }} />
            </span>
          ))}
          <span aria-hidden className="absolute top-[34px] h-[42px] w-0.5 rounded-full bg-primary" style={{ left: x(today) - 1 }} />
          <span aria-hidden className="absolute top-[70px] size-2.5 rounded-full bg-primary shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_22%,transparent)]" style={{ left: x(today) - 5 }} />
          {placed.length === 0 ? (
            <p className="absolute inset-x-0 top-[100px] text-center type-body-secondary text-muted-foreground">{t("nothing")}</p>
          ) : (
            <ul className="contents">
              {placed.map(({ pin, lane, more }) => {
                const Icon = pin.icon;
                return (
                  <li key={pin.key} className="absolute grid -translate-x-1/2 justify-items-center text-center" style={{ left: x(pin.date), top: 76, width: PIN }}>
                    <span aria-hidden className={cn("w-[1.5px]", pin.waits ? "bg-primary" : "bg-muted")} style={{ height: 14 + LANES[lane]! }} />
                    <a href={pin.href} className="mt-1.5 grid justify-items-center gap-1.5 rounded-inset px-1 text-foreground outline-none hover:text-primary-ink focus-visible:ring-2 focus-visible:ring-ring">
                      <Face name={pin.name} photoUrl={pin.photoUrl} employeeId={pin.employeeId} />
                      <span className="grid gap-0.5 text-[12.5px] leading-tight">
                        <span className="font-semibold">{firstName(pin.name)}{more ? <span className="ms-1 text-muted-foreground">{t("more", { count: more })}</span> : null}</span>
                        <span className="inline-flex items-center justify-center gap-1 text-muted-foreground">
                          <Icon aria-hidden className="size-3 shrink-0" />
                          <span className="line-clamp-2">{pin.what}</span>
                        </span>
                        <span className={cn(pin.waits ? "font-semibold text-primary-ink" : "text-muted-foreground")}>
                          {pin.waits ? t("waits", { day: short.format(new Date(`${pin.date}T12:00:00`)) }) : dayWords(pin.date)}
                        </span>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </HomeCard>
  );
}
