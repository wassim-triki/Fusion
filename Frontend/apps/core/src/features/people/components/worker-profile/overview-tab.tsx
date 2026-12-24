"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { EmployeeProfileFieldDto, PersonPerformanceSummaryDto } from "@repo/api";
import { Button, Skeleton, Spinner, Textarea, cn } from "@repo/ds";
import { useFormat } from "@repo/ds/lib/use-format";
import { TeamPreview } from "@/features/org-chart/components/team-preview";
import { tourStepDone, useAuth } from "@repo/auth";
import { canAccessEmployeeRoster } from "@/lib/employee-roster-access";
import { Section, Said } from "@repo/ds/shell";
import { ArrowRight, BarChart3, BriefcaseBusiness, Inbox, MapPin, Users } from "@repo/ds/icons";
import { toast } from "@repo/ds/toast";
import { useRefusal } from "@/i18n/words";
import { usePeople, usePeopleFields, useUpdatePeopleAbout } from "../../api/use-people";
import { Monogram } from "../workforce-ui";
import { ProfileFields } from "./profile-fields";
import { JobFacts, ProfileTimeline, type JobFact } from "./job-tab";
import { FIRST_WEEK_SPOTS } from "@/features/guide/first-week-tours";
import type { WorkerProfileReport, WorkerProfileView } from "./worker-profile-view";

const HISTORY_ROWS = 4;
const ANNIVERSARY_WINDOW_DAYS = 60;
const ABOUT_MAX = 1000;

