"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { MyTeamDto, TeamEventDto } from "@repo/api";
import { PersonAvatar, Skeleton } from "@repo/ds";
import { Section } from "@repo/ds/shell";
import { dateFormatter } from "@repo/ds/lib/dates";
import { ArrowRight, MapPin, Network } from "@repo/ds/icons";
import { ChecklistSection } from "@/features/checklists/checklist-section";
import { NextDaysStrip, type StripEvent } from "@/features/overview/components/next-days-strip";
import { CORE_SPOTS } from "@/features/guide/screen-tours";
import { TeamFrame, type TeamBandData } from "./team-frame";

const WINDOW_DAYS = 30;

/** The Team page's Overview (D-146): Coming up across the page, the team's year beside the team, the joiner's first week. */
export default function TeamWorkspace() {
  return <TeamFrame tab="overview">{(band) => <TeamOverview band={band} />}</TeamFrame>;
}

function TeamOverview({ band }: { band: TeamBandData }) {
  const t = useTranslations("team");
  const team = band.team.data!;
  // The first week shown is the next joiner's, while they are still to come.
  const joiner = team.members.filter((person) => person.joinsOn).sort((a, b) => a.joinsOn!.localeCompare(b.joinsOn!))[0];
  return (
    <div className="mt-6 grid gap-5">
      <ComingUp band={band} />
      <div className="grid gap-5 lg:grid-cols-2 lg:[&>*:only-child]:col-span-2">
        <TeamYear band={band} />
        <AboutTeam team={team} photos={band.photos} />
      </div>
      {joiner ? (
        <ChecklistSection employeeKey={joiner.employeeKey} isSelf={false} owner="manager" title={t("firstWeek", { name: joiner.displayName.split(" ")[0] ?? joiner.displayName })} />
      ) : null}
    </div>
  );
}

const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Coming up for the whole team in the next 30 days, as one line across the page (D-146), from Core HR and the manager's 1:1s. */
function ComingUp({ band }: { band: TeamBandData }) {
  const t = useTranslations("team.comingUp");
  const team = band.team.data!;
  const byKey = new Map(team.members.map((person) => [person.employeeKey, person]));
  const byId = new Map(team.members.map((person) => [person.employeeId, person]));
  const now = new Date();
  const today = isoDay(now);
  const horizon = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + WINDOW_DAYS));
  const face = (name: string, photoUrl: string | null | undefined) => (
    <PersonAvatar name={name} photo={photoUrl ? band.photos.get(photoUrl) : undefined} size="xs" />
  );
  const first = (name: string) => name.split(" ")[0] ?? name;

  const core: StripEvent[] = team.comingUp.flatMap((event) => {
    const person = byKey.get(event.employeeKey);
    if (!person || event.date < today || event.date > horizon) return [];
    return [{
      key: `${event.kind}-${event.employeeKey}-${event.date}`,
      date: event.date,
      title: eventWords(event, first(person.displayName), person.jobTitle, t).title,
      face: face(person.displayName, person.photoUrl),
      href: `/people/${event.employeeKey}`,
    }];
  });
  const meetings: StripEvent[] = (band.perf.oneOnOnes.data?.reports ?? []).flatMap((row) => {
    const at = row.nextMeetingAt;
    if (row.ended || !at) return [];
    const date = isoDay(new Date(at));
    if (date < today || date > horizon) return [];
    const person = byId.get(row.with.employeeId);
    return [{
      key: `one-on-one-${row.seriesId}`,
      date,
      title: t("oneOnOne", { name: first(row.with.displayName) }),
      face: face(row.with.displayName, person?.photoUrl),
    }];
  });
  const events = [...core, ...meetings];

  return (
    <Section title={t("title")} meta={t("window")} tour={CORE_SPOTS.teamComingUp}>
      {events.length > 0 ? (
        <NextDaysStrip today={today} events={events} />
      ) : (
        <p className="type-body text-muted-foreground">{t("empty")}</p>
      )}
    </Section>
  );
}

