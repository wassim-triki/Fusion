"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { PersonAvatar } from "@repo/ds";
import type { PersonLeaveDto } from "@repo/api";
import { LinkTabs, PageContainer, StatusBadge } from "@repo/ds/shell";
import { useFormat } from "@repo/ds/lib/use-format";
import { usePhoto, useTenantSummary } from "@repo/api/query";
import { BriefcaseBusiness, CalendarDays, Clock, Mail, MapPin, Phone, TreePalm, type IconComponent } from "@repo/ds/icons";
import { useSay } from "@repo/ds/lib/say";
import { Monogram, useWorkforceDate } from "../workforce-ui";
import { LeaveMark } from "../leave";
import { formatEmploymentType, tenure, type WorkerProfileReport, type WorkerProfileView } from "./worker-profile-view";

export type ProfileTab = "overview" | "job" | "personal" | "performance" | "documents" | "access";

export interface ProfileTabLink {
  key: ProfileTab;
  label: string;
  href: string;
  icon?: IconComponent;
}

export interface WorkerProfileProps {
  view: WorkerProfileView;
  /** Back navigation above the band (a person's record returns to People). */
  backLink?: ReactNode;
  /** Top-right of the band: the record's actions, then its ⋯ menu. */
  headerActions?: ReactNode;
  /** Chip beside the name after an establishment reveal. */
  nameBadge?: ReactNode;
  /** H1 ref, for focus management after navigation. */
  headingRef?: Ref<HTMLHeadingElement>;
  /** Sits on the photo's edge: change the photo (the person or HR). */
  photoAction?: ReactNode;
  /** The viewer's tabs, in the band. */
  tabs?: ProfileTabLink[];
  currentTab?: ProfileTab;
  /** Others on the same manager, for someone without reports. */
  teammates?: WorkerProfileReport[];
  /** Next to the work email in the band (HR adds or edits it). */
  workEmailAction?: ReactNode;
  /** The current tab's body. */
  children?: ReactNode;
  /** "rail": D-144's other option (the people and employment facts in a rail beside the tab), kept to compare (B-494). */
  design?: "band" | "rail";
}

const BAND_FACES = 3;

/**
 * One person's page (D-144): a band with the photo in its accent ring, the name, their facts (place, time here,
 * contact, leave) and their people (who they report to, their team), then the tabs; the tab's body below, full width.
 */
export function WorkerProfile({
  view,
  backLink,
  headerActions,
  nameBadge,
  headingRef,
  photoAction,
  tabs,
  currentTab,
  teammates,
  workEmailAction,
  children,
  design = "band",
}: WorkerProfileProps) {
  const t = useTranslations("profile");
  const photo = usePhoto(view.photoUrl);
  const parent = parentUnit(view.orgUnitPath);
  const unit = view.orgUnitName ? (parent ? t("band.unitIn", { unit: view.orgUnitName, parent }) : view.orgUnitName) : null;

  return (
    <PageContainer width="wide" className="max-w-6xl pb-16">
      {backLink ? <div className="mb-4">{backLink}</div> : null}

      <section aria-labelledby="profile-name" className="relative z-10 rounded-surface bg-section px-6 pt-6 sm:px-8 sm:pt-7">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="relative shrink-0">
            <PersonAvatar
              name={view.displayName}
              photo={photo}
              size="profile"
              className="size-24 font-editorial text-3xl font-medium ring-[3px] ring-primary ring-offset-4 ring-offset-section sm:size-28 sm:text-[2.5rem]"
            />
            {photoAction ? <div className="absolute -end-1 -bottom-1">{photoAction}</div> : null}
            {view.leave?.now ? <LeaveMark className="absolute -start-1 -bottom-1 size-9 ring-4 ring-section" /> : null}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <h1 id="profile-name" ref={headingRef} tabIndex={-1} className="type-display min-w-0 max-w-full truncate outline-none sm:text-[2.125rem]">
                    {view.displayName}
                  </h1>
                  {view.status.tone !== "success" ? (
                    <StatusBadge tone={view.status.tone} dot>
                      {view.status.label}
                    </StatusBadge>
                  ) : null}
                  {view.leave?.now ? <StatusBadge tone="info" dot>{t("leave.pill")}</StatusBadge> : null}
                  {nameBadge}
                </div>
                {view.jobTitle || unit ? (
                  <p className="mt-1 text-[15px] text-muted-foreground">
                    {[view.jobTitle, unit].filter(Boolean).join(" · ")}
                  </p>
                ) : view.workUnavailable ? (
                  <p className="mt-1 type-body text-muted-foreground">{t("assignment.unavailable")}</p>
                ) : null}
              </div>
              {headerActions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{headerActions}</div> : null}
            </div>
            <Facts view={view} teammates={design === "band" ? teammates : undefined} workEmailAction={workEmailAction} people={design === "band"} />
          </div>
        </div>

        {tabs?.length ? (
          <LinkTabs label={t("tabs.label")} tabs={tabs} current={currentTab ?? tabs[0]!.key} className="mt-6 pb-5" />
        ) : (
          <div className="h-6" />
        )}
      </section>

      {design === "rail" ? (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <Rail view={view} teammates={teammates} />
          <div className="min-w-0">{children}</div>
        </div>
      ) : (
        <div className="mt-6 min-w-0">{children}</div>
      )}
    </PageContainer>
  );
}