/** The next work anniversary within the window, as its date and the years it marks; none in the first year. */
export function nextAnniversary(start: string | null, today: Date = new Date()): { date: string; years: number } | null {
  if (!start) return null;
  const [y, m, d] = start.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let next = new Date(midnight.getFullYear(), m - 1, d);
  if (next < midnight) next = new Date(midnight.getFullYear() + 1, m - 1, d);
  const years = next.getFullYear() - y;
  const days = Math.round((next.getTime() - midnight.getTime()) / 86_400_000);
  if (years < 1 || days > ANNIVERSARY_WINDOW_DAYS) return null;
  const iso = `${next.getFullYear()}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return { date: iso, years };
}

type Source = "performance" | "core";

/** One row of Coming up, as drawn: when, what, and the module it comes from. */
export interface UpcomingItem {
  key: string;
  /** Sorts the list; null (open asks) goes first. */
  at: string | null;
  when: { top: string; main: ReactNode; today?: boolean };
  title: string;
  meta?: string;
  /** Null where every row comes from the same module, as on Core HR's front page. */
  source: Source | null;
  href?: string;
  /** The person the row is about, after the date (Core HR's front page). */
  face?: ReactNode;
}

/** Coming up from Performance's summary: the viewer's next 1:1 with the person, open asks, the review step due. */
export function performanceUpcoming(
  summary: PersonPerformanceSummaryDto | undefined,
  words: {
    oneOnOne: string;
    asked: (by: string, title: string) => string;
    askedOn: (date: string) => string;
    review: (round: string) => string;
    reviewDue: (date: string) => string;
    open: string;
    today: string;
    month: (iso: string) => string;
    day: (iso: string) => string;
    time: (iso: string) => string;
    date: (iso: string) => string;
  },
  now: Date = new Date()
): UpcomingItem[] {
  if (!summary) return [];
  const items: UpcomingItem[] = [];
  const isToday = (iso: string) => new Date(iso).toDateString() === now.toDateString();
  const meeting = summary.oneOnOne?.nextMeetingAt;
  if (meeting) {
    items.push({
      key: "one-on-one",
      at: meeting,
      when: isToday(meeting)
        ? { top: words.today, main: words.time(meeting), today: true }
        : { top: words.month(meeting), main: words.day(meeting) },
      title: words.oneOnOne,
      meta: words.date(meeting),
      source: "performance",
      href: summary.oneOnOne!.href,
    });
  }
  for (const objective of summary.currentCycle?.objectives ?? []) {
    // Someone who reads the plan here only (no link) doesn't get the person's asks in Coming up.
    if (!objective.openRequest || !objective.href) continue;
    items.push({
      key: `ask-${objective.objectiveId}`,
      at: null,
      when: { top: words.open, main: <Inbox className="mx-auto size-4" aria-hidden /> },
      title: words.asked(objective.openRequest.requestedByName, objective.title),
      meta: words.askedOn(objective.openRequest.requestedAt),
      source: "performance",
      href: objective.href,
    });
  }
  const review = summary.reviews?.current;
  if (review?.dueDate) {
    items.push({
      key: "review",
      at: review.dueDate,
      when: { top: words.month(review.dueDate), main: words.day(review.dueDate) },
      title: words.review(review.reviewRoundName),
      meta: words.reviewDue(review.dueDate),
      source: "performance",
      href: review.href,
    });
  }
  return items;
}

/**
 * Overview (D-01): what the person says about themselves, what's coming up for them from every module, their
 * performance at a glance, then their job and its story. Each section shows only when there is something to show.
 */
export function OverviewTab({
  view,
  canEditAbout,
  isSelf,
  changes,
  upcoming,
  performance,
  timeline,
  jobHref,
  performanceHref,
  checklist,
  teammates,
}: {
  view: WorkerProfileView;
  /** Others on the same manager, for someone without reports. */
  teammates?: WorkerProfileReport[];
  /** The person or whoever changes their personal details. */
  canEditAbout: boolean;
  isSelf: boolean;
  /** Requests and scheduled changes about the person, already as cards. */
  changes: ReactNode[];
  /** Coming up from other modules (Performance). */
  upcoming: UpcomingItem[];
  /** The compact performance summary; undefined when the viewer can't enter Performance. */
  performance?: ReactNode;
  /** Undefined when the viewer may not read the history. */
  timeline?: { isLoading: boolean };
  jobHref?: string;
  performanceHref?: string;
  /** The joining or leaving checklist, shown under About (B-184). */
  checklist?: ReactNode;
}) {
  const t = useTranslations("profile.overview");
  const fields = usePeopleFields(view.employeeKey);
  const { month, day } = useDayParts();
  const anniversary = nextAnniversary(view.employmentStart);
  const rows: UpcomingItem[] = [
    ...upcoming,
    ...(anniversary
      ? [{
          key: "anniversary",
          at: anniversary.date,
          when: { top: month(anniversary.date), main: day(anniversary.date) },
          title: t("anniversary", { count: anniversary.years }),
          meta: t("workAnniversary"),
          source: "core" as const,
        }]
      : []),
  ].sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));

  const recent = view.timeline.slice(0, HISTORY_ROWS);
  const facts: JobFact[] = [
    { label: t("job"), value: view.jobTitle, icon: BriefcaseBusiness },
    { label: t("unit"), value: view.orgUnitName, icon: Users },
    { label: t("place"), value: view.workLocation, icon: MapPin },
  ];
  const hasFacts = facts.some((fact) => fact.value);
  const showsHistory = Boolean(timeline) && (timeline!.isLoading || recent.length > 0);

  const about = view.about || canEditAbout || (fields.data?.some((field) => field.area === "About") ?? false) ? (
    <AboutSection
      view={view}
      canEdit={canEditAbout}
      isSelf={isSelf}
      fields={(fields.data ?? []).filter((field) => field.area === "About")}
    />
  ) : null;
  const comingUp = changes.length > 0 || rows.length > 0 ? (
    <Section title={t("comingUp")} flush>
      {changes.length > 0 ? <div className="grid gap-5 p-surface">{changes}</div> : null}
      {rows.length > 0 ? (
        <ul className={cn("divide-y divide-border", changes.length > 0 && "border-t border-border")}>
          {rows.map((row) => <UpcomingRow key={row.key} item={row} />)}
        </ul>
      ) : null}
    </Section>
  ) : null;

  const history = (
    <Section title={t("jobAndHistory")} action={jobHref ? <SectionLink href={jobHref}>{t("openJob")}</SectionLink> : undefined}>
      {showsHistory ? (
        timeline!.isLoading && recent.length === 0 ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-2/3" />
          </div>
        ) : (
          <ProfileTimeline events={recent} />
        )
      ) : hasFacts ? (
        <JobFacts facts={facts} columns={3} />
      ) : (
        <p className="type-body text-muted-foreground">{t("noJob")}</p>
      )}
    </Section>
  );

  const performanceSection = performance ? (
    <Section title={t("performance")} className="has-[[data-slot=section-body]:empty]:hidden" action={performanceHref ? <SectionLink href={performanceHref}>{t("openPerformance")}</SectionLink> : undefined}>
      {performance}
    </Section>
  ) : null;

  // One main column of stories and, beside it, an unframed sticky rail of people and dates (B-627, as BambooHR or
  // GitHub draw a profile): the rail has no frame, so its height never has to match the column's.
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="grid min-w-0 gap-5">
        {comingUp}
        {about}
        <WhereTheySit view={view} teammates={teammates} />
        {checklist}
        {history}
        {performanceSection}
      </div>
      <ProfileRail view={view} teammates={teammates} />
    </div>
  );
}


/**
 * The rail (B-627), unframed beside the main column: who they report to; their people (a manager's reports, or the
 * manager's team), where "+N more" loads the rest from People for whoever may read it; their next work anniversary.
 */
function ProfileRail({ view, teammates }: { view: WorkerProfileView; teammates?: WorkerProfileReport[] }) {
  const t = useTranslations("profile.rail");
  const tg = useTranslations("profile.glance");
  const leads = view.directReportCount > 0;
  const { user } = useAuth();
  const canLoad = canAccessEmployeeRoster(user);
  const [all, setAll] = useState(false);
  const rest = usePeople({ manager: view.employeeKey, state: "Active", pageSize: 100, sort: "Name", direction: "Asc" }, leads && all);
  const loaded: WorkerProfileReport[] | null = rest.data
    ? rest.data.items.map((row) => ({ name: row.displayName, href: `/people/${row.employeeKey}`, jobTitle: row.work?.jobTitle ?? null, photoUrl: row.photoUrl }))
    : null;
  const people = leads ? (all && loaded ? loaded : view.directReports.slice(0, PEOPLE_SHOWN)) : (teammates ?? []);
  const total = leads ? view.directReportCount : people.length;
  const hidden = total - people.length;
  const managerFirst = view.manager?.name.split(" ")[0];
  const parts = useDayParts();
  const format = useFormat();
  const next = comingAnniversary(view.employmentStart);
  const label = "mb-2 type-meta font-semibold text-muted-foreground";
  return (
    <aside aria-label={t("label", { name: view.displayName })} className="grid gap-5 pt-1 lg:sticky lg:top-20">
      {view.manager ? (
        <div>
          <p className={label}>{tg("reportsTo")}</p>
          <Link href={view.manager.href} className="group flex min-w-0 items-center gap-3 rounded-control py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Monogram name={view.manager.name} photoUrl={view.manager.photoUrl} size="md" />
            <span className="block truncate type-label text-foreground group-hover:underline">{view.manager.name}</span>
          </Link>
        </div>
      ) : null}
      {total > 0 ? (
        <div className={cn(view.manager && "border-t border-border pt-5")}>
          <p className={label}>{leads ? tg("theirPeople") : managerFirst ? tg("managersTeam", { name: managerFirst }) : tg("team")} · {total}</p>
          <ul className="grid gap-1">
            {people.map((person) => (
              <li key={person.href}>
                <Link href={person.href} className="group flex min-w-0 items-center gap-3 rounded-control py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Monogram name={person.name} photoUrl={person.photoUrl} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate type-label text-foreground group-hover:underline">{person.name}</span>
                    {person.jobTitle ? <span className="block truncate type-meta text-muted-foreground">{person.jobTitle}</span> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {leads && hidden > 0 && canLoad ? (
            <Button variant="link" className="mt-1 h-auto p-0 type-label text-primary-ink" disabled={all && rest.isLoading} onClick={() => setAll(true)}>
              {all && rest.isLoading ? <Spinner className="size-3.5" /> : null}
              {t("more", { count: hidden })}
            </Button>
          ) : null}
        </div>
      ) : null}
      {next ? (
        <div className={cn((view.manager || total > 0) && "border-t border-border pt-5")}>
          <p className={label}>{t("dates")}</p>
          <div className="flex items-center gap-3">
            <span aria-hidden className="w-10 shrink-0 overflow-hidden rounded-control bg-card text-center">
              <span className="block bg-primary-tint py-px text-[10px] font-semibold uppercase text-primary-ink">{parts.month(next.date)}</span>
              <span className="block pb-1 text-[15px] font-semibold tabular-nums text-foreground">{parts.day(next.date)}</span>
            </span>
            <span className="min-w-0">
              <span className="block type-label text-foreground">{t("anniversary")}</span>
              <span className="block type-meta text-muted-foreground">{t("anniversaryYears", { count: next.years, date: format.date(next.date) })}</span>
            </span>
          </div>
        </div>
      ) : null}
    </aside>
  );
}

/** The next work anniversary after today, however far: its date and the years it marks. */
function comingAnniversary(start: string | null | undefined): { date: string; years: number } | null {
  if (!start) return null;
  const [y, m, d] = start.slice(0, 10).split("-").map(Number) as [number, number, number];
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  let year = now.getFullYear();
  const at = (yy: number) => `${yy}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  if (at(year) <= today) year += 1;
  return year - y > 0 ? { date: at(year), years: year - y } : null;
}

