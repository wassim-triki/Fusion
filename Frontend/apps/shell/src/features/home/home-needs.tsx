"use client";

import { useLocale, useTranslations } from "next-intl";
import { createPlatformApiClient, fusionAttentionQueryKeys, getFusionAttentionModule, type FusionUpcoming, type FusionWorkItem } from "@repo/api";
import { useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { useFusionUpcoming, useFusionWork } from "@repo/api/query";
import { Button } from "@repo/ds";
import { CircleCheck } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { WorkList, momentDay, orderWork } from "@repo/ds/shell";
import { HomeCard } from "./home-card";
import { HomePeerInput, peerRequestId } from "./home-peer-input";
import { ManagerLines, inReadingOrder, isManagerLine } from "./home-lines";
import { Faces, HomeRow, NEED_ACTION, NEED_FACES, NEED_ROW } from "./home-row";

/** The next thing ahead for the viewer: a 1:1 first, else whatever comes first. */
function nextUp(
  moments: FusionUpcoming[],
  today: string
): FusionUpcoming | null {
  const ahead = moments.filter((moment) => momentDay(moment) >= today);
  return (
    ahead.find((moment) => moment.kind === "one-on-one") ?? ahead[0] ?? null
  );
}

/**
 * When nothing needs the viewer (D-116): one calm card saying so and naming what's next, with its action.
 */
function QuietDay({
  upcoming,
}: {
  upcoming: ReturnType<typeof useFusionUpcoming>;
}) {
  const t = useTranslations("home.quiet");
  const locale = useLocale();
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const next = nextUp(upcoming.items, today);
  const when = next
    ? next.at
      ? t("at", {
          day: dateFormatter(
            { weekday: "short", day: "numeric", month: "short" },
            locale
          ).format(new Date(next.at)),
          time: dateFormatter(
            { hour: "2-digit", minute: "2-digit" },
            locale
          ).format(new Date(next.at)),
        })
      : dateFormatter(
          { weekday: "short", day: "numeric", month: "short" },
          locale
        ).format(new Date(`${next.date}T12:00:00`))
    : null;
  return (
    <section
      aria-labelledby="home-quiet"
      className="flex flex-wrap items-center gap-[18px] rounded-surface bg-card p-[26px]"
    >
      <span
        aria-hidden
        className="grid size-12 shrink-0 place-items-center rounded-full bg-success/15 text-success"
      >
        <CircleCheck className="size-6" />
      </span>
      <div className="grid min-w-0 flex-1 gap-[3px]">
        <h2
          id="home-quiet"
          className="font-editorial text-xl font-medium text-foreground"
        >
          {t("title")}
        </h2>
        {next && when ? (
          <p className="type-body text-muted-foreground">
            {t("next", { what: next.title, when })}
          </p>
        ) : null}
      </div>
      {next ? (
        <Button asChild variant="secondary">
          <a href={next.href}>
            {next.kind === "one-on-one" ? t("agenda") : t("open")}
          </a>
        </Button>
      ) : null}
    </section>
  );
}

/**
 * Needs you's order, once: a manager's lines, their team's mid-year check-ins as one row, the rest in the order it's
 * due, then a team's first 1:1s as one row (B-637). `first` is what leads the page, so the band's button and the first
 * row are always the same thing.
 */
export function arrangeNeeds(items: FusionWorkItem[], manager: boolean, today: Date) {
  const booked = items.filter((item) => item.booking && item.subject);
  const toBook = booked.length >= 3 ? booked : [];
  const mid = items.filter((item) => item.kind === "mid-year-check-in" && item.actions?.length);
  const checkIns = mid.length >= 3 ? mid : [];
  const single = items.filter((item) => !toBook.includes(item) && !checkIns.includes(item));
  const lines = manager ? inReadingOrder(single.filter(isManagerLine)) : [];
  const rest = orderWork(single.filter((item) => !lines.includes(item)), today);
  return {
    toBook,
    checkIns,
    lines,
    rest,
    count: single.length + (toBook.length ? 1 : 0) + (checkIns.length ? 1 : 0),
    first: lines[0] ?? (checkIns.length ? null : rest[0]) ?? null,
  };
}

/**
 * Needs you as drawn (B-378): every module's work in the order things are due, each row answered where it stands (D-111);
 * on a quiet day, the calm card instead (D-116).
 */
export function HomeNeeds({
  work,
  upcoming,
  manager = false,
  quiet = false,
  ledId = null,
}: {
  work: ReturnType<typeof useFusionWork>;
  upcoming: ReturnType<typeof useFusionUpcoming>;
  /** Says nothing on a quiet day: the band above already says so. */
  quiet?: boolean;
  /** A manager's Home (D-173, D-177): plans, goals off track, feedback asked, actions owed and 1:1s to book, one line each. */
  manager?: boolean;
  /** The item the band above already leads with: when it's the first row, every button here is an outline. */
  ledId?: string | null;
}) {
  const t = useTranslations("home");
  const locale = useLocale();
  const today = new Date();
  const busy = work.modules.some((module) => module.status === "loading");
  const failed = work.modules.some((module) => module.status === "error");
  if (!busy && !failed && work.items.length === 0)
    return quiet ? null : <QuietDay upcoming={upcoming} />;
  // Opened from its notification (`/?peer={id}`), a colleague's request starts open.
  const asked =
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("peer");
  const { toBook, checkIns, lines, rest, count, first } = arrangeNeeds(work.items, manager, today);
  const led = Boolean(first && first.id === ledId);

  // During the round (D-185): what is due and how many reviews are still to write, at the card's end.
  const toWrite = lines.filter((item) => item.kind === "manager-assessment");
  const reviewsDue = toWrite.map((item) => item.dueOn).filter(Boolean).sort()[0];
  const reviewsNote = toWrite.length && reviewsDue
    ? t("reviewsDue", { day: dateFormatter({ weekday: "short", day: "numeric", month: "short" }, locale).format(new Date(`${reviewsDue}T12:00:00`)), count: toWrite.length })
    : null;
  return (
    <HomeCard
      id="home-needs"
      title={t("needsYou")}
      meta={busy || reviewsNote ? undefined : count}
      link={reviewsNote ? <span className="type-label font-semibold text-foreground">{reviewsNote}</span> : undefined}
      flush
      size="lg"
    >
      {/* Title, rows and the lines between them share the card's one edge. */}
      <div className="grid px-surface pb-1.5">
        {lines.length ? <ManagerLines items={lines} led={led} /> : null}
        {checkIns.length ? <MidYearCheckIns items={checkIns} primary={!lines.length} /> : null}
        {/* Beside a grouped row, an empty list says nothing: that row is what needs them. */}
        {(toBook.length || checkIns.length || lines.length) && rest.length === 0 && !failed ? null : <WorkList
          className="[&_li[aria-busy]]:px-0 [&>p]:px-0"
          items={rest}
          modules={work.modules}
          today={today}
          renderInPlace={(item) => {
            const id = peerRequestId(item);
            return id ? (
              <HomePeerInput item={item} initiallyOpen={asked === id} />
            ) : (
              <HomeRow item={item} primary={!led && item.id === first?.id} />
            );
          }}
        />}
        {/* Setting up 1:1s is a habit to start, not a deadline: after what is due (a team's goal on a year's first day). */}
        {toBook.length ? <FirstOneOnOnes people={toBook.map((item) => item.subject!)} /> : null}
      </div>
    </HomeCard>
  );
}

/** One row for a whole team: what it is, their faces, one button. */
function TeamRow({ title, people, children }: { title: string; people: NonNullable<FusionWorkItem["people"]>; children: ReactNode }) {
  return (
    <div className={`${NEED_ROW} border-border not-first:border-t not-last:border-b`}>
      <span className="col-start-2 min-w-0 type-label font-semibold leading-snug text-foreground">{title}</span>
      <div className={NEED_FACES}><Faces people={people} /></div>
      <div className={`flex items-center ${NEED_ACTION}`}>{children}</div>
    </div>
  );
}

/** Reports without a first 1:1 share one booking action (B-637). */
function FirstOneOnOnes({ people }: { people: NonNullable<FusionWorkItem["people"]> }) {
  const t = useTranslations("home.firstOneOnOnes");
  return (
    <TeamRow title={t("title", { count: people.length })} people={people}>
      <Button asChild size="sm" variant="outline">
        <a href="/performance/one-on-ones">{t("book")}</a>
      </Button>
    </TeamRow>
  );
}

/** Every report's mid-year check-in as one row: their faces, then one button that puts it on each 1:1's agenda. */
function MidYearCheckIns({ items, primary }: { items: FusionWorkItem[]; primary: boolean }) {
  const t = useTranslations("home.midYearCheckIns");
  const client = useMemo(() => createPlatformApiClient(), []);
  const cache = useQueryClient();
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const people = items.map((item) => item.subject ?? { displayName: item.title });
  const base = getFusionAttentionModule("performance").apiBase;
  const putAll = async () => {
    setState("busy");
    try {
      for (const item of items) {
        const action = item.actions!.find((a) => a.primary) ?? item.actions![0]!;
        await client.post(`${base}${action.path}`, {});
      }
      setState("done");
      void cache.invalidateQueries({ queryKey: fusionAttentionQueryKeys.all() });
    } catch {
      setState("failed");
    }
  };
  return (
    <TeamRow title={t("title", { count: people.length })} people={people}>
      {state === "done" ? (
        <span className="type-control-strong text-success">{t("done", { count: people.length })}</span>
      ) : (
        <Button size="sm" variant={primary ? "default" : "outline"} disabled={state === "busy"} onClick={() => void putAll()}>
          {state === "failed" ? t("retry") : t("put")}
        </Button>
      )}
    </TeamRow>
  );
}
