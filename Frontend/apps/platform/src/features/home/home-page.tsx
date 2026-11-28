"use client";

import { Fragment, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  AlertTriangle,
  Blocks,
  ChevronRight,
  Clock,
  History,
  Pause,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "@repo/ds/icons";
import { PageFailure } from "@repo/auth";
import { FusionSymbol } from "@repo/ds/brand";
import { Segmented } from "@repo/ds/choice";
import { Button } from "@repo/ds/components/ui/button";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { Switch } from "@repo/ds/components/ui/switch";
import { EmptyPage } from "@repo/ds/shell";
import { daysFromToday } from "@repo/ds/lib/dates";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import { useInvitationRecovery } from "@/features/tenants/queries";
import type { CompanyActivity, CompanySummary } from "@/features/companies/api";
import { CompanyTile } from "@/features/companies/company-tile";
import {
  counted,
  FOLDED,
  groupCompanies,
  laneFor,
  LANE_W,
  markOf,
  MODULES,
  needsCount,
  totals,
  valueAt,
  weekStartOf,
  type GroupKey,
} from "@/features/companies/model";
import { useCompanies, useCompanyActivity } from "@/features/companies/queries";
import { OPEN_COMPANY_HREF } from "@/features/companies/routes";
import { AllLane, Axis, CompanyLane, HatchPattern } from "./lanes";
import { QuickLook } from "./quick-look";
import { ExpandedRow, Figure, RowAction, type Expanded } from "./row-actions";

type Lens = "timeline" | "modules" | "admins";

/** Where the lanes start inside the card: its padding, the name column and the gap (24 + 260 + 24). */
const LANE_X = 308;
const ROW =
  "grid grid-cols-[260px_480px_minmax(0,1fr)] items-center gap-6 px-6";

/**
 * Platform's Home (B-561, explorer `B-556-platform-explorer.html`, "front"): every company on one timeline, looked at
 * over time, by modules or by administrators; hover any week; rescue, resend and resume in the row; Latest and Coming up.
 */
export function HomePage() {
  const companies = useCompanies();
  if (companies.error)
    return (
      <PageFailure
        error={companies.error}
        onRetry={() => void companies.refetch()}
      />
    );
  if (!companies.data) return <HomeSkeleton />;
  return <Home companies={companies.data} />;
}

/** Home while it loads; also what the route shows while Platform access is checked, so nothing jumps. */
export function HomeSkeleton() {
  return (
    <div aria-busy className="grid gap-[22px] px-10 pt-[30px] pb-14">
      <div className="grid gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-11 w-96" />
        <Skeleton className="h-4 w-[28rem]" />
      </div>
      <Skeleton className="h-[480px] rounded-surface" />
      <Skeleton className="h-56 rounded-surface" />
    </div>
  );
}

function Home({ companies }: { companies: CompanySummary[] }) {
  const t = useTranslations("home");
  const fmt = useFormat();
  const [now] = useState(() => new Date());
  const [lens, setLens] = useState<Lens>("timeline");
  const [range, setRange] = useState<"12" | "4">("12");
  const [query, setQuery] = useState("");
  const [lookAt, setLookAt] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Expanded | null>(null);
  const [hoverAt, setHoverAt] = useState<number | null>(null);
  const [unfolded, setUnfolded] = useState<GroupKey[]>([]);
  const headLane = useRef<HTMLDivElement>(null);

  const weeks = companies[0]?.weeks.map((week) => week.weekStart) ?? [];
  const lane = laneFor(weeks, range === "12" ? 12 : 4, now);
  const shown = counted(companies);
  const sums = totals(shown);
  const thisWeek = sums[sums.length - 1]?.signedIn ?? 0;
  const lastWeek = sums[sums.length - 2]?.signedIn ?? 0;
  const people = shown.reduce((sum, company) => sum + (company.people ?? 0), 0);
  const needs = needsCount(companies);
  const q = query.trim().toLocaleLowerCase();
  const groups = groupCompanies(companies)
    .map((group) => ({
      ...group,
      companies: group.companies.filter(
        (company) => !q || company.name.toLocaleLowerCase().includes(q)
      ),
    }))
    .filter((group) => group.companies.length > 0);
  const hoverWeek = hoverAt === null ? null : weekStartOf(weeks, hoverAt);

  const toggle = (next: Expanded) =>
    setExpanded((current) =>
      current &&
      current.tenantId === next.tenantId &&
      current.kind === next.kind &&
      (current.kind !== "module" ||
        next.kind !== "module" ||
        current.module === next.module)
        ? null
        : next
    );

  function track(event: React.MouseEvent) {
    const svg = headLane.current?.querySelector("svg");
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const x = (event.clientX - box.left) * (LANE_W / box.width);
    if (x < 0 || x > lane.x(lane.end) - 6) return setHoverAt(null);
    setHoverAt(lane.start + (x / LANE_W) * (lane.end - lane.start));
  }

  const labels = (() => {
    if (range === "4")
      return weeks
        .slice(-4)
        .map((week) => ({
          at: new Date(`${week}T00:00:00`).getTime(),
          text: fmt.date(week),
        }));
    const out: { at: number; text: string }[] = [];
    const cursor = new Date(lane.start);
    cursor.setDate(1);
    if (cursor.getTime() < lane.start) cursor.setMonth(cursor.getMonth() + 1);
    while (cursor.getTime() < lane.end) {
      out.push({
        at: cursor.getTime(),
        text: fmt.parts(cursor, { month: "short" }),
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    // The window's first days, named by their month, when the first whole month starts well inside it.
    if (!out[0] || lane.x(out[0].at) > 60)
      out.unshift({
        at: lane.start,
        text: fmt.parts(new Date(lane.start), { month: "short" }),
      });
    return out;
  })();

  if (companies.length === 0)
    return (
      <div className="px-10 pt-[30px] pb-14">
        <EmptyPage
          headingLevel={1}
          title={t("empty.title")}
          description={t("empty.description")}
          action={
            <Button asChild>
              <Link href={OPEN_COMPANY_HREF}>
                <Plus data-icon="inline-start" />
                {t("open")}
              </Link>
            </Button>
          }
        />
      </div>
    );

  const rightFor = (company: CompanySummary): ReactNode => {
    if (hoverAt === null || lens !== "timeline")
      return <RowAction company={company} now={now} onExpand={toggle} />;
    const value = valueAt(company, hoverAt);
    if (value.state !== "signedIn")
      return <Figure value="" caption={t(`week.${value.state}`)} />;
    return (
      <Figure
        value={fmt.number(value.signedIn)}
        of={
          value.people !== null
            ? t("row.of", { people: fmt.number(value.people) })
            : undefined
        }
        caption={t("row.signedIn")}
      />
    );
  };

  return (
    <div className="grid content-start gap-[22px] px-10 pt-[30px] pb-14">
      <div className="flex items-end gap-4">
        <div className="me-auto grid gap-1.5">
          <span className="type-body-secondary text-muted-foreground">
            {fmt.parts(now, { weekday: "long", day: "numeric", month: "long" })}
          </span>
          <h1 className="type-moment">
            {needs > 0 ? t("title.needs", { count: needs }) : t("title.calm")}
          </h1>
          <span className="type-control-strong">
            {t("summary", { people, companies: shown.length })}{" "}
            {t(thisWeek >= lastWeek ? "summaryMore" : "summaryFewer", {
              count: thisWeek,
              diff: Math.abs(thisWeek - lastWeek),
            })}
          </span>
        </div>
        <Button asChild>
          <Link href={OPEN_COMPANY_HREF}>
            <Plus data-icon="inline-start" />
            {t("open")}
          </Link>
        </Button>
      </div>

      <section className="relative overflow-x-auto rounded-surface bg-card pb-[18px]">
        <HatchPattern />
        <div className="flex h-[60px] items-center gap-2.5 px-6">
          <label className="inline-flex h-8 w-[250px] items-center gap-2 rounded-control bg-inlay px-2.5 text-muted-foreground">
            <Search className="size-[15px]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("find")}
              aria-label={t("find")}
              className="w-full border-0 bg-transparent type-control text-foreground outline-none"
            />
          </label>
          <Segmented<Lens>
            tone="quiet"
            size="sm"
            label={t("lens.label")}
            value={lens}
            onChange={(next) => {
              setLens(next);
              setExpanded(null);
              setHoverAt(null);
            }}
            options={[
              {
                value: "timeline",
                label: t("lens.timeline"),
                icon: <History className="size-3.5" />,
              },
              {
                value: "modules",
                label: t("lens.modules"),
                icon: <Blocks className="size-3.5" />,
              },
              {
                value: "admins",
                label: t("lens.admins"),
                icon: <Users className="size-3.5" />,
              },
            ]}
          />
          {lens === "timeline" ? (
            <Segmented<"12" | "4">
              tone="quiet"
              size="sm"
              className="ms-auto"
              label={t("range.label")}
              value={range}
              onChange={setRange}
              options={[
                { value: "12", label: t("range.12") },
                { value: "4", label: t("range.4") },
              ]}
            />
          ) : null}
        </div>

        <div
          className="relative min-w-[1080px]"
          onMouseMove={lens === "timeline" ? track : undefined}
          onMouseLeave={() => setHoverAt(null)}
        >
          {lens === "timeline" ? (
            <>
              <span
                className="pointer-events-none absolute top-10 bottom-0 w-0 border-s-[1.5px] border-primary"
                style={{ left: LANE_X + lane.x(lane.end) }}
              >
                <span className="absolute -top-[18px] -translate-x-1/2 type-meta-strong whitespace-nowrap text-primary-ink">
                  {t("today")}
                </span>
              </span>
              {hoverAt !== null ? (
                <span
                  className="pointer-events-none absolute top-10 bottom-0 z-10 w-0 border-s-[1.5px] border-dashed border-muted-foreground"
                  style={{ left: LANE_X + lane.x(hoverAt) }}
                >
                  {hoverWeek !== null ? (
                    <span className="absolute -top-[22px] -translate-x-1/2 rounded-detail bg-popover px-2 py-0.5 type-meta-strong whitespace-nowrap shadow-overlay">
                      {t("weekOf", { date: fmt.date(new Date(hoverWeek)) })}
                    </span>
                  ) : null}
                </span>
              ) : null}
            </>
          ) : null}

          <div className={cn(ROW, "min-h-10 border-t border-border pt-2")}>
            <span />
            <div ref={headLane}>
              {lens === "timeline" ? (
                <Axis weeks={weeks} lane={lane} labels={labels} />
              ) : lens === "modules" ? (
                <div className="grid grid-cols-6 items-center">
                  {MODULES.map((entry) => (
                    <span
                      key={entry.module}
                      className="grid justify-items-center gap-0.5 text-center type-meta text-muted-foreground"
                    >
                      <span>{entry.name}</span>
                      <span className="tabular-nums">
                        {
                          shown.filter((company) =>
                            company.modules.includes(entry.module)
                          ).length
                        }
                      </span>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-[2fr_1fr_1fr] gap-3 type-meta text-muted-foreground">
                  <span>{t("admins.administrator")}</span>
                  <span>{t("admins.canSignIn")}</span>
                  <span>{t("admins.lastSignedIn")}</span>
                </div>
              )}
            </div>
            <span className="justify-self-end type-meta text-muted-foreground">
              {hoverWeek !== null
                ? t("weekOf", { date: fmt.date(new Date(hoverWeek)) })
                : t("thisWeek")}
            </span>
          </div>

          {lens === "timeline" ? (
            <div className={cn(ROW, "min-h-16")}>
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-control bg-inlay">
                  <FusionSymbol className="h-5 w-auto" />
                </span>
                <div className="grid min-w-0">
                  <b className="truncate font-semibold">{t("all")}</b>
                  <span className="type-meta text-muted-foreground">
                    {t("people", { count: people })}
                  </span>
                </div>
              </div>
              <AllLane companies={shown} lane={lane} />
              <div className="flex justify-end">
                <Figure
                  value={fmt.number(
                    hoverAt === null
                      ? thisWeek
                      : shown.reduce((sum, company) => {
                          const value = valueAt(company, hoverAt);
                          return (
                            sum +
                            (value.state === "signedIn" ? value.signedIn : 0)
                          );
                        }, 0)
                  )}
                  caption={t("row.signedIn")}
                />
              </div>
            </div>
          ) : null}

          {groups.map((group) => {
            const folds = FOLDED.includes(group.key);
            const open = !folds || !!q || unfolded.includes(group.key);
            const title = (
              <>
                <span className="font-semibold">
                  {t(`groups.${group.key}` as `groups.${GroupKey}`)}
                </span>
                <span className="type-meta tabular-nums text-muted-foreground">
                  {group.companies.length}
                </span>
              </>
            );
            return (
            <Fragment key={group.key}>
              {folds && !q ? (
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() =>
                    setUnfolded((current) =>
                      current.includes(group.key)
                        ? current.filter((key) => key !== group.key)
                        : [...current, group.key]
                    )
                  }
                  className="mt-1.5 flex w-full items-baseline gap-2 border-t border-border px-6 pt-3.5 pb-0.5 text-start hover:text-foreground"
                >
                  {title}
                  <ChevronRight
                    className={cn(
                      "size-3.5 self-center text-muted-foreground transition-transform",
                      open && "rotate-90"
                    )}
                  />
                </button>
              ) : (
                <div className="mt-1.5 flex items-baseline gap-2 border-t border-border px-6 pt-3.5 pb-0.5">
                  {title}
                </div>
              )}
              {(open ? group.companies : []).map((company) => (
                <Fragment key={company.tenantId}>
                  <div
                    className={cn(
                      ROW,
                      "min-h-16",
                      company.standing !== "Active" && "opacity-60"
                    )}
                  >
                    <NameCell
                      company={company}
                      onLook={() => setLookAt(company.tenantId)}
                    />
                    {lens === "timeline" ? (
                      <CompanyLane company={company} lane={lane} />
                    ) : lens === "modules" ? (
                      <ModuleCells
                        company={company}
                        onPick={(module) =>
                          toggle({
                            tenantId: company.tenantId,
                            kind: "module",
                            module,
                          })
                        }
                      />
                    ) : (
                      <AdminCells company={company} now={now} />
                    )}
                    <div className="flex items-center justify-end gap-3">
                      {rightFor(company)}
                    </div>
                  </div>
                  {expanded?.tenantId === company.tenantId &&
                  (expanded.kind !== "module" || lens === "modules") ? (
                    <ExpandedRow
                      company={company}
                      expanded={expanded}
                      onClose={() => setExpanded(null)}
                    />
                  ) : null}
                </Fragment>
              ))}
            </Fragment>
            );
          })}
          {q && groups.length === 0 ? (
            <div className="flex items-baseline gap-2 px-6 pt-3.5">
              <span className="type-meta text-muted-foreground">
                {t("noMatch", { query: query.trim() })}
              </span>
              <Button size="sm" variant="ghost" onClick={() => setQuery("")}>
                {t("clear")}
              </Button>
            </div>
          ) : null}
        </div>

        {lens === "timeline" ? (
          <div className="mt-2.5 flex flex-wrap gap-[18px] border-t border-border px-6 pt-3.5 type-meta text-muted-foreground">
            <LegendItem
              icon={
                <circle
                  cx="6"
                  cy="6"
                  r="4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
              }
              label={t("legend.opened")}
            />
            <LegendItem
              icon={<circle cx="6" cy="6" r="4" fill="currentColor" />}
              label={t("legend.activated")}
            />
            <LegendItem
              icon={
                <path
                  d="M6,1 l4.5,5 l-4.5,5 l-4.5,-5 Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              }
              label={t("legend.broughtIn")}
            />
            <LegendItem
              width={26}
              icon={
                <path
                  d="M1,6 C8,1 18,1 25,4 L25,8 C18,11 8,11 1,6 Z"
                  fill="currentColor"
                />
              }
              label={t("legend.share")}
            />
          </div>
        ) : null}
      </section>

      <LatestAndComingUp
        companies={companies.filter((company) => !company.sandbox)}
        now={now}
      />

      <QuickLook
        company={
          companies.find((company) => company.tenantId === lookAt) ?? null
        }
        onClose={() => setLookAt(null)}
      />
    </div>
  );
}

function LegendItem({
  icon,
  label,
  width = 12,
}: {
  icon: ReactNode;
  label: string;
  width?: number;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg width={width} height="12" aria-hidden="true">
        {icon}
      </svg>
      {label}
    </span>
  );
}

function NameCell({
  company,
  onLook,
}: {
  company: CompanySummary;
  onLook: () => void;
}) {
  const t = useTranslations("home.sub");
  const mark = markOf(company);
  const sub =
    mark && mark.kind !== "Paused" ? (
      <span className={mark.tone === "bad" ? "text-destructive" : undefined}>
        {t(mark.kind)}
      </span>
    ) : company.standing === "Archived" ? (
      t("archived")
    ) : company.stage === "PeopleBroughtIn" ? (
      <span className="text-success">
        {t("firstWeek", { count: company.people ?? 0 })}
      </span>
    ) : company.stage === "Activated" ? (
      t("activated")
    ) : company.people === null ? (
      t("unknown")
    ) : (
      t("people", { count: company.people })
    );
  return (
    <button
      type="button"
      onClick={onLook}
      className="flex min-w-0 items-center gap-3 rounded-control text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CompanyTile company={company} />
      <div className="grid min-w-0">
        <b className="truncate font-semibold">{company.name}</b>
        <span className="truncate type-meta text-muted-foreground">{sub}</span>
      </div>
    </button>
  );
}

function ModuleCells({
  company,
  onPick,
}: {
  company: CompanySummary;
  onPick: (module: (typeof MODULES)[number]["module"]) => void;
}) {
  const t = useTranslations("home.modules");
  return (
    <div className="grid grid-cols-6 items-center">
      {MODULES.map((entry) => (
        <span key={entry.module} className="grid justify-items-center">
          <Switch
            checked={company.modules.includes(entry.module)}
            disabled={entry.fixed || company.standing === "Archived"}
            aria-label={t("switch", {
              module: entry.name,
              company: company.name,
            })}
            // The switch only asks; the row under it says what changes and confirms it.
            onCheckedChange={() => onPick(entry.module)}
          />
        </span>
      ))}
    </div>
  );
}

function AdminCells({ company, now }: { company: CompanySummary; now: Date }) {
  const t = useTranslations("home.admins");
  const fmt = useFormat();
  const usable = company.administrators.filter((admin) => admin.canSignIn);
  const first = usable[0] ?? company.administrators[0];
  const last = usable
    .map((admin) => admin.lastSignInAt)
    .filter((value): value is string => !!value)
    .sort()
    .pop();
  const lastDays = last ? -(daysFromToday(last, now) ?? 0) : null;
  return (
    <div className="grid grid-cols-[2fr_1fr_1fr] items-center gap-3">
      <div className="grid min-w-0">
        {company.invitation ? (
          <>
            <b className="truncate font-semibold">{company.invitation.name}</b>
            <span className="type-meta text-warning">{t("invited")}</span>
          </>
        ) : first ? (
          <>
            <b className="truncate font-semibold">{first.name}</b>
            <span
              className={cn(
                "type-meta",
                first.canSignIn ? "text-muted-foreground" : "text-destructive"
              )}
            >
              {first.canSignIn ? t("first") : t("turnedOff")}
            </span>
          </>
        ) : (
          <span className="type-meta text-destructive">{t("none")}</span>
        )}
      </div>
      <span
        className={cn(
          "font-semibold tabular-nums",
          usable.length === 0 && "text-destructive"
        )}
      >
        {usable.length}
      </span>
      <span
        className={cn(
          lastDays !== null && lastDays >= 7 && "text-warning",
          !last && "text-muted-foreground"
        )}
      >
        {!last ? t("never") : lastDays === 0 ? t("today") : fmt.date(last)}
      </span>
    </div>
  );
}

/** "10:42" today, "Yesterday", then the date. */
export function useWhen() {
  const t = useTranslations("home");
  const fmt = useFormat();
  return (value: string, now: Date) => {
    const days = daysFromToday(value, now) ?? 0;
    if (days === 0) return fmt.time(value);
    if (days === -1) return t("yesterday");
    if (days === 1) return t("tomorrow");
    if (days > 1 && days < 7) return fmt.parts(value, { weekday: "long" });
    return fmt.date(value);
  };
}

/** Bolds the company's and the actor's names inside a sentence from the activity feed. */
function emphasise(text: string, names: (string | null)[]): ReactNode[] {
  const wanted = names
    .filter((name): name is string => !!name)
    .sort((a, b) => b.length - a.length);
  if (wanted.length === 0) return [text];
  const pattern = new RegExp(
    `(${wanted.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "g"
  );
  return text.split(pattern).map((part, index) =>
    wanted.includes(part) ? (
      <b key={index} className="font-semibold">
        {part}
      </b>
    ) : (
      part
    )
  );
}

/** One line of the feed; on a company's own page (`own`) without its tile. */
export function ActivityLine({
  entry,
  company,
  now,
  own = false,
}: {
  entry: CompanyActivity;
  company?: CompanySummary;
  now: Date;
  own?: boolean;
}) {
  const when = useWhen();
  return (
    <div className="flex items-center gap-3 border-t border-border py-2.5">
      {own ? null : (
        <CompanyTile
          company={company ?? { name: entry.tenantName, brandColor: null }}
          size="xs"
        />
      )}
      <p className={cn("flex-1 type-body", entry.warn && "text-destructive")}>
        {entry.warn ? (
          <AlertTriangle className="me-1 inline size-3.5 align-[-2px]" />
        ) : null}
        {emphasise(entry.text, [entry.tenantName, entry.actorName])}
      </p>
      <time
        dateTime={entry.occurredAt}
        className="type-meta whitespace-nowrap text-muted-foreground"
      >
        {when(entry.occurredAt, now)}
      </time>
    </div>
  );
}

function LatestAndComingUp({
  companies,
  now,
}: {
  companies: CompanySummary[];
  now: Date;
}) {
  const t = useTranslations("home");
  const when = useWhen();
  const activity = useCompanyActivity({ limit: 4 });
  const resend = useInvitationRecovery("resend");
  const byId = new Map(companies.map((company) => [company.tenantId, company]));
  const soon = companies
    .flatMap((company) => company.comingUp.map((item) => ({ item, company })))
    .sort((a, b) => a.item.at.localeCompare(b.item.at))
    .slice(0, 4);

  return (
    <section className="grid grid-cols-2 gap-10 rounded-surface bg-card px-6 pt-1 pb-[18px]">
      <div>
        <div className="flex items-center gap-2.5 pt-5 pb-3.5">
          <h2 className="type-section-title">{t("latest")}</h2>
          <Button size="sm" variant="ghost" className="ms-auto" asChild>
            <Link href="/activity">
              {t("allActivity")}
              <ChevronRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
        {activity.error ? (
          <PageFailure
            size="row"
            error={activity.error}
            onRetry={() => void activity.refetch()}
          />
        ) : !activity.data ? (
          Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="my-3 h-5" />
          ))
        ) : activity.data.length === 0 ? (
          <p className="border-t border-border py-2.5 type-body text-muted-foreground">
            {t("nothingYet")}
          </p>
        ) : (
          activity.data.map((entry, index) => (
            <ActivityLine
              key={`${entry.occurredAt}-${index}`}
              entry={entry}
              company={byId.get(entry.tenantId)}
              now={now}
            />
          ))
        )}
      </div>
      <div>
        <div className="flex items-center gap-2.5 pt-5 pb-3.5">
          <h2 className="type-section-title">{t("comingUp")}</h2>
        </div>
        {soon.length === 0 ? (
          <p className="border-t border-border py-2.5 type-body text-muted-foreground">
            {t("nothingComing")}
          </p>
        ) : (
          soon.map(({ item, company }) => {
            const invitation = company.invitation;
            const canResend =
              item.kind === "InvitationExpires" &&
              invitation?.allowedActions.includes("resend");
            return (
              <div
                key={`${company.tenantId}-${item.kind}`}
                className="flex items-center gap-3 border-t border-border py-2.5"
              >
                <CompanyTile company={company} size="xs" />
                <p className="flex-1 type-body">
                  {item.kind === "InvitationExpires" ? (
                    <Clock className="me-1 inline size-3.5 align-[-2px] text-warning" />
                  ) : item.kind === "PausedTwoWeeks" ? (
                    <Pause className="me-1 inline size-3.5 align-[-2px] text-muted-foreground" />
                  ) : null}
                  {item.text}{" "}
                  <span className="text-muted-foreground">
                    · {when(item.at, now)}
                  </span>
                </p>
                {canResend ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={resend.isLoading}
                    onClick={async () => {
                      try {
                        await resend.mutateAsync({
                          tenantId: company.tenantId,
                          invitationId: invitation!.invitationId,
                        });
                        toast.success(
                          t("row.resentToast", { name: invitation!.name })
                        );
                      } catch {
                        toast.error(t("row.resendFailed"));
                      }
                    }}
                  >
                    <RefreshCw data-icon="inline-start" />
                    {t("resendNow")}
                  </Button>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