const PEOPLE_SHOWN = 5;

/**
 * Where they sit (B-632): their spot on the org chart's own cards, three rows at most. A manager heads their team;
 * anyone else sits, selected, among their manager's. Nothing without a manager or a team.
 */
function WhereTheySit({ view, teammates }: { view: WorkerProfileView; teammates?: WorkerProfileReport[] }) {
  const t = useTranslations("profile.overview");
  const keyOf = (href: string) => href.split("/").filter(Boolean).pop() ?? href;
  const leads = view.directReportCount > 0;
  const first = view.displayName.split(" ")[0] ?? view.displayName;
  const self = { key: view.employeeKey, name: view.displayName, title: view.jobTitle };
  const head = leads ? { ...self, unit: view.orgUnitName } : view.manager ? { key: view.manager.employeeKey, name: view.manager.name, title: null, unit: null } : null;
  const team = leads ? view.directReports : (teammates ?? []);
  if (!head || (!leads && team.length === 0)) return null;
  const headFirst = head.name.split(" ")[0] ?? head.name;
  return (
    <Section title={t("whereTheySit", { name: first })} action={<SectionLink href={`/organization?focus=${encodeURIComponent(view.employeeKey)}`}>{t("openOrgChart")}</SectionLink>}>
      <TeamPreview
        manager={head}
        members={team.map((mate) => ({ key: keyOf(mate.href), name: mate.name, title: mate.jobTitle ?? null }))}
        more={leads ? Math.max(0, view.directReportCount - view.directReports.length) : 0}
        moreLabel={(count) => t("moreReportTo", { count, name: headFirst })}
        roles={[]}
        focus={view.employeeKey}
        maxScale={0.78}
      />
    </Section>
  );
}

