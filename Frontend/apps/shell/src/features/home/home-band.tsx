"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { FusionWorkItem, MyWelcomeDto } from "@repo/api";
import { usePhoto, useTeamBand, useTenantSummary, type useFusionUpcoming } from "@repo/api/query";
import { AROUND_SPOTS, canAccessCorePeople, useAuth } from "@repo/auth";
import { PersonAvatar, Skeleton, cn } from "@repo/ds";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@repo/ds/components/ui/tooltip";
import { ArrowLeftRight, Check, Clock, Flag, MessagesSquare, Party, Pencil, Target, type IconComponent } from "@repo/ds/icons";
import { firstName } from "./welcome-model";

/**
 * Home's band (D-148), one shape for everyone every day: the company and the day, the greeting, the day's one lead with
 * its actions, the year along the foot; your people around you on the right.
 */
export function HomeBand({
  sub,
  title,
  lead,
  actions,
  foot,
  corner,
}: {
  sub: string;
  title: string;
  lead: ReactNode;
  actions?: ReactNode;
  foot?: ReactNode;
  corner?: ReactNode;
}) {
  return (
    <section data-tour={AROUND_SPOTS.today} aria-labelledby="home-band-title" className={cn("grid gap-10 rounded-surface bg-card px-8 py-8 max-sm:px-4 max-sm:py-6 lg:ps-11", corner && "lg:grid-cols-[minmax(0,1fr)_440px]")}>
      <div className="flex min-w-0 flex-col gap-8">
        <CompanyLine sub={sub} />
        <div className="my-auto grid gap-3">
          <h1 id="home-band-title" className="type-display text-[2.75rem] leading-[1.1] text-foreground">{title}</h1>
          {lead}
          {actions ? <div className="mt-4 flex flex-wrap items-center gap-2 empty:hidden">{actions}</div> : null}
        </div>
        {foot}
      </div>
      {corner ? <div className="flex min-w-0 flex-col">{corner}</div> : null}
    </section>
  );
}

/** The band's one sentence, under the greeting. */
export function BandLine({ children }: { children: ReactNode }) {
  return <p className="font-editorial text-2xl leading-snug text-balance text-foreground">{children}</p>;
}

