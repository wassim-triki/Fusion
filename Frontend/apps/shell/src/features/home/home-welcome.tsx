"use client";

import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { FusionUpcoming, MyWelcomeDto, WelcomePersonDto } from "@repo/api";
import { usePhoto, useTenantSummary } from "@repo/api/query";
import { AROUND_SPOTS, canAccessCorePeople, useAuth } from "@repo/auth";
import { Button, PersonAvatar, cn, type PersonAvatarSize } from "@repo/ds";
import {
  ArrowRight,
  Camera,
  Check,
  Clock,
  MapPin,
  OneOnOnes,
  Pencil,
} from "@repo/ds/icons";
import { ProgressSegments } from "@repo/ds/shell";
import { firstName, firstWeekHref, tenure } from "./welcome-model";

/**
 * The welcome on a person's Home (B-516, drawn in B-090's explorer as "In Home"): right after they accept, Home opens
 * on it in place of the greeting: hello in the company's colours with HR's message, and one button to their profile,
 * where they add their photo and a few words (B-756 2.3). Their first week and team are cards under it. Either ends
 * it for good; Start my tours over (B-521) brings it back.
 */
export function HomeWelcome({
  welcome,
  onEnd,
}: {
  welcome: MyWelcomeDto;
  onEnd: (state: "finished" | "closed") => void;
}) {
  const t = useTranslations("home.welcome");
  const tenant = useTenantSummary().data;
  const needsPhoto = !welcome.me.photoUrl;
  // Their profile is where they start: their photo first, then a few words (B-756 2.3).
  const profile = needsPhoto ? firstWeekHref("photo") : welcome.me.hasAbout ? "/core/profile" : firstWeekHref("about");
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
      data-tour={AROUND_SPOTS.today}
      aria-labelledby="home-welcome-title"
      className="grid min-h-[320px] gap-8 rounded-surface bg-card p-[30px] ps-[36px] lg:grid-cols-[minmax(0,1fr)_346px]"
    >
      <div className="flex min-w-0 flex-col gap-6">
        {company}
        <h1
          id="home-welcome-title"
          className="type-display text-[2.375rem] leading-tight text-foreground"
        >
          {t("hello", { company: tenant?.name ?? "", name: firstName(welcome.me.displayName) })}
        </h1>
        <Hello welcome={welcome} company={tenant?.name ?? ""} />
        <div className="mt-auto flex flex-wrap items-center gap-3">
          <Button asChild>
            <a href={profile} onClick={() => onEnd("finished")}>
              {t("openProfile")}
              <ArrowRight data-icon="inline-end" aria-hidden className="rtl:-scale-x-100" />
            </a>
          </Button>
          <Button type="button" variant="ghost" onClick={() => onEnd("closed")}>
            {t("notNow")}
          </Button>
        </div>
      </div>
      <div className="grid min-w-0 place-items-center rounded-inset bg-inlay p-6">
        <MeCard welcome={welcome} onPhoto={() => onEnd("finished")} />
      </div>
    </section>
  );
}

/**
 * Your team under the welcome (B-637, redrawn B-794 as "Meet your team"): each person in their own words. The manager
 * leads in the company's colour with what they wrote and the first 1:1; teammates show their job, time here and their
 * About, the newest joiners first; the rest fold into "and N more". A manager meets the people who report to them.
 * None without a manager or a team.
 */