/** "Dec" and "15" for a when box, in the viewer's language. */
export function useDayParts() {
  const locale = useLocale();
  const at = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return {
    month: (iso: string) => new Intl.DateTimeFormat(locale, { month: "short" }).format(at(iso)),
    day: (iso: string) => new Intl.DateTimeFormat(locale, { day: "numeric" }).format(at(iso)),
  };
}

/** About (D-01): a few lines in the person's own words, in the editorial face; edited in place. */
function AboutSection({
  view,
  canEdit,
  isSelf,
  fields,
}: {
  view: WorkerProfileView;
  canEdit: boolean;
  isSelf: boolean;
  fields: EmployeeProfileFieldDto[];
}) {
  const t = useTranslations("profile.overview");
  const refusal = useRefusal();
  const update = useUpdatePeopleAbout(view.employeeKey);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(view.about ?? "");
  const save = async () => {
    try {
      await update.mutateAsync(draft.trim() || null);
      toast.success(t("aboutSaved"));
      if (draft.trim()) tourStepDone(FIRST_WEEK_SPOTS.about);
      setEditing(false);
    } catch (caught) {
      toast.error(refusal(caught, t("aboutFailed")));
    }
  };
  return (
    <div data-tour={FIRST_WEEK_SPOTS.about}>
    <Section
      id="profile-about"
      title={t("about")}
      action={
        canEdit && !editing && view.about ? (
          <Button writes variant="ghost" size="sm" onClick={() => { setDraft(view.about ?? ""); setEditing(true); }}>
            {t("edit")}
          </Button>
        ) : undefined
      }
    >
      {editing ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Textarea
            aria-label={t("about")}
            value={draft}
            maxLength={ABOUT_MAX}
            rows={4}
            autoFocus
            placeholder={isSelf ? t("aboutPromptSelf") : t("aboutPrompt", { name: view.displayName.split(" ")[0] ?? view.displayName })}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="flex items-center gap-2">
            <Button pending={update.isLoading} writes type="submit" size="sm" disabled={update.isLoading}>{update.isLoading ? t("saving") : t("save")}</Button>
            <Button type="button" size="sm" variant="ghost" disabled={update.isLoading} onClick={() => setEditing(false)}>{t("cancel")}</Button>
            <span className="ms-auto type-meta tabular-nums text-muted-foreground">{draft.length}/{ABOUT_MAX}</span>
          </div>
        </form>
      ) : view.about ? (
        <Said>{view.about}</Said>
      ) : !view.about ? (
        // An empty About is where the words will go (D-120 E2): a quote waiting to be written, the whole of it the way in.
        canEdit ? (
          <button type="button" onClick={() => { setDraft(""); setEditing(true); }}
            className="group flex w-full items-center gap-4 max-sm:flex-wrap rounded-inset border-[1.5px] border-dashed border-border px-4 py-3.5 text-start outline-none transition-colors hover:border-primary hover:bg-primary-tint/40 focus-visible:ring-2 focus-visible:ring-ring">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-tint pt-3 font-editorial text-[2rem] leading-none text-primary-ink">“</span>
            <span className="min-w-0 flex-1 type-body text-foreground">{isSelf ? t("aboutEmptySelf") : t("aboutEmpty")}</span>
            <span className="shrink-0 type-label font-semibold text-primary-ink group-hover:underline max-sm:basis-full">{t("aboutWrite")}</span>
          </button>
        ) : (
          <p className="flex items-center gap-4">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-inlay pt-3 font-editorial text-[2rem] leading-none text-muted-foreground">“</span>
            <span className="type-body text-foreground">{t("aboutEmpty")}</span>
          </p>
        )
      ) : null}
      {fields.length > 0 ? (
        <div className={cn((editing || view.about) && "mt-5 border-t border-border pt-5")}>
          <ProfileFields employeeKey={view.employeeKey} fields={fields} />
        </div>
      ) : null}
    </Section>
    </div>
  );
}