type ComingUpWords = ReturnType<typeof useTranslations<"team.comingUp">>;

function eventWords(event: TeamEventDto, name: string, jobTitle: string | null, t: ComingUpWords): { title: string; meta?: string } {
  switch (event.kind) {
    case "Joins":
      return { title: t("joins", { name }), meta: jobTitle ? t("joinsMeta", { job: jobTitle }) : undefined };
    case "MovesIn":
      return { title: t("movesIn", { name }), meta: jobTitle ?? undefined };
    case "Leaves":
      return { title: t("leaves", { name }) };
    case "MovesOut":
      return { title: t("movesOut", { name }) };
    case "NewJob":
      return { title: t("newJob", { name, job: event.jobTitle ?? "" }) };
    case "Anniversary":
      return { title: t("anniversary", { name, count: event.years ?? 1 }), meta: t("anniversaryMeta") };
    case "Birthday":
      return { title: t("birthday", { name }) };
    case "LeaveStarts":
      return { title: t("leaveStarts", { name }), meta: event.leaveType ?? undefined };
    case "LeaveEnds":
      return { title: t("leaveEnds", { name }), meta: event.leaveType ? t("leaveEndsMeta", { type: event.leaveType.toLocaleLowerCase() }) : undefined };
  }
}

/** About the team (D-146): who the manager reports to, where the team works and the roles still open. */
function AboutTeam({ team, photos }: { team: MyTeamDto; photos: ReadonlyMap<string, string> }) {
  const t = useTranslations("team.rail");
  const locale = useLocale();
  const places = [...team.members.reduce((counts, person) => {
    if (person.place) counts.set(person.place, (counts.get(person.place) ?? 0) + 1);
    return counts;
  }, new Map<string, number>())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const day = (iso: string) => dateFormatter({ day: "numeric", month: "short" }, locale).format(new Date(`${iso}T12:00:00`));
  const open = team.openRoles.filter((role) => !role.filledBy);

  return (
    <Section
      title={t("label")}
      tour={CORE_SPOTS.teamAbout}
      action={
        <Link href="/team/org-chart" className="inline-flex items-center gap-1.5 type-label text-primary-ink underline-offset-4 hover:underline">
          <Network className="size-4" aria-hidden />
          {t("showOnChart")}
        </Link>
      }
    >
      <div className="grid gap-5">
        {team.reportsTo ? (
          <div className="grid gap-2">
            <p className="type-meta text-muted-foreground">{t("yourManager")}</p>
            <Link href={`/people/${team.reportsTo.employeeKey}`} className="group flex min-w-0 items-center gap-2.5 outline-none focus-visible:rounded-control focus-visible:ring-2 focus-visible:ring-ring">
              <PersonAvatar name={team.reportsTo.displayName} photo={team.reportsTo.photoUrl ? photos.get(team.reportsTo.photoUrl) : undefined} size="sm" />
              <span className="min-w-0">
                <span className="block truncate type-label text-foreground group-hover:underline">{team.reportsTo.displayName}</span>
                {team.reportsTo.jobTitle ? <span className="block truncate type-meta text-muted-foreground">{team.reportsTo.jobTitle}</span> : null}
              </span>
            </Link>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-x-10 gap-y-5">
          {places.length > 0 ? (
            <div className="grid content-start gap-2">
              <p className="type-meta text-muted-foreground">{t("places")}</p>
              <p className="flex flex-wrap gap-2">
                {places.map(([place, count]) => (
                  <span key={place} className="inline-flex items-center gap-1.5 rounded-full bg-inlay px-2.5 py-1 type-meta text-foreground">
                    <MapPin className="size-3.5 text-muted-foreground" aria-hidden />
                    {place}
                    <b className="font-semibold tabular-nums">{count}</b>
                  </span>
                ))}
              </p>
            </div>
          ) : null}
          <div className="grid min-w-0 content-start gap-2">
            <p className="type-meta text-muted-foreground">{t("openRoles")}</p>
            {open.length === 0 ? (
              <p className="type-body text-foreground">{t("none")}</p>
            ) : (
              open.map((role) => (
                <p key={role.id} className="min-w-0 type-body text-foreground">
                  <b className="font-semibold">{role.jobTitle}</b>
                  {role.placeName || role.targetStartDate ? (
                    <span className="text-muted-foreground">
                      {" · "}
                      {[role.placeName, role.targetStartDate ? t("from", { date: day(role.targetStartDate) }) : null].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </p>
              ))
            )}
            {team.openRoles.filter((role) => role.filledBy).map((role) => (
              <p key={role.id} className="truncate type-meta text-muted-foreground">{t("filledBy", { job: role.jobTitle, name: role.filledBy ?? "" })}</p>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

/** The team's year (D-27): this cycle's objectives by status and how many people updated lately, from Performance. */
function TeamYear({ band }: { band: TeamBandData }) {
  const t = useTranslations("team.year");
  const { year } = band.perf;
  if (year.isLoading && !year.data) return <Skeleton className="h-36 w-full rounded-surface" />;
  if (!year.data) return null;
  const running = year.data.people.filter((person) => person.planStatus === "Approved");
  const goals = running.flatMap((person) => person.goals);
  const status = {
    onTrack: goals.filter((goal) => goal.status === "OnTrack").length,
    atRisk: goals.filter((goal) => goal.status === "AtRisk").length,
    offTrack: goals.filter((goal) => goal.status === "OffTrack").length,
    noStatus: goals.filter((goal) => goal.status === null).length,
  };
  const monthAgo = Date.now() - 30 * 24 * 3600 * 1000;
  const summary = {
    approved: running.length,
    updatedIn30Days: running.filter((person) => person.lastUpdateAt && new Date(person.lastUpdateAt).getTime() >= monthAgo).length,
  };
  const total = goals.length;
  if (total === 0) return null;
  const parts = [
    { key: "onTrack", count: status.onTrack, bar: "bg-success", dot: "bg-success", text: "text-success" },
    { key: "atRisk", count: status.atRisk, bar: "bg-warning", dot: "bg-warning", text: "text-warning" },
    { key: "offTrack", count: status.offTrack, bar: "bg-destructive", dot: "bg-destructive", text: "text-destructive" },
    { key: "noStatus", count: status.noStatus, bar: "bg-input", dot: "bg-input", text: "text-muted-foreground" },
  ].filter((part) => part.count > 0);

  return (
    <Section
      title={t("title")}
      tour={CORE_SPOTS.teamYear}
      action={
        <a href="/performance/goals?tab=unit" className="inline-flex items-center gap-1.5 type-label text-primary-ink underline-offset-4 hover:underline">
          {t("performanceTab")}
          <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
        </a>
      }
    >
      <div className="grid gap-3">
        <p className="flex flex-wrap items-baseline gap-2.5">
          <span className="font-editorial text-[2rem] leading-none text-foreground tabular-nums">{total}</span>
          <span className="type-body text-muted-foreground">
            {t("objectives", { count: total })} · {t("updated", { updated: summary.updatedIn30Days, people: summary.approved })}
          </span>
        </p>
        <div className="flex h-2.5 gap-[3px]" aria-hidden>
          {parts.map((part) => (
            <span key={part.key} className={`${part.bar} rounded-full`} style={{ flexGrow: part.count }} />
          ))}
        </div>
        <p className="flex flex-wrap gap-4 type-meta">
          {parts.map((part) => (
            <span key={part.key} className={`inline-flex items-center gap-1.5 ${part.text}`}>
              <span className={`size-2 rounded-full ${part.dot}`} aria-hidden />
              {t(part.key as "onTrack", { count: part.count })}
            </span>
          ))}
        </p>
      </div>
    </Section>
  );
}
