"use client";

import type { ComponentProps, ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FusionWorkItem } from "@repo/api";
import { useTeamBand } from "@repo/api/query";
import { Skeleton, cn } from "@repo/ds";
import { dateFormatter } from "@repo/ds/lib/dates";
import { OneWords, oneThing } from "./home-band";
import { Face } from "./home-week";
import { firstName } from "./welcome-model";

const NODE = 112;
const GAP = 8;

/** One face on the chart: photo, name, and under it the job for the chain or, for a report, their one thing (D-110, D-169). A report's card opens their page. */
function Node({ name, job, photo, photoUrl, you, dim, one, href, youLabel, className: extra, ...rest }: Omit<ComponentProps<"div">, "children"> & {
  name: string;
  job: string | null;
  photo?: string | null;
  photoUrl?: string | null;
  you?: boolean;
  dim?: boolean;
  one?: ReactNode;
  href?: string;
  youLabel?: string;
}) {
  const report = one !== undefined;
  const body = (
    <>
      <span className="rounded-full ring-[3px] ring-card">
        <Face name={name} photoUrl={photoUrl ?? null} preloaded={photo === undefined ? undefined : photo} size={report ? "lg" : "md"} />
      </span>
      <span className="mt-2.5 max-w-full truncate type-control-strong text-foreground">
        {report ? firstName(name) : name}
        {you ? <span className="ms-1.5 text-[11px] font-semibold text-primary-ink">{youLabel}</span> : null}
      </span>
      {report ? (
        <span className="mt-2 mb-3 grid min-h-7 max-w-full place-items-center rounded-full bg-card px-2.5 py-1 text-center text-[12px] leading-tight font-semibold">{one}</span>
      ) : (
        <span className="mb-3.5 max-w-full truncate text-[12.5px] text-foreground/70">{job ?? ""}</span>
      )}
    </>
  );
  const className = cn(
    "grid shrink-0 justify-items-center overflow-hidden rounded-inset bg-inlay px-2 pt-3.5 text-center transition-[transform,box-shadow] duration-200",
    report ? "w-[112px]" : "w-[162px]",
    you && "shadow-[0_0_0_1.5px_var(--primary)]",
    dim && "opacity-60",
    extra
  );
  return href ? (
    <a href={href} aria-label={name} className={cn(className, "outline-none hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-10px_color-mix(in_oklab,var(--foreground)_45%,transparent)] focus-visible:ring-2 focus-visible:ring-ring")}>
      {body}
    </a>
  ) : (
    <div {...rest} className={className}>{body}</div>
  );
}

/**
 * A manager's Home (D-150): their corner of the org chart on its dot grid, their manager above, them, then each person
 * with their one thing (D-110); a card opens their page. What they need from the manager is in Needs you below (D-177).
 */
export function HomePeople({ work, performance, greeting, sub, actions }: {
  work: FusionWorkItem[];
  performance: boolean;
  greeting: string;
  sub: string;
  actions: ReactNode;
}) {
  const t = useTranslations("home.people");
  const tOrg = useTranslations("home.org");
  const locale = useLocale();
  const band = useTeamBand({ performance });
  const day = (iso: string) => dateFormatter({ weekday: "short" }, locale).format(new Date(`${iso}T12:00:00`));
  const team = band.team.data;
  const goals = new Map((band.perf.year.data?.people ?? []).map((person) => [person.employeeId, person.goals.map((goal) => goal.status ?? "")]));
  const people = band.members.map((person) => {
    const theirs = work.filter((item) => item.subject?.employeeId === person.employeeId);
    return { person, one: oneThing(goals.get(person.employeeId) ?? [], theirs, person.joinsOn, person.review) };
  });
  const rowWidth = people.length * NODE + Math.max(0, people.length - 1) * GAP;

  return (
    <section
      aria-labelledby="home-people-title"
      className="relative overflow-hidden rounded-surface bg-card bg-[radial-gradient(circle,color-mix(in_oklab,var(--foreground)_7%,transparent)_1px,transparent_1.4px)] [background-size:18px_18px] px-8 pt-7 pb-10"
    >
      <div className="flex flex-wrap items-start gap-5">
        <div className="grid gap-1">
          <h1 id="home-people-title" className="type-display text-[2rem] leading-tight text-foreground">{greeting}</h1>
          <p className="type-body-secondary text-muted-foreground">{sub}</p>
        </div>
        <div className="ms-auto flex flex-wrap gap-2">{actions}</div>
      </div>
      {band.team.isLoading && !team ? (
        <div role="status" aria-label={t("loading")} className="mt-8 grid justify-items-center gap-6">
          <Skeleton className="h-28 w-[162px] rounded-inset" />
          <div className="flex gap-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-36 w-[162px] rounded-inset" />)}</div>
        </div>
      ) : !team ? null : (
        <div className="mt-2 overflow-x-auto pb-1">
          <div className="mx-auto grid w-max min-w-full justify-items-center">
            {team.reportsTo ? (
              <>
                <Node name={team.reportsTo.displayName} job={team.reportsTo.jobTitle} photoUrl={team.reportsTo.photoUrl} dim />
                <span aria-hidden className="h-[34px] w-[1.5px] bg-muted" />
              </>
            ) : null}
            <Node name={team.manager.displayName} job={team.manager.jobTitle} photo={band.managerPhoto} you youLabel={tOrg("you")} />
            {people.length ? (
              <>
                <span aria-hidden className="h-7 w-[1.5px] bg-muted" />
                <div className="relative" style={{ width: rowWidth }}>
                  <span aria-hidden className="absolute top-0 h-[1.5px] bg-muted" style={{ insetInlineStart: NODE / 2, insetInlineEnd: NODE / 2 }} />
                  <ul className="flex gap-2 pt-6">
                    {people.map(({ person, one }) => (
                      <li key={person.employeeKey} className="relative">
                        <span aria-hidden className="absolute -top-6 start-1/2 h-6 w-[1.5px] bg-muted" />
                        <Node name={person.name} job={person.jobTitle} photo={person.photo} href={`/core/people/${encodeURIComponent(person.employeeKey)}`}
                          one={one ? <OneWords one={one} day={day} /> : <span className="font-medium text-foreground/75">{tOrg("sayHi")}</span>} />
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
