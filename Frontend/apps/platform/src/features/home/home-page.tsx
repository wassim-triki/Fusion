"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import {
  AlertTriangle,
  LogIn,
  Mail,
  RefreshCw,
  RotateCcw,
  Sparkles,
  UserPlus,
} from "@repo/ds/icons";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@repo/ds/components/ui/tooltip";
import { PageFailure } from "@repo/auth";
import { Segmented } from "@repo/ds/choice";
import { Button } from "@repo/ds/components/ui/button";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { AsyncButton, EmptyPage, FUSION_MODULE_ICONS } from "@repo/ds/shell";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { daysFromToday } from "@repo/ds/lib/dates";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import { useInvitationRecovery } from "@/features/tenants/queries";
import type {
  CompanyActivity,
  CompanySummary,
  FusionServiceName,
} from "@/features/companies/api";
import { CompanyTile } from "@/features/companies/company-tile";
import {
  counted,
  daysSince,
  groupCompanies,
  markOf,
  moduleName,
  MODULES,
  totals,
} from "@/features/companies/model";
import {
  useCompanies,
  useCompanyActivity,
  useFusionHealth,
} from "@/features/companies/queries";
import { companyHref, OPEN_COMPANY_HREF } from "@/features/companies/routes";
import { ExpandedRow, RecoverForm } from "./row-actions";

type Tab = "all" | "needs" | "running" | "paused";
const TABS: Tab[] = ["all", "needs", "running", "paused"];

const PAGE =
  "mx-auto w-full max-w-[1400px] px-11 pt-9 pb-16 max-sm:px-4 max-sm:pt-5";
const GRID = "grid grid-cols-12 gap-4 max-sm:gap-3";
const CARD = "min-w-0 rounded-surface bg-card p-surface";
const WIDE = cn(CARD, "col-span-12 @5xl:col-span-8");
const SIDE = cn(CARD, "col-span-12 @5xl:col-span-4");