function Fact({ icon: Icon, children, title }: { icon: IconComponent; children: ReactNode; title?: string }) {
  return (
    <span title={title} className="inline-flex min-w-0 items-center gap-2 type-body text-foreground">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      {children}
    </span>
  );
}

/** The band's facts (D-144): place, time here, contact, leave; then who they report to and their team, as faces. */
function Facts({ view, teammates, workEmailAction, people = true }: { view: WorkerProfileView; teammates?: WorkerProfileReport[]; workEmailAction?: ReactNode; people?: boolean }) {
  const t = useTranslations("profile.glance");
  const workforceDate = useWorkforceDate();
  const format = useFormat();
  const company = useTenantSummary().data?.name;
  const leads = view.directReportCount > 0;
  // A manager's team is their reports; anyone else's is their manager's, themselves included.
  const faces = leads ? view.directReports : (teammates ?? []);
  const teamSize = leads ? view.directReportCount : faces.length;
  const more = teamSize - Math.min(faces.length, BAND_FACES);
  // "5 years here": the largest whole unit; the exact start is in the tooltip.
  const span = tenure(view.employmentStart);
  const since = span
    ? span.years > 0 ? format.number(span.years, { style: "unit", unit: "year", unitDisplay: "long" })
      : span.months > 0 ? format.number(span.months, { style: "unit", unit: "month", unitDisplay: "long" })
      : format.number(Math.max(span.days, 1), { style: "unit", unit: "day", unitDisplay: "long" })
    : null;
  const started = view.employmentStart ? workforceDate(view.employmentStart, { month: "short" }) : null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2.5">
      {view.workLocation ? <Fact icon={MapPin} title={t("place")}>{view.workLocation}</Fact> : null}
      {since && started ? (
        <Fact icon={Clock} title={company ? t("withCompanySince", { company, date: started }) : t("since", { date: started })}>
          <span className="whitespace-nowrap">{t("here", { tenure: since })}</span>
        </Fact>
      ) : null}
      {view.workEmail ? (
        <Fact icon={Mail}>
          <a href={`mailto:${view.workEmail}`} className="truncate underline-offset-4 hover:underline">{view.workEmail}</a>
          {workEmailAction}
        </Fact>
      ) : workEmailAction ? <Fact icon={Mail}>{workEmailAction}</Fact> : null}
      {view.phone ? <Fact icon={Phone}>{view.phone}</Fact> : null}
      {view.leave ? <LeaveFact leave={view.leave} /> : null}
      {people && (view.manager || teamSize > 0) ? (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {view.manager ? (
            <span className="inline-flex items-center gap-2">
              <span className="type-meta text-muted-foreground">{t("reportsTo")}</span>
              <Link href={view.manager.href} title={view.manager.name} aria-label={t("reportsToName", { name: view.manager.name })}
                className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Monogram name={view.manager.name} photoUrl={view.manager.photoUrl} size="sm" />
              </Link>
            </span>
          ) : null}
          {teamSize > 0 ? (
            <span className="inline-flex items-center gap-2">
              <span className="type-meta text-muted-foreground">
                {leads ? t("theirPeople") : view.manager ? t("managersTeam", { name: view.manager.name.split(" ")[0] ?? view.manager.name }) : t("team")}
              </span>
              <ul className="flex" aria-label={faces.map((mate) => mate.name).join(", ")}>
                {faces.slice(0, BAND_FACES).map((mate) => (
                  <li key={mate.href} className="-ms-1.5 first:ms-0">
                    <Link href={mate.href} title={mate.name} className="block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <Monogram name={mate.name} photoUrl={mate.photoUrl} size="sm" className="border-2 border-section" />
                    </Link>
                  </li>
                ))}
              </ul>
              {more > 0 ? <span className="type-meta font-medium text-primary-ink">+{more}</span> : null}
            </span>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

const RAIL_PEOPLE = 5;

/** D-144's option A, kept to compare (B-494): who they report to, their people, and their employment facts, beside the tab. */
function Rail({ view, teammates }: { view: WorkerProfileView; teammates?: WorkerProfileReport[] }) {
  const t = useTranslations("profile.rail");
  const tg = useTranslations("profile.glance");
  const tj = useTranslations("profile.job");
  const say = useSay("profile");
  const workforceDate = useWorkforceDate();
  const leads = view.directReportCount > 0;
  const people = leads ? view.directReports.slice(0, RAIL_PEOPLE) : (teammates ?? []).slice(0, RAIL_PEOPLE);
  const total = leads ? view.directReportCount : (teammates?.length ?? 0);
  const facts = [
    { icon: CalendarDays, label: tj("started"), value: view.employmentStart ? workforceDate(view.employmentStart, { month: "short" }) : null },
    { icon: BriefcaseBusiness, label: tj("type"), value: view.employmentType ? formatEmploymentType(view.employmentType, { say }) : null },
    { icon: MapPin, label: tg("place"), value: view.workLocation },
  ].filter((fact) => fact.value);
  return (
    <aside aria-label={t("label", { name: view.displayName })} className="grid gap-5 rounded-surface bg-card p-5 lg:sticky lg:top-6">
      <div className="grid gap-2">
        <p className="type-meta text-muted-foreground">{tg("reportsTo")}</p>
        {view.manager ? (
          <Link href={view.manager.href} className="group flex min-w-0 items-center gap-3 rounded-control bg-inlay px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Monogram name={view.manager.name} photoUrl={view.manager.photoUrl} size="md" />
            <span className="truncate type-label text-foreground group-hover:underline">{view.manager.name}</span>
          </Link>
        ) : (
          <p className="type-body text-muted-foreground">{t("noManager")}</p>
        )}
      </div>
      {people.length > 0 ? (
        <div className="grid gap-2">
          <p className="type-meta text-muted-foreground">
            {leads ? tg("theirPeople") : view.manager ? tg("managersTeam", { name: view.manager.name.split(" ")[0] ?? view.manager.name }) : tg("team")}
          </p>
          {people.map((person) => (
            <Link key={person.href} href={person.href} className="group flex min-w-0 items-center gap-2.5 outline-none focus-visible:rounded-control focus-visible:ring-2 focus-visible:ring-ring">
              <Monogram name={person.name} photoUrl={person.photoUrl} size="sm" />
              <span className="min-w-0">
                <span className="block truncate type-label text-foreground group-hover:underline">{person.name}</span>
                {person.jobTitle ? <span className="block truncate type-meta text-muted-foreground">{person.jobTitle}</span> : null}
              </span>
            </Link>
          ))}
          {total > people.length ? <p className="type-label text-primary-ink">{t("more", { count: total - people.length })}</p> : null}
        </div>
      ) : null}
      {facts.length > 0 ? (
        <dl className="grid gap-3">
          {facts.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-control bg-inlay text-muted-foreground"><Icon className="size-4" aria-hidden /></span>
              <span className="min-w-0">
                <dt className="type-meta text-muted-foreground">{label}</dt>
                <dd className="truncate type-label text-foreground">{value}</dd>
              </span>
            </div>
          ))}
        </dl>
      ) : null}
    </aside>
  );
}

/** Leave in the band: the type (or "On leave") and the day they are back; scheduled leave says when it starts. */
function LeaveFact({ leave }: { leave: PersonLeaveDto }) {
  const t = useTranslations("profile.leave");
  const format = useFormat();
  const top = leave.now
    ? leave.type ?? t("now")
    : leave.type ? t("typeFrom", { type: leave.type, date: format.date(leave.from) }) : t("from", { date: format.date(leave.from) });
  const back = leave.back ? t("back", { date: format.date(leave.back, { weekday: true }) }) : t("backOpen");
  return (
    <Fact icon={TreePalm}>
      <span className="text-info">{top}</span>
      <span className="text-muted-foreground">· {back}</span>
    </Fact>
  );
}

/** "Product & Engineering" from "Group / Product & Engineering / Product". */
function parentUnit(path: string | null): string | null {
  const parts = path?.split("/").map((part) => part.trim()).filter(Boolean) ?? [];
  return parts.length >= 2 ? parts[parts.length - 2]! : null;
}

/** "6 years, 4 months" (long) or "6y 4m" (narrow), in the viewer's language; days only in the first month. */
export function useTenure() {
  const format = useFormat();
  const locale = useLocale();
  return (from: string | null | undefined, style: "long" | "narrow" = "long"): string | null => {
    const span = tenure(from);
    if (!span) return null;
    const unit = (value: number, name: "year" | "month" | "day") =>
      format.number(value, { style: "unit", unit: name, unitDisplay: style });
    const parts = [
      span.years > 0 ? unit(span.years, "year") : null,
      span.months > 0 ? unit(span.months, "month") : null,
    ].filter((part): part is string => Boolean(part));
    if (parts.length === 0) return unit(Math.max(span.days, 1), "day");
    return new Intl.ListFormat(locale, { type: "unit", style }).format(parts);
  };
}
