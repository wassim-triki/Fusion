"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { MyWelcomeDto, WelcomePersonDto } from "@repo/api";
import { usePhoto, useTenantSummary } from "@repo/api/query";
import { Button, PersonAvatar, cn, type PersonAvatarSize } from "@repo/ds";
import {
  ArrowRight,
  Camera,
  Clock,
  MapPin,
  OneOnOnes,
  Pencil,
} from "@repo/ds/icons";
import { ProgressSegments } from "@repo/ds/shell";
import { firstName, firstWeekHref, tenure } from "./welcome-model";
import { useMyYear } from "./your-year";

type Stop = "hello" | "week";

/**
 * The welcome on a person's Home (B-516, drawn in B-090's explorer as "In Home"): right after they accept, Home opens
 * on it in place of the greeting. Three stops: hello in the company's colours with HR's message, their team with faces
 * (a manager's own team when people report to them), and their first week, which starts with their photo. Not now
 * or the last stop's button ends it for good; Start my tours over (B-521) brings it back.
 */
export function HomeWelcome({
  welcome,
  employeeId,
  performance,
  onEnd,
}: {
  welcome: MyWelcomeDto;
  /** For their plan, read from Performance by employee id. */
  employeeId: string | null | undefined;
  performance: boolean;
  onEnd: (state: "finished" | "closed") => void;
}) {
  const t = useTranslations("home.welcome");
  const tenant = useTenantSummary().data;
  // Two stops: the team is on the page under the welcome (B-637), not a stop of it.
  const stops: Stop[] = ["hello", "week"];
  const [index, setIndex] = useState(0);
  const stop = stops[index]!;
  const last = index === stops.length - 1;
  const lead = !welcome.me.photoUrl
    ? "photo"
    : !welcome.me.hasAbout
      ? "about"
      : null;
  const nextKey = stop === "week" ? (lead ?? "done") : "week";
  const next = t(`next.${nextKey}`);
  const company = (
    <div className="flex items-center gap-3">
      {tenant?.logoUrl ? (
        <img
          src={tenant.logoUrl}
          alt=""
          className="size-10 rounded-detail bg-card object-contain"
        />
      ) : (
        <span
          aria-hidden
          className="grid size-10 place-items-center rounded-detail bg-primary text-base font-bold text-primary-foreground"
        >
          {tenant?.name?.trim().charAt(0).toUpperCase() || "F"}
        </span>
      )}
      <div className="min-w-0">
        <p className="type-label">{tenant?.name}</p>
        <p className="type-meta text-muted-foreground">{t("onFusion")}</p>
      </div>
    </div>
  );

  return (
    <section
      aria-labelledby="home-welcome-title"
      className="grid min-h-[320px] gap-8 rounded-surface bg-card p-[30px] ps-[36px] lg:grid-cols-[minmax(0,1fr)_346px]"
    >
      <div className="flex min-w-0 flex-col gap-6">
        {company}
        <h1
          id="home-welcome-title"
          className="type-display text-[2.375rem] leading-tight text-foreground"
        >
          {stop === "hello"
            ? t("hello", { name: firstName(welcome.me.displayName) })
            : t("week.title")}
        </h1>
        {stop === "hello" ? (
          <Hello welcome={welcome} company={tenant?.name ?? ""} />
        ) : null}
        {stop === "week" ? (
          <Week welcome={welcome} performance={performance} />
        ) : null}
        <div className="mt-auto flex flex-wrap items-center gap-3">
          <ProgressSegments
            done={index + 1}
            total={stops.length}
            label={t("progress", { n: index + 1, total: stops.length })}
            className="flex-row-reverse"
          />
          <span className="ms-auto" />
          {index === 0 ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => onEnd("closed")}
            >
              {t("notNow")}
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIndex(index - 1)}
            >
              {t("back")}
            </Button>
          )}
          {last ? (
            lead ? (
              <Button asChild onClick={() => onEnd("finished")}>
                <a href={firstWeekHref(lead)}>
                  {next}
                  <ArrowRight
                    data-icon="inline-end"
                    aria-hidden
                    className="rtl:rotate-180"
                  />
                </a>
              </Button>
            ) : (
              <Button type="button" onClick={() => onEnd("finished")}>
                {next}
              </Button>
            )
          ) : (
            <Button type="button" onClick={() => setIndex(index + 1)}>
              {next}
              <ArrowRight
                data-icon="inline-end"
                aria-hidden
                className="rtl:rotate-180"
              />
            </Button>
          )}
        </div>
      </div>
      <div className="grid min-w-0 place-items-center rounded-inset bg-inlay p-6">
        {stop === "hello" ? <MeCard welcome={welcome} /> : null}
        {stop === "week" ? (
          performance ? (
            <YourPlan employeeId={employeeId} />
          ) : (
            <MeCard welcome={welcome} />
          )
        ) : null}
      </div>
    </section>
  );
}

