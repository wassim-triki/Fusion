"use client";

import { useLocale, useTranslations } from "next-intl";
import type { FusionWorkItem } from "@repo/api";
import { useTeamBand } from "@repo/api/query";
import { Skeleton } from "@repo/ds";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { TreePalm } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { StateWord } from "@repo/ds/shell";
import { HomeLink } from "./home-card";

/** What a person's work for the viewer is called on their card, by kind. */
const WORK_WORDS: Record<string, "plan" | "book" | "review" | "change"> = {
  "plan-decision": "plan",
  "one-on-one-book": "book",
  "manager-assessment": "review",
  "change-request": "change",
};

type One =
  | { kind: "state"; tone: "bad" | "warn" | "ok"; count: number }
  | { kind: "work"; word: (typeof WORK_WORDS)[string] }
  | { kind: "joins"; date: string }
  | null;

/** The one thing a person's card says (D-110): goals in trouble first, then what they wait on you for, then all well. */
function oneThing(
  statuses: string[],
  work: FusionWorkItem[],
  joinsOn: string | null
): One {
  const off = statuses.filter((status) => status === "OffTrack").length;
  const risk = statuses.filter((status) => status === "AtRisk").length;
  if (off) return { kind: "state", tone: "bad", count: off };
  if (risk) return { kind: "state", tone: "warn", count: risk };
  const waiting = work.map((item) => WORK_WORDS[item.kind]).find(Boolean);
  if (waiting) return { kind: "work", word: waiting };
  if (joinsOn) return { kind: "joins", date: joinsOn };
  return statuses.length ? { kind: "state", tone: "ok", count: 0 } : null;
}

/**
 * A manager's team as the Team page's top row on Home (D-110): each person's face, job and one thing, a count where
 * they need you, opening the person. The Team page keeps its tabs and org chart.
 */
export function HomeTeam({
  work,
  performance,
}: {
  work: FusionWorkItem[];
  performance: boolean;
}) {
  const t = useTranslations("home.team");
  const locale = useLocale();
  const band = useTeamBand({ performance });
  const day = (iso: string) =>
    dateFormatter({ weekday: "long" }, locale).format(
      new Date(`${iso}T12:00:00`)
    );

  if (band.team.isLoading && !band.team.data) return <HomeTeamSkeleton />;
  // Without a team (or when Core HR can't answer) Home goes on without the row; the Team page names the failure.
  if (!band.team.data || band.members.length === 0) return null;

  const goals = new Map(
    (band.perf.year.data?.people ?? []).map((person) => [
      person.employeeId,
      person.goals.map((goal) => goal.status ?? ""),
    ])
  );
  const joiners = band.members.filter((person) => person.joinsOn);
  const present = band.members.length - joiners.length;
  const meta = [
    t("count", { count: present }),
    joiners.length === 1
      ? t("joins", {
          name: joiners[0]!.name.split(" ")[0]!,
          day: day(joiners[0]!.joinsOn!),
        })
      : null,
    joiners.length > 1 ? t("joining", { count: joiners.length }) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section aria-labelledby="home-team-title" className="grid gap-3">
      <div className="flex items-baseline gap-2.5">
        <h2
          id="home-team-title"
          className="font-editorial text-[21px] font-medium text-foreground"
        >
          {t("title")}
        </h2>
        <span className="text-[13px] text-muted-foreground">{meta}</span>
        <span className="ms-auto">
          <HomeLink href="/core/team">{t("open")}</HomeLink>
        </span>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
        {band.members.map((person) => {
          const theirs = work.filter(
            (item) => item.subject?.employeeId === person.employeeId
          );
          const one = oneThing(
            goals.get(person.employeeId) ?? [],
            theirs,
            person.joinsOn
          );
          return (
            <li key={person.employeeKey} className="flex">
              <a
                href={`/core/people/${person.employeeKey}`}
                className="relative grid w-full justify-items-center gap-[3px] overflow-hidden rounded-inset bg-card px-2.5 pt-3.5 text-center outline-none transition-shadow hover:shadow-[inset_0_0_0_1px_var(--input)] focus-visible:ring-2 focus-visible:ring-ring"
              >
                {theirs.length ? (
                  <span
                    aria-label={t("needs", { count: theirs.length })}
                    className="absolute end-2 top-2 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11.5px] font-bold text-primary-foreground"
                  >
                    {theirs.length}
                  </span>
                ) : null}
                <span className="relative">
                  <PersonAvatar
                    name={person.name}
                    photo={person.photo}
                    size="lg"
                    className={person.joinsOn ? "border-dashed" : undefined}
                  />
                  {person.away ? (
                    <span
                      role="img"
                      aria-label={t("away")}
                      title={t("away")}
                      className="absolute -bottom-1 -end-1 grid size-5 place-items-center rounded-full bg-card text-info ring-2 ring-card"
                    >
                      <TreePalm className="size-3" aria-hidden />
                    </span>
                  ) : null}
                </span>
                <b className="mt-1.5 max-w-full truncate text-[13.5px] font-semibold text-foreground">
                  {person.name}
                </b>
                <small className="max-w-full truncate text-xs text-muted-foreground">
                  {person.jobTitle ?? ""}
                </small>
                <span className="mt-2 flex w-[calc(100%+20px)] items-center justify-center gap-1.5 self-end border-t border-border px-1.5 py-2 text-[12.5px] font-semibold">
                  {one?.kind === "state" ? (
                    <StateWord tone={one.tone} className="text-[12.5px]">
                      {one.tone === "ok"
                        ? t("allOnTrack")
                        : one.tone === "bad"
                          ? t("offTrack", { count: one.count })
                          : t("atRisk", { count: one.count })}
                    </StateWord>
                  ) : one?.kind === "work" ? (
                    <span className="text-primary-ink">
                      {t(`work.${one.word}`)}
                    </span>
                  ) : one?.kind === "joins" ? (
                    <span className="text-muted-foreground">
                      {t("joinsOn", { day: day(one.date) })}
                    </span>
                  ) : (
                    <span className="font-medium text-muted-foreground">
                      {t("nothing")}
                    </span>
                  )}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function HomeTeamSkeleton() {
  return (
    <div role="status" className="grid gap-3">
      <Skeleton className="h-7 w-64" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-[146px] rounded-inset" />
        ))}
      </div>
    </div>
  );
}