/**
 * Platform's Home (B-877, `plans/B-877-platform-home.html`): one card per company that needs Fusion's team, the week,
 * Fusion's own services, every company, and what's due and what happened.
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
    <div aria-busy className={PAGE}>
      <div className="@container">
        <div className={GRID}>
          <Skeleton className="col-span-12 mb-2 h-9 w-56" />
          {[0, 1, 2, 3].map((need) => (
            <div
              key={need}
              className="col-span-12 grid gap-4 rounded-surface bg-card p-5 @2xl:col-span-6 @5xl:col-span-3"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-control" />
                <Skeleton className="h-4 w-28" />
              </div>
              <Skeleton className="h-6 w-36" />
              <Skeleton className="h-control w-28 rounded-control" />
            </div>
          ))}
          <div className={WIDE}>
            <Skeleton className="h-5 w-40" />
            <div className="mt-3 flex items-center gap-9 max-sm:flex-col">
              <Skeleton className="size-47 shrink-0 rounded-full" />
              <div className="flex h-53 w-full flex-1 items-end gap-2">
                {[38, 46, 56, 64, 72, 74, 80, 74, 78, 82, 84, 70].map(
                  (height, week) => (
                    <Skeleton
                      key={week}
                      className="flex-1 rounded-detail"
                      style={{ height: `${height}%` }}
                    />
                  )
                )}
              </div>
            </div>
          </div>
          <div className={cn(SIDE, "flex flex-col gap-5")}>
            <Skeleton className="h-5 w-36" />
            <ServiceTilesSkeleton />
          </div>
          <div className={WIDE}>
            <Skeleton className="mb-4 h-5 w-28" />
            <RowsSkeleton rows={8} />
          </div>
          <div className={SIDE}>
            <Skeleton className="mb-4 h-5 w-24" />
            <RowsSkeleton rows={5} />
          </div>
        </div>
      </div>
    </div>
  );
}

function RowsSkeleton({ rows }: { rows: number }) {
  return (
    <div className="grid">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex h-13 items-center gap-3">
          <Skeleton className="size-6 rounded-detail" />
          <Skeleton className="h-4 w-36" />
          <Skeleton className="ms-auto h-4 w-14" />
        </div>
      ))}
    </div>
  );
}

const firstWord = (value: string) => value.trim().split(/\s+/)[0] ?? value;
const lastOf = (company: CompanySummary) => company.weeks.at(-1)?.signedIn ?? 0;

function Home({ companies }: { companies: CompanySummary[] }) {
  const t = useTranslations("home");
  const [now] = useState(() => new Date());

  if (companies.length === 0)
    return (
      <div className={PAGE}>
        <EmptyPage
          headingLevel={1}
          title={t("empty.title")}
          description={t("empty.description")}
          action={
            <Button asChild>
              <Link href={OPEN_COMPANY_HREF}>{t("open")}</Link>
            </Button>
          }
        />
      </div>
    );

  const needs =
    groupCompanies(companies).find((group) => group.key === "needs")
      ?.companies ?? [];
  const hour = now.getHours();
  const greeting = t(
    `greeting.${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}`
  );

  return (
    <div className={PAGE}>
      <TooltipProvider delayDuration={200}>
        <div className="@container">
          <div className={GRID}>
            <header className="col-span-12 mb-2">
              <h1 className="type-display">
                {needs.length > 0 ? greeting : t("calm", { greeting })}
              </h1>
            </header>
            <Needs companies={needs} now={now} />
            <Week companies={counted(companies)} />
            <FusionItself now={now} />
            <Companies companies={companies} now={now} />
            <Rail
              companies={companies.filter((company) => !company.sandbox)}
              now={now}
            />
          </div>
        </div>
      </TooltipProvider>
    </div>
  );
}

// ── Needs you ─────────────────────────────────────────

const NEED_SPAN: Record<number, string> = {
  1: "",
  2: "@2xl:col-span-6",
  3: "@2xl:col-span-6 @5xl:col-span-4",
};

function Needs({ companies, now }: { companies: CompanySummary[]; now: Date }) {
  const [inviting, setInviting] = useState<string | null>(null);
  const invited = companies.find((company) => company.tenantId === inviting);
  return (
    <>
      {companies.map((company, index) => (
        <NeedCard
          key={company.tenantId}
          company={company}
          now={now}
          first={index === 0}
          className={
            NEED_SPAN[companies.length] ?? "@2xl:col-span-6 @5xl:col-span-3"
          }
          onInvite={() =>
            setInviting((current) =>
              current === company.tenantId ? null : company.tenantId
            )
          }
        />
      ))}
      {invited ? (
        <div className="col-span-12 flex items-center gap-4 rounded-surface bg-card p-5 max-sm:items-start">
          <CompanyTile company={invited} />
          <RecoverForm
            key={invited.tenantId}
            company={invited}
            onClose={() => setInviting(null)}
            className="flex min-w-0 flex-1 flex-wrap items-end gap-x-5 gap-y-3"
          />
        </div>
      ) : null}
    </>
  );
}

/** One company that needs the team: what's wrong in a few words, since when, and the one thing to do. */
function NeedCard({
  company,
  now,
  first,
  className,
  onInvite,
}: {
  company: CompanySummary;
  now: Date;
  first: boolean;
  className?: string;
  onInvite: () => void;
}) {
  const t = useTranslations("home");
  const mark = markOf(company);
  const kind = mark && mark.kind !== "Paused" ? mark.kind : null;
  const since = company.marks.find((entry) => entry.kind === kind)?.since;
  const days = since ? daysSince(since, now) : 0;
  return (
    <article
      className={cn(
        "col-span-12 grid min-w-0 content-between gap-4 rounded-surface bg-card p-5",
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <CompanyTile company={company} />
        <Link
          href={companyHref(company.tenantId)}
          className="min-w-0 flex-1 truncate type-body hover:underline"
        >
          {company.name}
        </Link>
      </div>
      <h2 className="type-section-title">{kind ? t(`need.${kind}`) : ""}</h2>
      <div className="flex items-center justify-between gap-3">
        <NeedAction company={company} first={first} onInvite={onInvite} />
        <span
          className={cn(
            "ms-auto type-control-strong whitespace-nowrap",
            kind === "NoAdministrator" && "text-destructive"
          )}
        >
          {days === 0
            ? t("today")
            : kind === "SignInsFalling"
              ? t("row.weeks", { count: Math.max(1, Math.floor(days / 7)) })
              : t("row.days", { count: days })}
        </span>
      </div>
    </article>
  );
}

/** The one thing Platform can do about it. */
function NeedAction({
  company,
  first,
  onInvite,
}: {
  company: CompanySummary;
  first: boolean;
  onInvite: () => void;
}) {
  const t = useTranslations("home.row");
  const [resent, setResent] = useState(false);
  const resend = useInvitationRecovery("resend");
  const reissue = useInvitationRecovery("reissue");
  const variant = first ? "default" : "outline";
  const invitation = company.invitation;

  if (markOf(company)?.kind === "NoAdministrator")
    return (
      <Button
        variant={variant}
        onClick={onInvite}
      >
        <UserPlus data-icon="inline-start" />
        {t("invite")}
      </Button>
    );

  if (invitation) {
    if (resent)
      return (
        <span className="flex h-control items-center type-control-strong text-success">
          {t("resent")}
        </span>
      );
    const fresh = !invitation.allowedActions.includes("resend");
    if (fresh && !invitation.allowedActions.includes("reissue")) return null;
    const action = fresh ? reissue : resend;
    return (
      <AsyncButton
        variant={variant}
        pending={action.isLoading}
        onClick={async () => {
          try {
            await action.mutateAsync({
              tenantId: company.tenantId,
              invitationId: invitation.invitationId,
            });
            setResent(true);
            toast.success(
              t(fresh ? "reissuedToast" : "resentToast", {
                name: invitation.name,
              })
            );
          } catch {
            toast.error(t("resendFailed"));
          }
        }}
      >
        <RefreshCw data-icon="inline-start" />
        {t(fresh ? "reissue" : "resend")}
      </AsyncButton>
    );
  }

  const admin = company.administrators.find((entry) => entry.canSignIn);
  if (!admin) return null;
  return (
    <Button asChild variant={variant}>
      <a href={`mailto:${admin.email}`}>
        <Mail data-icon="inline-start" />
        {t("write", { name: firstWord(admin.name) })}
      </a>
    </Button>
  );
}

// ── The week ──────────────────────────────────────────

/** Everyone who signed in this week, as a share of the people at open companies, beside the last twelve weeks. */
function Week({ companies }: { companies: CompanySummary[] }) {
  const t = useTranslations("home.week");
  const fmt = useFormat();
  const weeks = totals(companies);
  const signedIn = weeks.at(-1)?.signedIn ?? 0;
  const people = companies
    .filter((company) => company.standing === "Active")
    .reduce((sum, company) => sum + (company.people ?? 0), 0);
  const share = people > 0 ? Math.min(1, signedIn / people) : 0;
  const max = Math.max(1, ...weeks.map((week) => week.signedIn));
  const round = 2 * Math.PI * 88;
  const month = (value: string) => fmt.parts(value, { month: "short" });

  return (
    <section className={cn(WIDE, "flex flex-col gap-3")}>
      <h2 className="type-section-title">{t("title")}</h2>
      <div className="flex flex-1 items-center gap-9 max-sm:flex-col max-sm:gap-4">
        <div className="relative grid size-47 shrink-0 place-items-center text-center">
          <svg
            viewBox="0 0 200 200"
            aria-hidden="true"
            className="absolute inset-0 -rotate-90 fill-none"
          >
            <circle
              cx="100"
              cy="100"
              r="88"
              strokeWidth="9"
              className="stroke-secondary"
            />
            {share > 0 ? (
              <circle
                cx="100"
                cy="100"
                r="88"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${round * share} ${round}`}
                className="stroke-primary"
              />
            ) : null}
          </svg>
          <span className="grid gap-1">
            <b className="type-moment font-medium tabular-nums">
              {fmt.number(signedIn)}
            </b>
            <span className="type-body">
              {t("of", { count: people, people: fmt.number(people) })}
            </span>
          </span>
        </div>
        <div
          role="img"
          aria-label={t("chart", { weeks: weeks.length, now: signedIn })}
          className="flex h-53 min-w-0 flex-1 gap-2 max-sm:w-full max-sm:flex-none max-sm:gap-1"
        >
          {weeks.map((week, index) => {
            const now = index === weeks.length - 1;
            const before = weeks[index - 1];
            const label = now
              ? t("now")
              : before &&
                  index < weeks.length - 2 &&
                  month(before.weekStart) !== month(week.weekStart)
                ? month(week.weekStart)
                : null;
            return (
              <div
                key={week.weekStart}
                className="group flex min-w-0 flex-1 flex-col items-center"
              >
                <div className="flex w-full min-h-0 flex-1 flex-col justify-end">
                  <span
                    className={cn(
                      "pb-1.5 text-center type-control-strong tabular-nums",
                      !now && "opacity-0 group-hover:opacity-100"
                    )}
                  >
                    {fmt.number(week.signedIn)}
                  </span>
                  <span
                    className={cn(
                      "min-h-0.5 rounded-detail transition-colors",
                      now
                        ? "bg-primary"
                        : "bg-primary-tint group-hover:bg-primary/60 dark:bg-primary/30 dark:group-hover:bg-primary/60"
                    )}
                    style={{ height: `${(week.signedIn / max) * 86}%` }}
                  />
                </div>
                <span className="h-6 pt-1.5 type-control whitespace-nowrap">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── Fusion itself ─────────────────────────────────────

const SERVICE_ICONS: Record<FusionServiceName, typeof Sparkles> = {
  SignIn: LogIn,
  CoreHR: FUSION_MODULE_ICONS.core!,
  Performance: FUSION_MODULE_ICONS.performance!,
  Learning: FUSION_MODULE_ICONS.learning!,
  Assistant: Sparkles,
};

/** Each of Fusion's services, asked a moment ago, and the last email it sent. */
function FusionItself({ now }: { now: Date }) {
  const t = useTranslations("home.itself");
  const when = useDay();
  const health = useFusionHealth();
  const email = health.data?.lastEmail ?? null;
  const tiles = health.data
    ? [
        ...health.data.services.map((service) => ({
          key: service.name as string,
          name: t(`services.${service.name}`),
          Icon: SERVICE_ICONS[service.name],
          trouble: service.running ? null : t("down"),
          detail: service.running
            ? t("answered", { count: service.milliseconds })
            : t("noAnswer"),
        })),
        {
          key: "Email",
          name: t("services.Email"),
          Icon: Mail,
          trouble: email && !email.sent ? t("failed") : null,
          detail: email
            ? t(email.sent ? "emailSent" : "emailFailed", {
                when: when(email.at, now),
              })
            : t("noEmail"),
        },
      ]
    : [];
  const troubled = tiles.filter((tile) => tile.trouble).length;

  return (
    <section className={cn(SIDE, "flex flex-col gap-5")}>
      <h2 className="type-section-title">
        {troubled > 0 ? t("troubled", { count: troubled }) : t("title")}
      </h2>
      {health.error && !health.data ? (
        <PageFailure
          size="card"
          error={health.error}
          onRetry={() => void health.refetch()}
        />
      ) : !health.data ? (
        <ServiceTilesSkeleton />
      ) : (
        <ul className="grid flex-1 grid-cols-6 gap-2">
          {tiles.map((tile, index) => (
            <li
              key={tile.key}
              // Five tiles fill their two rows too: three, then two wider.
              className={
                tiles.length === 5 && index > 2 ? "col-span-3" : "col-span-2"
              }
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    className="relative grid h-full min-h-20 content-center justify-items-center gap-2 rounded-control bg-inlay px-1 py-3 text-center type-control outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <tile.Icon aria-hidden="true" className="size-5.5" />
                    {tile.name}
                    {tile.trouble ? (
                      <b className="absolute -top-2 -inset-e-1 rounded-control-sm border border-warning bg-card px-1.5 type-meta-strong text-warning">
                        {tile.trouble}
                      </b>
                    ) : null}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{tile.detail}</TooltipContent>
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ServiceTilesSkeleton() {
  return (
    <div className="grid flex-1 grid-cols-6 gap-2">
      {[0, 1, 2, 3, 4].map((tile) => (
        <Skeleton
          key={tile}
          className={cn(
            "h-full min-h-20 rounded-control",
            tile > 2 ? "col-span-3" : "col-span-2"
          )}
        />
      ))}
    </div>
  );
}

// ── Companies ─────────────────────────────────────────

function tabOf(company: CompanySummary): Tab | null {
  if (company.sandbox || company.standing === "Archived") return null;
  if (company.standing === "Paused") return "paused";
  return company.marks.length > 0 ? "needs" : "running";
}

function Companies({
  companies,
  now,
}: {
  companies: CompanySummary[];
  now: Date;
}) {
  const t = useTranslations("home.table");
  const [tab, setTab] = useState<Tab>("all");
  const [showHidden, setShowHidden] = useState(false);
  const [resuming, setResuming] = useState<string | null>(null);
  const listed = companies.filter((company) => tabOf(company) !== null);
  const hidden = companies.filter((company) => tabOf(company) === null);
  const sandboxes = hidden.filter((company) => company.sandbox).length;
  const inTab = (key: Tab) =>
    key === "all" ? listed : listed.filter((company) => tabOf(company) === key);
  const byUse = (a: CompanySummary, b: CompanySummary) =>
    lastOf(b) - lastOf(a) ||
    (b.people ?? 0) - (a.people ?? 0) ||
    a.name.localeCompare(b.name);
  const rows = [
    ...inTab(tab).sort(byUse),
    ...(showHidden && tab === "all" ? hidden : []),
  ];
  // A module no company has says nothing about any of them.
  const modules = MODULES.filter((entry) =>
    listed.some((company) => company.modules.includes(entry.module))
  );

  return (
    <section className={cn(WIDE, "flex flex-col gap-3 pb-3")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="type-section-title">{t("title")}</h2>
        <Segmented<Tab>
          label={t("show")}
          value={tab}
          onChange={setTab}
          options={TABS.map((key) => ({
            value: key,
            label: (
              <>
                {t(`tabs.${key}`)}
                <span className="tabular-nums">{inTab(key).length}</span>
              </>
            ),
          }))}
        />
      </div>
      {rows.length === 0 ? (
        <p className="py-4 type-body">{t("none")}</p>
      ) : (
        <ul>
          {rows.map((company) => (
            <li key={company.tenantId}>
              <CompanyRow
                company={company}
                modules={modules}
                now={now}
                onResume={() =>
                  setResuming((current) =>
                    current === company.tenantId ? null : company.tenantId
                  )
                }
              />
              {resuming === company.tenantId ? (
                <div className="-mx-surface">
                  <ExpandedRow
                    company={company}
                    expanded={{ tenantId: company.tenantId, kind: "resume" }}
                    onClose={() => setResuming(null)}
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {hidden.length > 0 && tab === "all" ? (
        <Button
          variant="ghost"
          size="sm"
          className="mt-auto self-start"
          onClick={() => setShowHidden((value) => !value)}
        >
          {showHidden
            ? t("hide")
            : t("showHidden", {
                sandboxes,
                archived: hidden.length - sandboxes,
              })}
        </Button>
      ) : null}
    </section>
  );
}

function CompanyRow({
  company,
  modules,
  now,
  onResume,
}: {
  company: CompanySummary;
  modules: typeof MODULES;
  now: Date;
  onResume: () => void;
}) {
  const t = useTranslations("home.table");
  const fmt = useFormat();
  const paused = company.standing === "Paused";
  const tag = company.sandbox
    ? t("sandbox")
    : company.standing === "Archived"
      ? t("archived")
      : paused
        ? t("paused")
        : !company.activatedAt
          ? t("invited")
          : company.people === 0
            ? t("empty")
            : null;
  const peak = Math.max(
    company.people ?? 0,
    ...company.weeks.map((week) => week.signedIn),
    1
  );

  return (
    <div className="relative grid h-13 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-control hover:bg-inlay/50 @2xl:grid-cols-[minmax(0,1fr)_156px_auto_172px] @6xl:gap-x-4 @6xl:grid-cols-[minmax(0,1fr)_232px_auto_172px]">
      <Link
        href={companyHref(company.tenantId)}
        className="flex min-w-0 items-center gap-3 rounded-control type-body font-medium outline-none after:absolute after:inset-0 after:rounded-control focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        <CompanyTile company={company} />
        <span className="truncate">{company.name}</span>
      </Link>
      {tag ? (
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "rounded-control-sm bg-inlay px-2.5 py-1 type-control",
              paused && "max-sm:hidden"
            )}
          >
            {tag}
          </span>
          {paused ? (
            <Button
              size="sm"
              variant="outline"
              className="relative"
              onClick={onResume}
            >
              <RotateCcw data-icon="inline-start" />
              {t("resume")}
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="flex items-center gap-3 @6xl:gap-4">
          <span
            role="img"
            aria-label={t("weeks", { count: company.weeks.length })}
            className="flex h-7 w-17 shrink-0 items-end gap-0.5 @6xl:w-33"
          >
            {company.weeks.map((week, index) => (
              <span
                key={week.weekStart}
                className={cn(
                  "min-h-0.5 flex-1 rounded-full",
                  index === company.weeks.length - 1
                    ? "bg-primary"
                    : "bg-foreground/20"
                )}
                style={{ height: `${(week.signedIn / peak) * 100}%` }}
              />
            ))}
          </span>
          <span className="type-body whitespace-nowrap tabular-nums max-sm:hidden">
            {company.people === null
              ? fmt.number(lastOf(company))
              : t("signedIn", {
                  count: fmt.number(lastOf(company)),
                  people: fmt.number(company.people),
                })}
          </span>
        </div>
      )}
      <ul className="flex gap-1 @max-2xl:hidden">
        {modules.map(({ module }) => {
          const Icon = MODULE_ICONS[module] ?? Sparkles;
          const on = company.modules.includes(module);
          const name = moduleName(module);
          return (
            <li key={module}>
              <Hint text={on ? name : t("moduleOff", { module: name })}>
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-control-sm bg-inlay",
                    !on && "opacity-30"
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" />
                </span>
              </Hint>
            </li>
          );
        })}
      </ul>
      <div className="min-w-0 @max-2xl:hidden">
        <Administrator company={company} now={now} />
      </div>
    </div>
  );
}

const MODULE_ICONS: Record<string, typeof Sparkles> = {
  CoreHR: FUSION_MODULE_ICONS.core!,
  Performance: FUSION_MODULE_ICONS.performance!,
  Learning: FUSION_MODULE_ICONS.learning!,
  Recruitment: FUSION_MODULE_ICONS.recruitment!,
  Interview: FUSION_MODULE_ICONS.interview!,
};

/** More on hover or focus, above the row's own link. */
function Hint({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={text}
          className="relative block rounded-control-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}

/** Who runs the company, or who was invited to. */
function Administrator({
  company,
  now,
}: {
  company: CompanySummary;
  now: Date;
}) {
  const t = useTranslations("home.table");
  const when = useWhen();
  const invited = company.invitation;
  const usable = company.administrators.filter((admin) => admin.canSignIn);
  const admin = usable[0] ?? company.administrators[0];
  if (!invited && usable.length === 0 && company.standing === "Active")
    return (
      <span className="block truncate type-body text-destructive">
        {t("noAdmin")}
      </span>
    );
  const name = invited?.name ?? admin?.name;
  if (!name) return null;
  const state = invited
    ? t("invitedNote")
    : admin?.lastSignInAt
      ? t("seenNote", { when: when(admin.lastSignInAt, now) })
      : t("neverSeen");
  return (
    <Hint text={`${name}: ${state}`}>
      <span className="flex min-w-0 items-center gap-2">
        <PersonAvatar name={name} size="sm" />
        <span className="truncate type-body">{name}</span>
      </span>
    </Hint>
  );
}

// ── Coming up and Latest ──────────────────────────────

function Rail({ companies, now }: { companies: CompanySummary[]; now: Date }) {
  const t = useTranslations("home");
  const day = useDay();
  const activity = useCompanyActivity({ limit: 8 });
  const byId = new Map(companies.map((company) => [company.tenantId, company]));
  const soon = companies
    .flatMap((company) => company.comingUp.map((item) => ({ item, company })))
    .sort((a, b) => a.item.at.localeCompare(b.item.at))
    .slice(0, 4);
  const latest = (activity.data ?? [])
    .filter((entry) => byId.has(entry.tenantId))
    .slice(0, 4);

  return (
    <section className={cn(SIDE, "flex flex-col gap-5")}>
      <div className="grid gap-2">
        <h2 className="type-section-title">{t("comingUp")}</h2>
        {soon.length === 0 ? (
          <p className="type-body">{t("nothingComing")}</p>
        ) : (
          <ul>
            {soon.map(({ item, company }) => (
              <RailLine
                key={`${company.tenantId}-${item.kind}`}
                company={company}
                text={t(`due.${item.kind}`, { company: company.name })}
                when={day(item.at, now)}
              />
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-2">
        <h2 className="type-section-title">{t("latest")}</h2>
        {activity.error ? (
          <PageFailure
            size="row"
            error={activity.error}
            onRetry={() => void activity.refetch()}
          />
        ) : !activity.data ? (
          <RowsSkeleton rows={4} />
        ) : latest.length === 0 ? (
          <p className="type-body">{t("nothingYet")}</p>
        ) : (
          <ul>
            {latest.map((entry, index) => (
              <RailLine
                key={`${entry.occurredAt}-${index}`}
                company={byId.get(entry.tenantId)!}
                text={t(`happened.${entry.event}`, {
                  company: entry.tenantName,
                  module: entry.module ? moduleName(entry.module) : "",
                  count: entry.people ?? 0,
                })}
                when={day(entry.occurredAt, now)}
              />
            ))}
          </ul>
        )}
      </div>
      <Button asChild variant="outline" className="mt-auto">
        <Link href="/activity">{t("allActivity")}</Link>
      </Button>
    </section>
  );
}

function RailLine({
  company,
  text,
  when,
}: {
  company: CompanySummary;
  text: string;
  when: string;
}) {
  return (
    <li>
      <Link
        href={companyHref(company.tenantId)}
        className="flex min-h-13 items-center gap-3 rounded-control type-body outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CompanyTile company={company} size="xs" />
        <span className="min-w-0 flex-1">{text}</span>
        <span className="shrink-0 whitespace-nowrap">{when}</span>
      </Link>
    </li>
  );
}

/** "Today", "Yesterday", "Tuesday" within a week, then the date. */
function useDay() {
  const t = useTranslations("home");
  const fmt = useFormat();
  return (value: string, now: Date) => {
    const days = daysFromToday(value, now) ?? 0;
    if (days === 0) return t("today");
    if (days === -1) return t("yesterday");
    if (days === 1) return t("tomorrow");
    if (Math.abs(days) < 7) return fmt.parts(value, { weekday: "long" });
    return fmt.date(value);
  };
}

// ── Shared with the company page and Activity ─────────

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