/**
 * Your team under the welcome (B-637): what the welcome's team stop said, beside its corner of the org chart, as a
 * section of the page, so a first visit opens on the person's Home and not on a lone card. None without a manager or a
 * team.
 */
export function WelcomeTeam({ welcome }: { welcome: MyWelcomeDto }) {
  const t = useTranslations("home.welcome");
  if (!welcome.manager && !welcome.reportCount) return null;
  return (
    <section aria-labelledby="home-welcome-team" className="grid items-center gap-8 rounded-surface bg-card p-[30px] ps-[36px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="flex min-w-0 flex-col justify-center gap-5">
        <h2 id="home-welcome-team" className="type-section-title">{t("team.title")}</h2>
        {welcome.reportCount ? <ManagerTeam welcome={welcome} /> : <Team welcome={welcome} />}
      </div>
      <div className="grid min-w-0 place-items-center rounded-inset bg-inlay p-6">
        <MiniOrg welcome={welcome} />
      </div>
    </section>
  );
}

/** Hello: HR's message in quotes and who wrote it, else Fusion's own line. */
function Hello({
  welcome,
  company,
}: {
  welcome: MyWelcomeDto;
  company: string;
}) {
  const t = useTranslations("home.welcome");
  const message = welcome.message;
  if (!message)
    return (
      <p className="max-w-[560px] font-editorial text-[1.1875rem] leading-relaxed text-foreground">
        {t("defaultMessage")}
      </p>
    );
  return (
    <div className="grid gap-3.5">
      <p className="max-w-[560px] font-editorial text-[1.1875rem] leading-relaxed whitespace-pre-line text-foreground">
        “{message.text}”
      </p>
      <div className="flex items-center gap-3">
        <Face
          name={message.author.name}
          photoUrl={message.author.photoUrl}
          size="sm"
        />
        <div>
          <p className="type-label">{message.author.name}</p>
          <p className="type-meta text-muted-foreground">
            {t("forEveryone", { company })}
          </p>
        </div>
      </div>
    </div>
  );
}

