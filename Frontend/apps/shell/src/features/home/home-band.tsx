"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { FusionWorkItem, MyWelcomeDto } from "@repo/api";
import { useTeamBand, useTenantSummary, type useFusionUpcoming } from "@repo/api/query";
import { canAccessCorePeople, useAuth } from "@repo/auth";
import { Skeleton, cn } from "@repo/ds";
import { Party } from "@repo/ds/icons";
import { StateWord } from "@repo/ds/shell";
import { Face } from "./home-week";
import { firstName } from "./welcome-model";

/**
 * Home's band (D-148), the welcome's frame every day: the company and the day, the greeting, the day's one lead answered
 * in place, the actions at its foot; your corner of the org chart on the right.
 */
export function HomeBand({
  sub,
  title,
  lead,
  actions,
  corner,
}: {
  sub: string;
  title: string;
  lead: ReactNode;
  actions?: ReactNode;
  corner?: ReactNode;
}) {
  const tenant = useTenantSummary().data;
  return (
    <section aria-labelledby="home-band-title" className={cn("grid gap-10 rounded-surface bg-card px-8 pt-8 pb-7 lg:ps-11", corner && "lg:grid-cols-[minmax(0,1fr)_390px]")}>
      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex items-center gap-3">
          {tenant?.logoUrl ? (
            <img src={tenant.logoUrl} alt="" className="size-9 rounded-detail bg-card object-contain" />
          ) : (
            <span aria-hidden className="grid size-9 place-items-center rounded-detail bg-primary text-base font-bold text-primary-foreground">
              {tenant?.name?.trim().charAt(0).toUpperCase() || "F"}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-[14.5px] font-medium text-foreground">{tenant?.name}</p>
            <p className="type-meta text-muted-foreground">{sub}</p>
          </div>
        </div>
        <h1 id="home-band-title" className="type-display text-[2.5rem] leading-[1.1] text-foreground">{title}</h1>
        {lead}
        {actions ? <div className="mt-auto flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {corner ? <div className="flex min-w-0 flex-col rounded-inset bg-inlay p-[22px]">{corner}</div> : null}
    </section>
  );
}

/** What a person's work for the viewer is called on their face, by kind. */
const WORK_WORDS: Record<string, "plan" | "book" | "change" | "checkIn" | "asked"> = {
  "plan-decision": "plan",
  "one-on-one-book": "book",
  "feedback-request": "asked",
  "mid-year-check-in": "checkIn",
  "change-request": "change",
};

export type One =
  | { kind: "state"; tone: "bad" | "warn" | "ok"; count: number }
  | { kind: "work"; word: (typeof WORK_WORDS)[string] }
  | { kind: "review"; word: "ready" | "sent" | "late" }
  | { kind: "joins"; date: string }
  | null;

/** The one thing a person's face says (D-110): their review while a round runs (D-185), then goals in trouble, what they wait on you for, then all well. */
export function oneThing(statuses: string[], work: FusionWorkItem[], joinsOn: string | null, review: "ready" | "sent" | "late" | null = null): One {
  if (review) return { kind: "review", word: review };
  const off = statuses.filter((status) => status === "OffTrack").length;
  const risk = statuses.filter((status) => status === "AtRisk").length;
  if (off) return { kind: "state", tone: "bad", count: off };
  if (risk) return { kind: "state", tone: "warn", count: risk };
  const waiting = work.map((item) => WORK_WORDS[item.kind]).find(Boolean);
  if (waiting) return { kind: "work", word: waiting };
  if (joinsOn) return { kind: "joins", date: joinsOn };
  return statuses.length ? { kind: "state", tone: "ok", count: 0 } : null;
}

/** The words for a person's one thing, in their state's tone. */
export function OneWords({ one, day, className }: { one: One; day: (iso: string) => string; className?: string }) {
  const t = useTranslations("home.team");
  if (one?.kind === "state")
    return (
      <StateWord tone={one.tone} className={className}>
        {one.tone === "ok" ? t("allOnTrack") : one.tone === "bad" ? t("offTrack", { count: one.count }) : t("atRisk", { count: one.count })}
      </StateWord>
    );
  if (one?.kind === "review")
    return <span className={cn(one.word === "ready" ? "text-primary-ink" : one.word === "late" ? "text-warning" : "text-success", className)}>{t(`review.${one.word}`)}</span>;
  if (one?.kind === "work") return <span className={cn("text-primary-ink", className)}>{t(`work.${one.word}`)}</span>;
  if (one?.kind === "joins") return <span className={cn("text-muted-foreground", className)}>{t("joinsOn", { day: day(one.date) })}</span>;
  return null;
}

/** One person in the corner: their face, their first name, and a line under it. */
function Node({ name, photoUrl, photo, employeeId, href, you, tag, line, size = "xs", job }: {
  name: string;
  photoUrl?: string | null;
  photo?: string | null;
  employeeId?: string | null;
  href?: string | null;
  you?: boolean;
  tag?: ReactNode;
  line?: ReactNode;
  size?: "xs" | "sm";
  job?: string | null;
}) {
  const t = useTranslations("home.org");
  const body = (
    <>
      {photo !== undefined ? <PhotoFace name={name} photo={photo} size={size} /> : <Face name={name} photoUrl={photoUrl ?? null} employeeId={employeeId} size={size} />}
      <span className="grid min-w-0">
        <span className={cn("truncate font-medium leading-tight text-foreground", size === "sm" ? "text-[13.5px]" : "text-[13px]")}>
          {size === "sm" ? name : firstName(name)}
          {you ? <span className="ms-1.5 text-[11px] font-semibold text-primary-ink">{t("you")}</span> : null}
        </span>
        {job ? <span className="truncate text-[12.5px] text-muted-foreground">{job}</span> : null}
        {tag ? <span className="text-[11.5px] font-medium text-primary-ink">{tag}</span> : null}
        {line ? <span className="flex items-center gap-1 text-[11.5px] whitespace-nowrap text-muted-foreground">{line}</span> : null}
      </span>
    </>
  );
  const className = cn("flex min-w-0 items-center gap-[9px] rounded-inset bg-card py-1.5 ps-1.5 pe-[11px]", you && "shadow-[0_0_0_1.5px_var(--primary)]");
  return href ? (
    <a href={href} className={cn(className, "outline-none hover:shadow-[inset_0_0_0_1px_var(--input)] focus-visible:ring-2 focus-visible:ring-ring")}>{body}</a>
  ) : (
    <div className={className}>{body}</div>
  );
}

function PhotoFace({ name, photo, size }: { name: string; photo: string | null; size: "xs" | "sm" }) {
  return <Face name={name} photoUrl={null} size={size} preloaded={photo} />;
}

/** The corner's frame: who's above, a line down, then the row. */
function Corner({ top, middle, row }: { top: ReactNode; middle?: ReactNode; row: ReactNode }) {
  return (
    <div className="my-auto grid w-full justify-items-center">
      {top}
      {middle ? (
        <>
          <span aria-hidden className="h-4 w-[1.5px] bg-muted" />
          {middle}
        </>
      ) : null}
      <span aria-hidden className="h-4 w-[1.5px] bg-muted" />
      <div className="relative grid w-full grid-cols-2 gap-[7px] pt-4 before:absolute before:inset-x-1/4 before:top-0 before:h-[1.5px] before:bg-muted">{row}</div>
    </div>
  );
}

/**
 * The corner of an administrator who leads people (D-148): their manager, them, and their reports, each with their one
 * thing (D-110), each opening their page.
 */
export function ReportsCorner({ work, performance, day }: { work: FusionWorkItem[]; performance: boolean; day: (iso: string) => string }) {
  const t = useTranslations("home.org");
  const band = useTeamBand({ performance });
  if (band.team.isLoading && !band.team.data) return <CornerSkeleton />;
  const team = band.team.data;
  if (!team) return null;
  const goals = new Map((band.perf.year.data?.people ?? []).map((person) => [person.employeeId, person.goals.map((goal) => goal.status ?? "")]));
  return (
    <Corner
      top={team.reportsTo ? <Node name={team.reportsTo.displayName} photoUrl={team.reportsTo.photoUrl} job={team.reportsTo.jobTitle} size="sm" /> : null}
      middle={<Node name={team.manager.displayName} photo={band.managerPhoto} job={team.manager.jobTitle} size="sm" you />}
      // A big team keeps the corner short: five of them, then the rest as one tile that opens My team.
      row={[
        ...band.members.slice(0, band.members.length > 6 ? 5 : 6).map((person) => {
          const theirs = work.filter((item) => item.subject?.employeeId === person.employeeId);
          const one = oneThing(goals.get(person.employeeId) ?? [], theirs, person.joinsOn, person.review);
          return (
            <Node key={person.employeeKey} name={person.name} photo={person.photo} href={`/core/people/${person.employeeKey}`}
              line={one ? <OneWords one={one} day={day} className="text-[11.5px]" /> : t("sayHi")} />
          );
        }),
        band.members.length > 6 ? (
          <a key="more" href="/core/team"
            className="flex min-w-0 items-center gap-[9px] rounded-inset bg-card py-1.5 ps-1.5 pe-[11px] outline-none hover:shadow-[inset_0_0_0_1px_var(--input)] focus-visible:ring-2 focus-visible:ring-ring">
            <span className="flex -space-x-2 rtl:space-x-reverse">
              {band.members.slice(5, 8).map((person) => (
                <span key={person.employeeKey} className="rounded-full ring-2 ring-card"><PhotoFace name={person.name} photo={person.photo} size="xs" /></span>
              ))}
            </span>
            <span className="truncate text-[13px] font-medium text-foreground">{t("more", { count: band.members.length - 5 })}</span>
          </a>
        ) : null,
      ]}
    />
  );
}

/**
 * The corner of an employee or a joiner (D-148): their manager above, then them and the people who share their manager;
 * a teammate's anniversary this week is said under their name.
 */
export function PeersCorner({ welcome, joiner, upcoming, day }: {
  welcome: MyWelcomeDto | undefined;
  joiner: boolean;
  upcoming: ReturnType<typeof useFusionUpcoming>;
  day: (iso: string) => string;
}) {
  const t = useTranslations("home.org");
  const { user } = useAuth();
  if (!welcome) return <CornerSkeleton />;
  const people = canAccessCorePeople(user);
  const href = (key: string) => (people ? `/core/people/${encodeURIComponent(key)}` : null);
  const anniversaries = new Map(
    upcoming.items.filter((item) => item.kind === "anniversary" && item.subject).map((item) => [item.subject!.displayName, item])
  );
  return (
    <Corner
      top={welcome.manager ? (
        <Node name={welcome.manager.displayName} photoUrl={welcome.manager.photoUrl} href={href(welcome.manager.employeeKey)} job={t("yourManager")} size="sm" />
      ) : null}
      row={[
        <Node key="me" name={welcome.me.displayName} photoUrl={welcome.me.photoUrl} href="/core/profile" you tag={joiner ? t("new") : null} />,
        ...welcome.teammates.map((person) => {
          const party = anniversaries.get(person.displayName);
          return (
            <Node key={person.employeeKey} name={person.displayName} photoUrl={person.photoUrl} href={href(person.employeeKey)}
              line={party ? <><Party aria-hidden className="size-3 text-[var(--identity-5)]" />{t("anniversary", { context: party.context ?? "", day: day(party.date) })}</> : null} />
          );
        }),
      ]}
    />
  );
}

function CornerSkeleton() {
  return (
    <div role="status" className="my-auto grid justify-items-center gap-4">
      <Skeleton className="h-11 w-44 rounded-inset" />
      <div className="grid w-full grid-cols-2 gap-2">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-10 rounded-inset" />)}
      </div>
    </div>
  );
}
