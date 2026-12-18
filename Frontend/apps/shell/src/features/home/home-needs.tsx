"use client";

import { useLocale, useTranslations } from "next-intl";
import { createPlatformApiClient, fusionAttentionQueryKeys, getFusionAttentionModule, type FusionUpcoming, type FusionWorkItem } from "@repo/api";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { useFusionUpcoming, useFusionWork } from "@repo/api/query";
import { Button, PersonAvatar } from "@repo/ds";
import { ArrowRight, CircleCheck } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { WorkList, momentDay, orderWork } from "@repo/ds/shell";
import { HomeCard } from "./home-card";
import { HomePeerInput, peerRequestId } from "./home-peer-input";
import { ManagerLines, isManagerLine } from "./home-lines";
import { HomeRow } from "./home-row";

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
 * Needs you as drawn (B-378): every module's work in the order things are due, each row answered where it stands (D-111);
 * on a quiet day, the calm card instead (D-116).
 */
export function HomeNeeds({
  work,
  upcoming,
  manager = false,
}: {
  work: ReturnType<typeof useFusionWork>;
  upcoming: ReturnType<typeof useFusionUpcoming>;
  /** A manager's Home (D-173, D-177): plans, goals off track, feedback asked, actions owed and 1:1s to book, one line each. */
  manager?: boolean;
}) {
  const t = useTranslations("home");
  const locale = useLocale();
  const today = new Date();
  const busy = work.modules.some((module) => module.status === "loading");
  const failed = work.modules.some((module) => module.status === "error");
  if (!busy && !failed && work.items.length === 0)
    return <QuietDay upcoming={upcoming} />;
  // Opened from its notification (`/?peer={id}`), a colleague's request starts open.
  const asked =
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("peer");

  // A new manager's "no 1:1s yet with …" for a whole team is one line, not a row per person (B-637).
  const toBook = work.items.filter((item) => item.booking && item.subject);
  const grouped = toBook.length >= 3;
  // Mid-year check-ins come for the whole team at once: one line with their faces, put on every agenda in one go.
  const checkIns = work.items.filter((item) => item.kind === "mid-year-check-in" && item.actions?.length);
  const checkInsGrouped = checkIns.length >= 3;
  const apart = (item: (typeof work.items)[number]) => (grouped && toBook.includes(item)) || (checkInsGrouped && checkIns.includes(item));
  const lines = manager ? work.items.filter((item) => isManagerLine(item) && !apart(item)) : [];
  const rest = work.items.filter((item) => !apart(item) && !lines.includes(item));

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
      meta={busy || reviewsNote ? undefined : rest.length + lines.length + (grouped ? 1 : 0) + (checkInsGrouped ? 1 : 0)}
      link={reviewsNote ? <span className="type-label font-semibold text-foreground">{reviewsNote}</span> : undefined}
      flush
      size="lg"
    >
      {lines.length ? <ManagerLines items={lines} /> : null}
      {/* Over the grouped 1:1s line, an empty list says nothing: that line is what needs them. */}
      {checkInsGrouped ? <MidYearCheckIns items={checkIns} /> : null}
      {(grouped || checkInsGrouped || lines.length > 0) && rest.length === 0 && !failed ? null : <WorkList
        items={orderWork(rest, today)}
        modules={work.modules}
        today={today}
        renderInPlace={(item) => {
          const id = peerRequestId(item);
          return id ? (
            <HomePeerInput item={item} initiallyOpen={asked === id} />
          ) : (
            <HomeRow item={item} />
          );
        }}
      />}
      {/* Setting up 1:1s is a habit to start, not a deadline: after what is due (a team's goal on a year's first day). */}
      {grouped ? <FirstOneOnOnes people={toBook.map((item) => item.subject!)} /> : null}
    </HomeCard>
  );
}

/** Every report still without a 1:1, as one line with their faces and a way to book them on 1:1s (B-637). */
function FirstOneOnOnes({ people }: { people: { displayName: string; photoUrl?: string | null }[] }) {
  const t = useTranslations("home");
  const firsts = people.map((person) => person.displayName.split(" ")[0] ?? person.displayName);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border px-6 py-4">
      <span className="flex shrink-0" aria-hidden>
        {people.slice(0, 5).map((person, index) => (
          <PersonAvatar key={`${person.displayName}-${index}`} name={person.displayName} size="sm" className="-ms-2 ring-2 ring-card first:ms-0" />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block type-label text-foreground">{t("firstOneOnOnes.title", { count: people.length })}</span>
        <span className="block truncate type-meta text-muted-foreground">
          {t("firstOneOnOnes.names", { names: firsts.slice(0, 3).join(", "), count: Math.max(0, people.length - 3) })}
        </span>
      </span>
      <Button asChild size="sm">
        <a href="/performance/one-on-ones">
          {t("firstOneOnOnes.book")}
          <ArrowRight data-icon="inline-end" aria-hidden className="rtl:rotate-180" />
        </a>
      </Button>
    </div>
  );
}

/** Every report's mid-year check-in as one line: their faces, then one button that puts it on each 1:1's agenda. */
function MidYearCheckIns({ items }: { items: FusionWorkItem[] }) {
  const t = useTranslations("home.midYearCheckIns");
  const client = useMemo(() => createPlatformApiClient(), []);
  const cache = useQueryClient();
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const people = items.map((item) => item.subject?.displayName ?? item.title);
  const firsts = people.map((name) => name.split(" ")[0] ?? name);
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
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border px-6 py-4">
      <span className="flex shrink-0" aria-hidden>
        {people.slice(0, 5).map((name, index) => (
          <PersonAvatar key={`${name}-${index}`} name={name} size="sm" className="-ms-2 ring-2 ring-card first:ms-0" />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block type-label text-foreground">{t("title", { count: people.length })}</span>
        <span className="block truncate type-meta text-muted-foreground">
          {t("names", { names: firsts.slice(0, 3).join(", "), count: Math.max(0, people.length - 3) })}
        </span>
      </span>
      {state === "done" ? (
        <span className="type-control-strong text-success">{t("done", { count: people.length })}</span>
      ) : (
        <Button size="sm" disabled={state === "busy"} onClick={() => void putAll()}>
          {state === "failed" ? t("retry") : t("put")}
        </Button>
      )}
    </div>
  );
}