/** The person as their colleagues now see them, with the way to add a photo. */
function MeCard({ welcome }: { welcome: MyWelcomeDto }) {
  const t = useTranslations("home.welcome");
  const me = welcome.me;
  const since = tenure(me.startedOn, new Date());
  // "Job · Unit", as the profile band says it (B-626): the parent unit only repeated the unit's own name.
  const where = [me.jobTitle, me.unit]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="grid justify-items-center gap-3 text-center">
      <a
        href={firstWeekHref("photo")}
        aria-label={t("addPhoto")}
        className="relative rounded-full"
      >
        <Face name={me.displayName} photoUrl={me.photoUrl} size="2xl" />
        <span className="absolute -end-0.5 -bottom-0.5 grid size-7 place-items-center rounded-full border border-border bg-popover text-foreground">
          <Camera className="size-3.5" aria-hidden />
        </span>
      </a>
      <p className="font-editorial text-[1.625rem] leading-tight">
        {me.displayName}
      </p>
      {where ? <p className="type-body">{where}</p> : null}
      <div className="flex flex-wrap justify-center gap-4 type-meta text-muted-foreground">
        {me.place ? (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-3.5" aria-hidden />
            {me.place}
          </span>
        ) : null}
        {since ? (
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" aria-hidden />
            {since.years
              ? t("years", { count: since.years })
              : since.months
                ? t("months", { count: since.months })
                : t("newHere")}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Your team, for someone with a manager: the manager large, then the people beside them. */
function Team({ welcome }: { welcome: MyWelcomeDto }) {
  const t = useTranslations("home.welcome.team");
  const manager = welcome.manager;
  return (
    <div className="grid gap-6">
      {manager ? (
        <div className="flex items-center gap-4">
          <Face
            name={manager.displayName}
            photoUrl={manager.photoUrl}
            size="xl"
          />
          <div>
            <p className="font-semibold text-[1.0625rem]">
              {manager.displayName}
            </p>
            <p className="type-body-secondary text-muted-foreground">
              {welcome.managerUnit
                ? t("managerOf", { unit: welcome.managerUnit })
                : t("manager")}
            </p>
          </div>
        </div>
      ) : null}
      {welcome.teammates.length ? (
        <div className="grid gap-2.5">
          <p className="type-meta text-muted-foreground">
            {manager
              ? t("beside", {
                  name: firstName(manager.displayName),
                  count: welcome.teammateCount,
                })
              : t("besideNoName", { count: welcome.teammateCount })}
          </p>
          <ul className="flex flex-wrap gap-x-[18px] gap-y-2.5">
            {welcome.teammates.slice(0, 6).map((person) => (
              <li
                key={person.employeeKey}
                className="flex items-center gap-2.5"
              >
                <Face
                  name={person.displayName}
                  photoUrl={person.photoUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="type-label">{person.displayName}</p>
                  {person.jobTitle ? (
                    <p className="type-meta text-muted-foreground">
                      {person.jobTitle}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** A manager's team: the faces of the people who report to them, then who they report to. */
function ManagerTeam({ welcome }: { welcome: MyWelcomeDto }) {
  const t = useTranslations("home.welcome.team");
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <Faces people={welcome.reports} />
        <div>
          <p className="font-semibold text-[1.0625rem]">
            {t("reports", { count: welcome.reportCount })}
          </p>
          <p className="max-w-[380px] type-body-secondary text-muted-foreground">
            {t("reportsNote")}
          </p>
        </div>
      </div>
      {welcome.manager ? (
        <div className="flex items-center gap-3">
          <Face
            name={welcome.manager.displayName}
            photoUrl={welcome.manager.photoUrl}
            size="sm"
          />
          <div>
            <p className="type-label">
              {t("reportTo", { name: welcome.manager.displayName })}
            </p>
            {welcome.manager.jobTitle ? (
              <p className="type-meta text-muted-foreground">
                {welcome.manager.jobTitle}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Where they sit: the line above and the people around them, the person ringed. */
function MiniOrg({ welcome }: { welcome: MyWelcomeDto }) {
  const t = useTranslations("home.welcome.team");
  const managing = welcome.reportCount > 0;
  const top = managing ? welcome.manager : welcome.managersManager;
  const middle = managing ? null : welcome.manager;
  const me: WelcomePersonDto = {
    employeeKey: welcome.me.employeeKey,
    displayName: welcome.me.displayName,
    jobTitle: welcome.me.jobTitle,
    photoUrl: welcome.me.photoUrl,
  };
  const row = managing
    ? welcome.reports.slice(0, 6)
    : [me, ...welcome.teammates.slice(0, 5)];
  return (
    <div className="grid w-full justify-items-center">
      {top ? (
        <>
          <Node person={top} sub={managing ? t("yourManager") : top.jobTitle} />
          <Line />
        </>
      ) : null}
      {middle ? (
        <>
          <Node person={middle} sub={t("yourManager")} />
          <Line />
        </>
      ) : null}
      {managing ? (
        <>
          <Node person={me} sub={me.jobTitle} you />
          <Line />
        </>
      ) : null}
      <ul className="grid w-full grid-cols-2 gap-2 border-t border-border pt-3.5">
        {row.map((person) => (
          <li key={person.employeeKey}>
            <Node
              person={person}
              you={person.employeeKey === me.employeeKey}
              compact={!managing}
              small
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Node({
  person,
  sub,
  you,
  compact,
  small,
}: {
  person: WelcomePersonDto;
  sub?: string | null;
  you?: boolean;
  compact?: boolean;
  small?: boolean;
}) {
  const t = useTranslations("home.welcome.team");
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2.5 rounded-full bg-card py-1.5 ps-1.5 pe-4",
        you && "ring-[1.5px] ring-primary",
        small && "w-full"
      )}
    >
      <Face
        name={person.displayName}
        photoUrl={person.photoUrl}
        size={small ? "xs" : "sm"}
      />
      <div className="min-w-0">
        <p className="truncate type-label">
          {compact ? firstName(person.displayName) : person.displayName}
          {you ? (
            <span className="ms-1.5 text-xs font-semibold text-primary-ink">
              {t("you")}
            </span>
          ) : null}
        </p>
        {sub ? (
          <p className="truncate type-meta text-muted-foreground">{sub}</p>
        ) : null}
      </div>
    </div>
  );
}

const Line = () => <span aria-hidden className="h-3.5 w-px bg-border" />;

/** Your first week: the three things to set up, each in its own colour. */
function Week({
  welcome,
  performance,
}: {
  welcome: MyWelcomeDto;
  performance: boolean;
}) {
  const t = useTranslations("home.welcome.week");
  const items: {
    icon: ReactNode;
    title: string;
    where: string;
    tone: string;
  }[] = [
    {
      icon: <Camera aria-hidden />,
      title: t("photo"),
      where: t("onProfile"),
      tone: "bg-identity-5/15 text-identity-5",
    },
    {
      icon: <Pencil aria-hidden />,
      title: t("about"),
      where: t("onProfile"),
      tone: "bg-identity-2/15 text-identity-2",
    },
  ];
  if (performance && welcome.manager)
    items.push({
      icon: <OneOnOnes aria-hidden />,
      title: t("oneOnOne", { name: firstName(welcome.manager.displayName) }),
      where: t("inOneOnOnes"),
      tone: "bg-identity-1/15 text-identity-1",
    });
  return (
    <ul className="grid">
      {items.map((item, index) => (
        <li
          key={item.title}
          className={cn(
            "flex items-center gap-3.5 py-3",
            index > 0 && "border-t border-border"
          )}
        >
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-full [&_svg]:size-[18px]",
              item.tone
            )}
          >
            {item.icon}
          </span>
          <div>
            <p className="font-semibold text-[0.96875rem]">{item.title}</p>
            <p className="type-meta text-muted-foreground">{item.where}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Beside the first week: their plan for the year, which stays on Home all year. */
function YourPlan({ employeeId }: { employeeId: string | null | undefined }) {
  const t = useTranslations("home.welcome.week");
  const cycle = useMyYear(employeeId, true).data?.currentCycle;
  if (!cycle?.isParticipant || !cycle.objectives.length)
    return (
      <p className="type-body-secondary text-muted-foreground">
        {t("homeAllYear")}
      </p>
    );
  return (
    <div className="grid w-full gap-3.5">
      <p className="type-meta text-muted-foreground">
        {t("plan", { year: cycle.cycleName })}
      </p>
      {cycle.planStatus === "Approved" && cycle.reviewerName ? (
        <p className="type-body-secondary text-muted-foreground">
          {t("approvedBy", { name: firstName(cycle.reviewerName) })}
        </p>
      ) : null}
      {cycle.objectives.slice(0, 3).map((goal) => (
        <div key={goal.objectiveId} className="grid gap-1.5">
          <div className="flex items-center gap-3">
            <span className="min-w-0 flex-1 truncate type-label">
              {goal.title}
            </span>
            <span className="type-meta tabular-nums text-muted-foreground">
              {Math.round(goal.progress ?? 0)}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-muted">
            <div
              className="h-1.5 rounded-full bg-success"
              style={{
                width: `${Math.min(100, Math.max(0, goal.progress ?? 0))}%`,
              }}
            />
          </div>
        </div>
      ))}
      <p className="type-meta text-muted-foreground">{t("homeAllYear")}</p>
    </div>
  );
}

function Faces({ people }: { people: WelcomePersonDto[] }) {
  return (
    <span className="flex -space-x-2 rtl:space-x-reverse">
      {people.slice(0, 6).map((person) => (
        <span
          key={person.employeeKey}
          className="rounded-full ring-2 ring-card"
        >
          <Face
            name={person.displayName}
            photoUrl={person.photoUrl}
            size="md"
          />
        </span>
      ))}
    </span>
  );
}

function Face({
  name,
  photoUrl,
  size,
}: {
  name: string;
  photoUrl: string | null;
  size: PersonAvatarSize;
}) {
  const photo = usePhoto(photoUrl);
  return <PersonAvatar name={name} photo={photo} size={size} />;
}