/** Whose Home this is: the company's mark and name, and the day. */
export function CompanyLine({ sub }: { sub: string }) {
  const tenant = useTenantSummary().data;
  return (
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

/** The words for a person's one thing. */
function useOneWords(day: (iso: string) => string) {
  const t = useTranslations("home.team");
  return (one: One): string | null => {
    if (one?.kind === "state") return one.tone === "ok" ? t("allOnTrack") : one.tone === "bad" ? t("offTrack", { count: one.count }) : t("atRisk", { count: one.count });
    if (one?.kind === "review") return t(`review.${one.word}`);
    if (one?.kind === "work") return t(`work.${one.word}`);
    if (one?.kind === "joins") return t("joinsOn", { day: day(one.date) });
    return null;
  };
}

/** One face in the circle. `label` is the one thing about them, said on hover and to a screen reader; `mark` shows it on the face. */
interface CirclePerson {
  key: string;
  name: string;
  /** Under the face; their first name when not given. */
  words?: string;
  href?: string | null;
  photoUrl?: string | null;
  /** A photo already read (the team band's), used as it is. */
  photo?: string | null;
  label?: string | null;
  mark?: { icon: IconComponent; className: string } | null;
}

/** The most people around you; past it, the last place says how many more. */
const PLACES = 10;

/** Who sits where: two beside you, the row under you, two beside your manager, then the ends of your own row. */
export function circleRows<T>(people: readonly T[]): { top: T[]; middle: T[]; bottom: T[] } {
  const n = people.length;
  const middle = n > 8 ? n - 6 : Math.min(2, n);
  const top = n > 5 ? 2 : 0;
  return { middle: people.slice(0, middle), top: people.slice(middle, middle + top), bottom: people.slice(middle + top) };
}

/** Your people around you (D-148): you large in the middle, your manager above, your team on every side. */
function Circle({ you, manager, people, moreHref }: {
  you: CirclePerson;
  manager: CirclePerson | null;
  people: CirclePerson[];
  moreHref: string | null;
}) {
  const t = useTranslations("home.org");
  const shown: (CirclePerson | "more")[] = people.length > PLACES ? [...people.slice(0, PLACES - 1), "more"] : people;
  const rest = people.length - (PLACES - 1);
  const rows = circleRows(shown);
  const cell = (person: CirclePerson | "more") =>
    person === "more" ? <More key="more" count={rest} label={t("more", { count: rest })} href={moreHref} /> : <Spot key={person.key} person={person} />;
  const half = (list: (CirclePerson | "more")[]) => Math.floor(list.length / 2);
  const row = "flex items-center justify-center gap-x-3 max-sm:gap-x-1";
  return (
    <TooltipProvider delayDuration={150}>
      <div data-dense={rows.middle.length > 2 || undefined} className="group/circle my-auto grid gap-y-5 duration-500 animate-in fade-in-0 zoom-in-95">
        {manager || rows.top.length ? (
          <div className={row}>
            {rows.top.slice(0, half(rows.top)).map(cell)}
            {manager ? <Spot person={manager} size="manager" /> : null}
            {rows.top.slice(half(rows.top)).map(cell)}
          </div>
        ) : null}
        <div className={row}>
          {rows.middle.slice(0, half(rows.middle)).map(cell)}
          <Spot person={{ ...you, words: t("you") }} size="you" />
          {rows.middle.slice(half(rows.middle)).map(cell)}
        </div>
        {rows.bottom.length ? <div className={row}>{rows.bottom.map(cell)}</div> : null}
      </div>
    </TooltipProvider>
  );
}

const SPOT = {
  team: { box: "w-[72px] max-sm:group-data-dense/circle:w-[52px]", face: "size-[60px] text-[17px] max-sm:group-data-dense/circle:size-[46px]" },
  manager: { box: "w-[168px] max-sm:w-[140px]", face: "size-[68px] text-[19px]" },
  you: { box: "w-[116px] max-sm:group-data-dense/circle:w-[96px]", face: "size-[104px] text-[30px] max-sm:group-data-dense/circle:size-[84px]" },
} as const;

function Spot({ person, size = "team" }: { person: CirclePerson; size?: keyof typeof SPOT }) {
  const byAddress = usePhoto(person.photo === undefined ? (person.photoUrl ?? null) : null);
  const Mark = person.mark?.icon;
  const body = (
    <>
      <span className={cn("relative rounded-full transition-transform duration-200 group-hover:scale-105", size === "you" && "ring-[3px] ring-primary ring-offset-[3px] ring-offset-card")}>
        <PersonAvatar name={person.name} photo={person.photo === undefined ? byAddress : person.photo} className={SPOT[size].face} />
        {Mark ? (
          <span aria-hidden className={cn("absolute -end-0.5 -bottom-0.5 grid size-6 place-items-center rounded-full ring-[3px] ring-card [&_svg]:size-3.5", person.mark!.className)}><Mark /></span>
        ) : null}
      </span>
      <span className={cn("max-w-full truncate text-[13px] leading-tight text-foreground", size === "team" ? "font-medium" : "font-semibold")}>{person.words ?? firstName(person.name)}</span>
      {person.label ? <span className="sr-only">{person.label}</span> : null}
    </>
  );
  const className = cn("group grid shrink-0 justify-items-center gap-2 rounded-inset", SPOT[size].box);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {person.href ? <a href={person.href} className={cn(className, "outline-none focus-visible:ring-2 focus-visible:ring-ring")}>{body}</a> : <span className={className}>{body}</span>}
      </TooltipTrigger>
      <TooltipContent sideOffset={6} className="grid justify-items-center gap-0.5">
        <b className="font-semibold">{person.name}</b>
        {person.label ? <span>{person.label}</span> : null}
      </TooltipContent>
    </Tooltip>
  );
}

function More({ count, label, href }: { count: number; label: string; href: string | null }) {
  const body = (
    <>
      <span aria-hidden className="grid size-[60px] place-items-center rounded-full bg-inlay text-[17px] max-sm:group-data-dense/circle:size-[46px] font-semibold text-foreground transition-transform duration-200 group-hover:scale-105">+{count}</span>
      <span className="sr-only">{label}</span>
      {/* Keeps the count level with the faces beside it, which have a name under them. */}
      <span aria-hidden className="text-[13px] leading-tight">&nbsp;</span>
    </>
  );
  const className = "group grid w-[72px] shrink-0 justify-items-center gap-2 rounded-inset max-sm:group-data-dense/circle:w-[52px]";
  return href ? <a href={href} className={cn(className, "outline-none focus-visible:ring-2 focus-visible:ring-ring")}>{body}</a> : <span className={className}>{body}</span>;
}

/** What shows on a face: goals in trouble, a review's step, something waiting for the viewer. All well shows nothing. */
function markOf(one: One): CirclePerson["mark"] {
  if (one?.kind === "state" && one.tone !== "ok")
    return { icon: Flag, className: one.tone === "bad" ? "bg-destructive text-white" : "bg-warning text-white dark:text-black" };
  if (one?.kind === "review")
    return one.word === "ready" ? { icon: Pencil, className: "bg-primary text-primary-foreground" }
      : one.word === "late" ? { icon: Clock, className: "bg-warning text-white dark:text-black" }
        : { icon: Check, className: "bg-success text-white dark:text-black" };
  // A 1:1 to book and the mid-year check-in are the whole team's: Needs you says them once.
  if (one?.kind === "work" && one.word !== "book" && one.word !== "checkIn")
    return { icon: one.word === "asked" ? MessagesSquare : one.word === "change" ? ArrowLeftRight : Target, className: "bg-primary text-primary-foreground" };
  return null;
}

/** Someone who leads people: their manager above them, their team around them, each opening their page. */
export function ReportsCorner({ work, performance, day }: {
  work: FusionWorkItem[];
  performance: boolean;
  day: (iso: string) => string;
}) {
  const t = useTranslations("home.org");
  const words = useOneWords(day);
  const band = useTeamBand({ performance });
  if (band.team.isLoading && !band.team.data) return <CircleSkeleton />;
  const team = band.team.data;
  if (!team) return null;
  const goals = new Map((band.perf.year.data?.people ?? []).map((person) => [person.employeeId, person.goals.map((goal) => goal.status ?? "")]));
  const people = band.members.map((person) => {
    const one = oneThing(goals.get(person.employeeId) ?? [], work.filter((item) => item.subject?.employeeId === person.employeeId), person.joinsOn, person.review);
    return { key: person.employeeKey, name: person.name, photo: person.photo, href: `/core/people/${person.employeeKey}`, label: words(one), mark: markOf(one) };
  });
  // Whoever has something to say comes first, then faces, so neither hides behind "+N".
  people.sort((a, b) => Number(Boolean(b.mark)) - Number(Boolean(a.mark)) || Number(Boolean(b.photo)) - Number(Boolean(a.photo)));
  return (
    <Circle
      you={{ key: "me", name: team.manager.displayName, photo: band.managerPhoto, href: "/core/profile" }}
      manager={team.reportsTo ? { key: "manager", name: team.reportsTo.displayName, photoUrl: team.reportsTo.photoUrl, words: t("manager", { name: firstName(team.reportsTo.displayName) }) } : null}
      people={people}
      moreHref="/core/team"
    />
  );
}

/** An employee or a joiner: their manager above them, the people who share their manager around them. */
export function PeersCorner({ welcome, upcoming, day }: {
  welcome: MyWelcomeDto | undefined;
  upcoming: ReturnType<typeof useFusionUpcoming>;
  day: (iso: string) => string;
}) {
  const t = useTranslations("home.org");
  const { user } = useAuth();
  if (!welcome) return <CircleSkeleton />;
  const open = canAccessCorePeople(user);
  const href = (key: string) => (open ? `/core/people/${encodeURIComponent(key)}` : null);
  const parties = new Map(
    upcoming.items.filter((item) => item.kind === "anniversary" && item.subject).map((item) => [item.subject!.displayName, item])
  );
  const people = welcome.teammates.map((person) => {
    const party = parties.get(person.displayName);
    return {
      key: person.employeeKey,
      name: person.displayName,
      photoUrl: person.photoUrl,
      href: href(person.employeeKey),
      label: party ? t("anniversary", { context: party.context ?? "", day: day(party.date) }) : null,
      mark: party ? { icon: Party, className: "bg-[var(--identity-5)] text-white dark:text-black" } : null,
    };
  });
  people.sort((a, b) => Number(Boolean(b.mark)) - Number(Boolean(a.mark)) || Number(Boolean(b.photoUrl)) - Number(Boolean(a.photoUrl)));
  const manager = welcome.manager;
  return (
    <Circle
      you={{ key: "me", name: welcome.me.displayName, photoUrl: welcome.me.photoUrl, href: "/core/profile" }}
      manager={manager ? { key: "manager", name: manager.displayName, photoUrl: manager.photoUrl, href: href(manager.employeeKey), words: t("manager", { name: firstName(manager.displayName) }) } : null}
      people={people}
      moreHref={open ? "/core/people" : null}
    />
  );
}

export function CircleSkeleton() {
  return (
    <div role="status" className="my-auto grid justify-items-center gap-y-10">
      {[["size-[60px]", "size-[68px]", "size-[60px]"], ["size-[60px]", "size-[104px]", "size-[60px]"], ["size-[60px]", "size-[60px]", "size-[60px]", "size-[60px]"]].map((sizes, row) => (
        <div key={row} className="flex items-center gap-6">
          {sizes.map((size, index) => <Skeleton key={index} className={cn("rounded-full", size)} />)}
        </div>
      ))}
    </div>
  );
}
