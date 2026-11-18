"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FusionWorkItem } from "@repo/api";
import { useTeamBand } from "@repo/api/query";
import { Button, Skeleton, cn } from "@repo/ds";
import { OneOnOnes } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { orderWork } from "@repo/ds/shell";
import { OneWords, oneThing, type One } from "./home-band";
import { HomeRow } from "./home-row";
import { Face } from "./home-week";

const NODE = 162;
const GAP = 14;

/** How much a person's one thing asks of the manager: off track first, then at risk, then work waiting. */
const urgency = (one: One) => (one?.kind === "state" ? (one.tone === "bad" ? 3 : one.tone === "warn" ? 2 : 0) : one?.kind === "work" ? 1 : 0);

/** One face on the chart: photo, name, job, and the one thing under a hairline; a count where they need you. */
function Node({ name, job, photo, photoUrl, you, dim, selected, count, one, onSelect, youLabel, needsLabel }: {
  name: string;
  job: string | null;
  photo?: string | null;
  photoUrl?: string | null;
  you?: boolean;
  dim?: boolean;
  selected?: boolean;
  count?: number;
  one?: ReactNode;
  onSelect?: () => void;
  youLabel?: string;
  needsLabel?: string;
}) {
  const body = (
    <>
      {count ? (
        <span aria-label={needsLabel} className="absolute end-[9px] top-[9px] grid size-5 place-items-center rounded-full bg-primary text-[11.5px] font-bold text-primary-foreground">{count}</span>
      ) : null}
      <Face name={name} photoUrl={photoUrl ?? null} preloaded={photo === undefined ? undefined : photo} size="md" />
      <span className="mt-2 max-w-full truncate text-[13.5px] font-medium text-foreground">
        {name}
        {you ? <span className="ms-1.5 text-[11px] font-semibold text-primary-ink">{youLabel}</span> : null}
      </span>
      <span className="max-w-full truncate text-[12.5px] text-muted-foreground">{job ?? ""}</span>
      {one !== undefined ? (
        <span className="mt-2.5 flex h-9 items-center justify-center gap-1.5 self-stretch border-t border-border text-[12.5px] font-semibold whitespace-nowrap">{one}</span>
      ) : (
        <span className="h-3.5" />
      )}
    </>
  );
  const className = cn(
    "relative grid w-[162px] shrink-0 justify-items-center overflow-hidden rounded-inset bg-inlay px-2.5 pt-3.5 text-center",
    you && "shadow-[0_0_0_1.5px_var(--primary)]",
    selected && "shadow-[0_0_0_1.5px_var(--foreground)]",
    dim && "opacity-60"
  );
  return onSelect ? (
    <button type="button" aria-pressed={selected} onClick={onSelect} className={cn(className, "outline-none hover:shadow-[inset_0_0_0_1px_var(--input)] focus-visible:ring-2 focus-visible:ring-ring")}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
}

/**
 * A manager's Home (D-150): their corner of the org chart on its dot grid, their manager above, them, then each person
 * with their one thing (D-110) and a count where they need the manager; the most urgent one is open in place under the
 * row with what it's about, their own words and the answers (Ask for an update), and Talk it over. Any face opens theirs.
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
  const tTeam = useTranslations("home.team");
  const locale = useLocale();
  const band = useTeamBand({ performance });
  const [chosen, setChosen] = useState<string | null>(null);
  const day = (iso: string) => dateFormatter({ weekday: "short" }, locale).format(new Date(`${iso}T12:00:00`));
  const team = band.team.data;
  const goals = new Map((band.perf.year.data?.people ?? []).map((person) => [person.employeeId, person.goals.map((goal) => goal.status ?? "")]));
  const people = band.members.map((person) => {
    const theirs = work.filter((item) => item.subject?.employeeId === person.employeeId);
    return { person, theirs, one: oneThing(goals.get(person.employeeId) ?? [], theirs, person.joinsOn) };
  });
  const urgent = [...people].sort((a, b) => urgency(b.one) - urgency(a.one)).find((entry) => urgency(entry.one) > 0);
  const openId = chosen ?? urgent?.person.employeeId ?? null;
  const index = people.findIndex((entry) => entry.person.employeeId === openId);
  const open = index >= 0 ? people[index]! : null;
  const rowWidth = people.length * NODE + Math.max(0, people.length - 1) * GAP;
  const center = index * (NODE + GAP) + NODE / 2;
  const item = open ? orderWork(open.theirs, new Date())[0] : undefined;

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
          <div className="flex gap-3.5">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-36 w-[162px] rounded-inset" />)}</div>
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
                  <ul className="flex gap-3.5 pt-6">
                    {people.map(({ person, theirs, one }) => (
                      <li key={person.employeeKey} className="relative">
                        <span aria-hidden className="absolute -top-6 start-1/2 h-6 w-[1.5px] bg-muted" />
                        <Node name={person.name} job={person.jobTitle} photo={person.photo} count={theirs.length}
                          needsLabel={tTeam("needs", { count: theirs.length })}
                          selected={person.employeeId === openId}
                          one={one ? <OneWords one={one} day={day} className="text-[12.5px]" /> : <span className="font-medium text-muted-foreground">{tOrg("sayHi")}</span>}
                          onSelect={() => setChosen(person.employeeId === openId ? "" : person.employeeId)} />
                      </li>
                    ))}
                  </ul>
                  {open ? (
                    <div
                      className="relative mt-3.5 w-[min(480px,100%)] rounded-inset bg-popover shadow-[var(--shadow-overlay),0_0_0_1px_var(--border)]"
                      style={{ marginInlineStart: Math.min(Math.max(center - 240, 0), Math.max(0, rowWidth - 480)) }}
                    >
                      <span aria-hidden className="absolute -top-1.5 size-3 rotate-45 bg-popover shadow-[-1px_-1px_0_0_var(--border)]"
                        style={{ insetInlineStart: center - Math.min(Math.max(center - 240, 0), Math.max(0, rowWidth - 480)) - 6 }} />
                      {item ? (
                        <HomeRow item={item} />
                      ) : (
                        <p className="px-6 pt-4 text-[14.5px] font-medium text-foreground">
                          {open.one ? <OneWords one={open.one} day={day} /> : open.person.name}
                        </p>
                      )}
                      <div className="flex items-center justify-end gap-2 px-6 pb-4">
                        <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                          <a href={`/core/people/${encodeURIComponent(open.person.employeeKey)}`}>{t("open", { name: open.person.name.split(" ")[0]! })}</a>
                        </Button>
                        {performance ? (
                          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                            <a href="/performance/one-on-ones"><OneOnOnes data-icon="inline-start" aria-hidden />{t("talk")}</a>
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