/** `everyday`: on Home past the welcome, the same people as the manager's team (titled so), faces first. */
export function WelcomeTeam({ welcome, performance = true, everyday = false }: { welcome: MyWelcomeDto; performance?: boolean; everyday?: boolean }) {
  const t = useTranslations("home.welcome.team");
  const { user } = useAuth();
  if (!welcome.manager && !welcome.reportCount) return null;
  const managing = welcome.reportCount > 0;
  const lead = managing ? null : welcome.manager;
  const people = [...(managing ? welcome.reports : welcome.teammates)].sort(
    // Those who wrote about themselves first, then those with a photo, then the newest joiners.
    (a, b) => Number(!!b.about) - Number(!!a.about) || Number(!!b.photoUrl) - Number(!!a.photoUrl)
      || (b.startedOn ?? "").localeCompare(a.startedOn ?? "")
  );
  const total = managing ? welcome.reportCount : welcome.teammateCount + 1;
  const shown = people.slice(0, lead ? 3 : 5);
  const rest = (managing ? welcome.reportCount : welcome.teammateCount) - shown.length;
  const href = (key: string) =>
    canAccessCorePeople(user) ? `/core/people/${encodeURIComponent(key)}` : null;
  return (
    <section aria-labelledby="home-welcome-team" className="grid gap-5 rounded-surface bg-card p-8">
      <header className="flex items-baseline justify-between gap-4">
        <h2 id="home-welcome-team" className="type-section-title">{managing ? t(everyday ? "titleTeam" : "titleReports") : t("title")}</h2>
        {canAccessCorePeople(user) ? (
          <a href="/core/people" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
            {t("seeAll", { count: total })}
            <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
          </a>
        ) : null}
      </header>
      <ul className={cn("grid gap-3 sm:grid-cols-2", lead ? "lg:grid-cols-[1.2fr_1fr_1fr]" : "lg:grid-cols-3")}>
        {lead ? (
          <li className="lg:row-span-2">
            <LeadCard person={lead} href={href(lead.employeeKey)} performance={performance} />
          </li>
        ) : null}
        {shown.map((person) => (
          <li key={person.employeeKey}>
            <PersonCard person={person} href={href(person.employeeKey)} />
          </li>
        ))}
        {rest > 0 ? (
          <li className="flex items-center justify-center gap-3.5 rounded-inset bg-inlay p-5">
            <span className="flex -space-x-2 rtl:space-x-reverse">
              {people.slice(shown.length, shown.length + 4).map((person) => (
                <span key={person.employeeKey} className="rounded-full ring-[3px] ring-inlay">
                  <Face name={person.displayName} photoUrl={person.photoUrl} size="md" />
                </span>
              ))}
            </span>
            <span className="type-body font-medium text-foreground/80">{t("more", { count: rest })}</span>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

/** How long someone has been here, as one short phrase: "Joined in May", "3 years". */
function useSince() {
  const t = useTranslations("home.welcome.team");
  const format = useFormatter();
  return (startedOn: string | null | undefined) => {
    const since = tenure(startedOn ?? null, new Date());
    if (!since || !startedOn) return null;
    if (since.years >= 1) return t("years", { count: since.years });
    return t("joined", { month: format.dateTime(new Date(startedOn), { month: "long" }) });
  };
}

/** The manager, in the company's colour: their words, then the first 1:1. */
function LeadCard({ person, href, performance }: { person: WelcomePersonDto; href: string | null; performance: boolean }) {
  const t = useTranslations("home.welcome.team");
  const inner = (
    <>
      <span className="flex items-center gap-3.5">
        <span className="rounded-full ring-2 ring-white/30">
          <Face name={person.displayName} photoUrl={person.photoUrl} size="xl" />
        </span>
        <span className="grid">
          <span className="text-lg font-semibold tracking-tight">{person.displayName}</span>
          <span className="type-body text-primary-foreground/85">{t("yourManager")}</span>
        </span>
      </span>
      {person.about ? (
        <span className="mt-auto line-clamp-4 font-editorial text-xl leading-snug italic">“{person.about}”</span>
      ) : (
        <span className="mt-auto type-body text-primary-foreground/85">{person.jobTitle}</span>
      )}
    </>
  );
  return (
    <div className="flex h-full min-h-64 flex-col gap-5 rounded-inset bg-primary p-6 text-primary-foreground">
      {href ? (
        <a href={href} className="flex flex-1 flex-col gap-5 rounded-inset outline-none focus-visible:ring-2 focus-visible:ring-white">{inner}</a>
      ) : (
        <div className="flex flex-1 flex-col gap-5">{inner}</div>
      )}
      {performance ? (
        <Button asChild variant="secondary" className="self-start bg-white text-neutral-900 hover:bg-white/90">
          <a href="/performance/one-on-ones">{t("bookOneOnOne", { name: firstName(person.displayName) })}</a>
        </Button>
      ) : null}
    </div>
  );
}

/** One teammate: face, name, job and time here, then what they wrote about themselves. */
function PersonCard({ person, href }: { person: WelcomePersonDto; href: string | null }) {
  const since = useSince()(person.startedOn);
  const facts = [person.jobTitle, since].filter(Boolean).join(", ");
  const inner = (
    <>
      <span className="flex items-center gap-3">
        <Face name={person.displayName} photoUrl={person.photoUrl} size="lg" />
        <span className="grid min-w-0">
          <span className="font-semibold">{person.displayName}</span>
          {facts ? <span className="line-clamp-2 text-sm text-foreground/75">{facts}</span> : null}
        </span>
      </span>
      {person.about ? (
        <span className="line-clamp-3 font-editorial text-base leading-snug italic">“{person.about}”</span>
      ) : null}
    </>
  );
  const className =
    "flex h-full flex-col gap-3 rounded-inset bg-inlay p-5 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring";
  return href ? <a href={href} className={className}>{inner}</a> : <div className={className}>{inner}</div>;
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

/** The person as their colleagues now see them: their face (a photo still to add says so on it), name, job and unit. */
function MeCard({ welcome, onPhoto }: { welcome: MyWelcomeDto; onPhoto: () => void }) {
  const t = useTranslations("home.welcome");
  const me = welcome.me;
  const since = tenure(me.startedOn, new Date());
  const job = me.jobTitle && me.unit ? t("jobIn", { job: me.jobTitle, unit: me.unit }) : me.jobTitle ?? me.unit;
  const facts = [
    me.place ? { key: "place", icon: MapPin, text: me.place } : null,
    since
      ? { key: "since", icon: Clock, text: since.years ? t("years", { count: since.years }) : since.months ? t("months", { count: since.months }) : t("newHere") }
      : null,
  ].filter((fact) => fact !== null);
  return (
    <div className="grid justify-items-center gap-2 text-center">
      <span className="relative mb-2">
        <span className="block rounded-full shadow-[0_0_0_6px_var(--card),0_0_0_7px_var(--border)]">
          <Face name={me.displayName} photoUrl={me.photoUrl} size="2xl" />
        </span>
        {me.photoUrl ? null : (
          <a href={firstWeekHref("photo")} onClick={onPhoto} aria-label={t("addPhoto")}
            className="absolute -end-1 -bottom-1 grid size-9 place-items-center rounded-full bg-primary text-primary-foreground ring-4 ring-card outline-none transition-transform hover:scale-105 focus-visible:ring-ring">
            <Camera aria-hidden className="size-4" />
          </a>
        )}
      </span>
      <p className="font-editorial text-[1.75rem] leading-tight text-foreground">{me.displayName}</p>
      {job ? <p className="type-body text-foreground">{job}</p> : null}
      {facts.length ? (
        <ul className="mt-1 flex flex-wrap justify-center gap-2">
          {facts.map(({ key, icon: Icon, text }) => (
            <li key={key} className="inline-flex items-center gap-1.5 rounded-full bg-inlay px-3 py-1 text-[13px] font-medium text-foreground/85">
              <Icon aria-hidden className="size-3.5 text-muted-foreground" />
              {text}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * The photo, chosen and saved right where they are (B-794): a hidden file input, then Core HR's upload; the welcome and
 * every face of them pick up the new address.
 */
/**
 * The band's actions in a person's first days on Fusion: what's left of their first week (photo, a few words, a first
 * 1:1 with their manager), each done in one click; the everyday actions once it's all done.
 */
export function FirstSteps({
  welcome,
  performance,
  upcoming,
  second = false,
  fallback,
}: {
  welcome: MyWelcomeDto;
  performance: boolean;
  upcoming: readonly FusionUpcoming[];
  /** Beside the band's main button: the first step only, as an outline. */
  second?: boolean;
  fallback: ReactNode;
}) {
  const t = useTranslations("home.quick");
  const me = welcome.me;
  const manager = welcome.manager;
  const booked = manager && upcoming.some((item) => item.kind === "one-on-one" && item.subject?.displayName === manager.displayName);
  // At most two, by what matters first: photo, a first 1:1 with the manager, then a few words. The first in the accent colour.
  const steps = [
    me.photoUrl ? null : { key: "photo", icon: <Camera data-icon="inline-start" aria-hidden />, label: t("photo"), href: firstWeekHref("photo") },
    !performance || !manager || booked
      ? null
      : { key: "book", icon: <OneOnOnes data-icon="inline-start" aria-hidden />, label: t("bookWith", { name: firstName(manager.displayName) }), href: "/performance/one-on-ones" },
    me.hasAbout ? null : { key: "about", icon: <Pencil data-icon="inline-start" aria-hidden />, label: t("about"), href: firstWeekHref("about") },
  ]
    .filter((step) => step !== null)
    .slice(0, second ? 1 : 2)
    .map((step, index) => {
      const variant = index === 0 && !second ? "default" : "outline";
      return (
        <Button key={step.key} asChild variant={variant}>
          <a href={step.href}>{step.icon}{step.label}</a>
        </Button>
      );
    });
  return <>{steps.length ? steps : fallback}</>;
}

/**
 * Your first week on Home (B-795): three cards in a row, each with a picture of its result (their face, their words,
 * them and their manager), ticked by Fusion when it's done (photo there, About written, a 1:1 with the manager on
 * the calendar). Gone once all are done.
 */
export function FirstWeek({
  welcome,
  performance,
  upcoming,
}: {
  welcome: MyWelcomeDto;
  performance: boolean;
  upcoming: readonly FusionUpcoming[];
}) {
  const t = useTranslations("home.welcome.week");
  const format = useFormatter();
  const me = welcome.me;
  const manager = welcome.manager;
  const meeting = manager
    ? upcoming.find((item) => item.kind === "one-on-one" && item.subject?.displayName === manager.displayName)
    : undefined;
  const cards: StepCard[] = [
    {
      key: "photo",
      done: Boolean(me.photoUrl),
      title: me.photoUrl ? t("photoDone") : t("photo"),
      visual: (
        <span className={cn("relative rounded-full p-1.5", me.photoUrl ? "" : "border-2 border-dashed border-foreground/25")}>
          <Face name={me.displayName} photoUrl={me.photoUrl} size="xl" />
          {me.photoUrl ? null : (
            <span className="absolute -end-1 -bottom-1 grid size-7 place-items-center rounded-full bg-primary text-primary-foreground ring-4 ring-inlay [&_svg]:size-3.5">
              <Camera aria-hidden />
            </span>
          )}
        </span>
      ),
      action: (
        <Button asChild size="sm">
          <a href={firstWeekHref("photo")}>{t("add")}</a>
        </Button>
      ),
    },
    {
      key: "about",
      done: me.hasAbout,
      title: me.hasAbout ? t("aboutDone") : t("about"),
      visual: (
        <span className="relative max-w-[15rem] rounded-surface rounded-es-md bg-card px-4 py-3 font-editorial text-base leading-snug italic text-foreground/75 shadow-sm">
          {t("aboutSample", { name: firstName(me.displayName) })}
        </span>
      ),
      action: (
        <Button asChild variant="outline" size="sm">
          <a href={firstWeekHref("about")}>{t("write")}</a>
        </Button>
      ),
    },
  ];
  if (performance && manager)
    cards.push({
      key: "oneOnOne",
      done: Boolean(meeting),
      title: meeting
        ? t("oneOnOneOn", {
            name: firstName(manager.displayName),
            when: format.dateTime(new Date(meeting.at ?? meeting.date), { weekday: "long", day: "numeric", month: "long" }),
          })
        : t("oneOnOne", { name: firstName(manager.displayName) }),
      visual: (
        <span className="flex items-center">
          <span className="rounded-full ring-4 ring-inlay">
            <Face name={manager.displayName} photoUrl={manager.photoUrl} size="xl" />
          </span>
          <span className="z-10 -mx-3 grid h-8 place-items-center rounded-full bg-foreground px-3 text-sm font-bold text-background">
            {t("oneOnOneShort")}
          </span>
          <span className="rounded-full ring-4 ring-inlay">
            <Face name={me.displayName} photoUrl={me.photoUrl} size="xl" />
          </span>
        </span>
      ),
      action: (
        <Button asChild variant="outline" size="sm">
          <a href="/performance/one-on-ones">{t("book")}</a>
        </Button>
      ),
    });
  const done = cards.filter((card) => card.done).length;
  if (done === cards.length) return null;
  return (
    <section aria-labelledby="home-first-week" className="grid gap-4 rounded-surface bg-card p-6 ps-7">
      <header className="flex items-center justify-between gap-4">
        <h2 id="home-first-week" className="type-section-title">{t("title")}</h2>
        <ProgressSegments done={done} total={cards.length} label={t("progress", { done, total: cards.length })} />
      </header>
      <ul className={cn("grid gap-3", cards.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>
        {cards.map((card) => (
          <li
            key={card.key}
            className="relative flex flex-col items-center gap-3 rounded-inset bg-inlay px-5 pt-5 pb-4 text-center"
          >
            {card.done ? (
              <span className="absolute end-4 top-4 grid size-7 place-items-center rounded-full bg-success text-success-foreground [&_svg]:size-4">
                <Check aria-hidden />
              </span>
            ) : null}
            <div className="grid h-24 place-items-center">{card.visual}</div>
            <p className="leading-snug font-semibold text-balance">{card.title}</p>
            <div className="mt-auto">{card.done ? <span className="type-body font-medium text-success">{t("done")}</span> : card.action}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

type StepCard = { key: string; done: boolean; title: string; visual: ReactNode; action: ReactNode };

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