const SOURCE_ICON: Record<Source, typeof Users> = { performance: BarChart3, core: Users };

/** One Coming up row: when, what, and the module it comes from (the person page and the Team page). */
export function UpcomingRow({ item }: { item: UpcomingItem }) {
  const t = useTranslations("profile.overview");
  const Icon = item.source ? SOURCE_ICON[item.source] : null;
  const body = (
    <>
      <span className={cn("grid w-14 shrink-0 place-items-center rounded-control py-1.5 text-center", item.when.today ? "bg-primary-tint text-primary-ink" : "bg-inlay text-foreground")}>
        <small className="type-eyebrow text-muted-foreground">{item.when.top}</small>
        <b className="type-label">{item.when.main}</b>
      </span>
      {item.face}
      <span className="min-w-0 flex-1">
        <span className="block truncate type-label text-foreground">{item.title}</span>
        {item.meta ? <span className="block truncate type-meta text-muted-foreground">{item.meta}</span> : null}
      </span>
      {Icon ? (
        <span className="inline-flex shrink-0 items-center gap-1.5 type-meta text-muted-foreground">
          <Icon className="size-3.5" aria-hidden />
          {item.source === "performance" ? t("fromPerformance") : t("fromCoreHr")}
        </span>
      ) : null}
    </>
  );
  const className = "flex items-center gap-4 px-surface py-3";
  return (
    <li>
      {item.href ? (
        <a href={item.href} className={cn(className, "outline-none transition-colors hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring")}>
          {body}
        </a>
      ) : (
        <div className={className}>{body}</div>
      )}
    </li>
  );
}

function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} scroll={false} className="inline-flex items-center gap-1.5 type-label text-primary-ink underline-offset-4 hover:underline">
      {children}
      <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
    </Link>
  );
}
