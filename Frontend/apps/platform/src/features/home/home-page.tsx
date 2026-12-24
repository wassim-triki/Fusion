"use client";

import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import {
  AlertTriangle,
  ArrowRight,
  CircleCheck,
  Copy,
  LogIn,
  Mail,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Users,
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
import { AsyncButton } from "@repo/ds/shell";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { EmptyPage, FUSION_MODULE_ICONS, StatusBadge, type StatusTone } from "@repo/ds/shell";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { daysFromToday } from "@repo/ds/lib/dates";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import { useInvitationRecovery } from "@/features/tenants/queries";
import type { CompanyActivity, CompanySummary } from "@/features/companies/api";
import { CompanyTile } from "@/features/companies/company-tile";
import {
  counted,
  daysSince,
  groupCompanies,
  markOf,
  MODULES,
  totals,
} from "@/features/companies/model";
import { useCompanies, useCompanyActivity } from "@/features/companies/queries";
import { companyHref, OPEN_COMPANY_HREF } from "@/features/companies/routes";
import { ExpandedRow, type Expanded } from "./row-actions";

type Tab = "all" | "needs" | "running" | "paused";

/**
 * Platform's Home (B-574, drawing "Mix2" in `plans/B-573-platform-canvas/`): what needs Fusion's team as one action
 * list, the week across Fusion, Fusion itself, every company in one table, what happened and what's due around today.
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
    <div aria-busy className="grid gap-7 px-11 pt-9 pb-16 max-sm:grid-cols-1 max-sm:gap-5 max-sm:px-4 max-sm:pt-5">
      <section className="grid gap-6 rounded-surface bg-card p-surface">
        <div className="flex items-center gap-6 ps-2 max-sm:gap-4 max-sm:ps-0">
          <Skeleton className="size-[88px] shrink-0 rounded-full" />
          <div className="grid gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-10 w-72" />
            <div className="flex gap-2">
              <Skeleton className="h-8 w-32 rounded-full" />
              <Skeleton className="h-8 w-28 rounded-full" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(290px,1fr))] gap-4">
          {[0, 1, 2].map((need) => (
            <div key={need} className="flex h-52 flex-col gap-3 rounded-surface bg-inlay p-[22px] [&_[data-slot=skeleton]]:bg-foreground/10">
              <div className="mb-2 flex items-center gap-3">
                <Skeleton className="size-9 rounded-control" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="ms-auto h-5 w-14 rounded-full" />
              </div>
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="mt-auto h-9 w-36 rounded-control" />
            </div>
          ))}
        </div>
      </section>
      <div className="flex gap-4">
        <div className="flex h-[342px] min-w-0 flex-1 flex-col gap-4 rounded-surface bg-card p-surface">
          <Skeleton className="h-5 w-32" />
          <div className="flex min-h-0 flex-1 gap-10">
            <div className="grid w-52 content-start gap-3">
              <Skeleton className="h-12 w-14" />
              <Skeleton className="h-3.5 w-44" />
              <Skeleton className="h-3.5 w-32" />
            </div>
            <div className="flex flex-1 items-end gap-1.5">
              {[38, 46, 56, 64, 72, 74, 80, 74, 74, 40, 14, 8].map((height, week) => (
                <Skeleton key={week} className="flex-1 rounded-b-none" style={{ height: `${height}%` }} />
              ))}
            </div>
          </div>
        </div>
        <div className="flex w-[300px] flex-col gap-5 rounded-surface bg-card p-surface">
          <Skeleton className="h-5 w-28" />
          <div className="flex items-center gap-3.5"><Skeleton className="size-11 rounded-full" /><Skeleton className="h-4 w-36" /></div>
          <div className="grid divide-y divide-border rounded-control bg-inlay px-4 [&_[data-slot=skeleton]]:bg-foreground/10">
            {[0, 1, 2].map((line) => (
              <div key={line} className="flex h-11 items-center justify-between"><Skeleton className="h-3.5 w-20" /><Skeleton className="h-3.5 w-14" /></div>
            ))}
          </div>
        </div>
      </div>
      <div className="rounded-surface bg-card px-surface py-3">
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="flex h-16 items-center gap-3.5 border-t border-border first:border-t-0">
            <Skeleton className="size-9 rounded-control" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="ms-auto h-4 w-28" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

const firstWord = (value: string) => value.trim().split(/\s+/)[0] ?? value;
const lastOf = (company: CompanySummary) =>
  company.weeks[company.weeks.length - 1]?.signedIn ?? 0;
const beforeOf = (company: CompanySummary) =>
  company.weeks[company.weeks.length - 2]?.signedIn ?? 0;

function Home({ companies }: { companies: CompanySummary[] }) {
  const t = useTranslations("home");
  const fmt = useFormat();
  const [now] = useState(() => new Date());
  const [expanded, setExpanded] = useState<Expanded | null>(null);

  const shown = counted(companies);
  const groups = groupCompanies(companies);
  const needs = groups.find((group) => group.key === "needs")?.companies ?? [];
  const sums = totals(shown);
  const thisWeek = sums[sums.length - 1]?.signedIn ?? 0;
  const lastWeek = sums[sums.length - 2]?.signedIn ?? 0;
  const people = shown.reduce((sum, company) => sum + (company.people ?? 0), 0);

  const toggle = (next: Expanded) =>
    setExpanded((current) =>
      current?.tenantId === next.tenantId && current.kind === next.kind
        ? null
        : next
    );

  if (companies.length === 0)
    return (
      <div className="px-11 pt-9 pb-16 max-sm:px-4 max-sm:pt-5">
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

  return (
    <div className="grid content-start gap-7 px-11 pt-9 pb-16 max-sm:grid-cols-1 max-sm:gap-5 max-sm:px-4 max-sm:pt-5">
      <section className="grid gap-6 rounded-surface bg-card p-surface">
      <header className="flex items-center gap-8">
        <div className="flex min-w-0 items-center gap-6 ps-2 max-sm:gap-4 max-sm:ps-0">
          <WeekRing share={people > 0 ? thisWeek / people : 0} />
          <div className="grid min-w-0 gap-1">
            <span className="type-body-secondary text-muted-foreground">
              {fmt.parts(now, { weekday: "long", day: "numeric", month: "long" })}
            </span>
            <h1 className="type-display">
              {t(
                `greeting.${now.getHours() < 12 ? "morning" : now.getHours() < 18 ? "afternoon" : "evening"}`
              )}
            </h1>
            <span className="mt-2 flex flex-wrap items-center gap-2">
              {needs.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-subtle px-3 py-1 type-control-strong text-warning">
                  <AlertTriangle aria-hidden="true" className="size-4" />
                  {t("head.needs", { count: needs.length })}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 type-control-strong text-success">
                  <CircleCheck aria-hidden="true" className="size-4" />
                  {t("title.calm")}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-inlay px-3 py-1 type-control text-muted-foreground">
                <Users aria-hidden="true" className="size-4" />
                {t("head.week", {
                  count: fmt.number(thisWeek),
                  people: fmt.number(people),
                })}
              </span>
            </span>
          </div>
        </div>
      </header>

      {needs.length > 0 ? (
        <div aria-label={t("title.needs")} className="grid gap-4">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(290px,1fr))] gap-4">
            {needs.map((company) => (
              <NeedCard
                key={company.tenantId}
                company={company}
                now={now}
                onExpand={toggle}
              />
            ))}
          </div>
          {needs.map((company) =>
            expanded?.tenantId === company.tenantId ? (
              <div key={company.tenantId} className="rounded-surface bg-inlay py-2">
                <ExpandedRow
                  company={company}
                  expanded={expanded}
                  onClose={() => setExpanded(null)}
                />
              </div>
            ) : null
          )}
        </div>
      ) : null}
      </section>

      <section className="flex flex-wrap items-stretch gap-4">
        <AcrossFusion
          companies={shown}
          sums={sums}
          people={people}
          thisWeek={thisWeek}
          lastWeek={lastWeek}
        />
        <FusionItself companies={shown} />
      </section>

      <CompaniesTable
        companies={companies}
        now={now}
        expanded={expanded}
        onExpand={toggle}
        onClose={() => setExpanded(null)}
      />

      <section className="flex flex-wrap items-stretch gap-4">
        <ModulesPanel companies={shown} />
        <AroundPanel companies={companies.filter((c) => !c.sandbox)} now={now} />
      </section>
    </div>
  );
}

// ── Needs you ─────────────────────────────────────────

/** This week's sign-ins as a share of everyone, drawn as a ring. */
function WeekRing({ share }: { share: number }) {
  const t = useTranslations("home.head");
  const r = 54;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-[104px] shrink-0 place-items-center">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="8" className="stroke-primary-tint" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${c * share} ${c}`}
          className="stroke-primary"
        />
      </svg>
      <span className="grid justify-items-center">
        <b className="type-panel-title tabular-nums">{Math.round(share * 100)}%</b>
        <span className="type-meta text-muted-foreground">{t("ring")}</span>
      </span>
    </div>
  );
}

/** How long a company has needed the team, in days; null when it is blocked (no administrator). */
function needAge(company: CompanySummary, now: Date): number | null {
  if (markOf(company)?.kind === "NoAdministrator") return null;
  return daysSince(
    company.invitation
      ? (company.marks[0]?.since ?? company.openedAt)
      : (company.activatedAt ?? company.openedAt),
    now
  );
}

/** One thing Fusion's team has to do, as a card: the company, what's wrong and why it matters, the action. */
function NeedCard({
  company,
  now,
  onExpand,
}: {
  company: CompanySummary;
  now: Date;
  onExpand: (next: Expanded) => void;
}) {
  const t = useTranslations("home");
  const when = useWhen();
  const fmt = useFormat();
  const mark = markOf(company);
  const kind = mark?.kind === "Paused" ? null : (mark?.kind ?? null);
  const bad = mark?.tone === "bad";
  const invitation = company.invitation;
  const admin = company.administrators[0];
  const invitee = firstWord(invitation?.name ?? "");

  const days = needAge(company, now);
  const age =
    days === null ? t("need.blockedChip") : t("row.days", { count: days });

  const why = (() => {
    const expires = invitation ? when(invitation.expiresAt, now) : "";
    if (
      invitation?.lastDeliveryOutcome === "Failed" &&
      kind === "WaitingOnAdministrator"
    )
      return t("need.why.InvitationNotDelivered", { name: invitee, when: expires });
    switch (kind) {
      case "NoAdministrator":
        return t("need.why.NoAdministrator", { count: lastOf(company) });
      case "InvitationNotDelivered":
        return t("need.why.InvitationNotDelivered", { name: invitee, when: expires });
      case "InvitationExpired":
        return t("need.why.InvitationExpired", { name: invitee, when: expires });
      case "InvitationRevoked":
        return t("need.why.InvitationRevoked", { name: invitee });
      case "WaitingOnAdministrator":
        return t("need.why.WaitingOnAdministrator", { name: invitee, when: expires });
      case "NothingBroughtIn":
        return t("need.why.NothingBroughtIn", {
          name: firstWord(admin?.name ?? ""),
          when: company.activatedAt ? fmt.date(company.activatedAt) : "",
        });
      default:
        return "";
    }
  })();

  return (
    <article className="flex flex-col gap-4 rounded-surface bg-inlay p-[22px]">
      <div className="flex items-center gap-3">
        <CompanyTile company={company} />
        <Link
          href={companyHref(company.tenantId)}
          className="min-w-0 truncate font-semibold hover:underline"
        >
          {company.name}
        </Link>
        <span
          className={cn(
            "ms-auto rounded-full px-2.5 py-0.5 type-meta-strong whitespace-nowrap",
            bad
              ? "bg-destructive/10 text-destructive"
              : "bg-warning-subtle text-warning"
          )}
        >
          {age}
        </span>
      </div>
      <div className="grid gap-1.5">
        <h3 className="type-panel-title">{kind ? t(`sub.${kind}`) : ""}</h3>
        <p className="type-body text-muted-foreground">{why}</p>
      </div>
      <div className="mt-auto">
        <NeedAction company={company} onExpand={onExpand} />
      </div>
    </article>
  );
}

/** The one thing Platform can do about what's wrong; each says what happens (memory actions-say-what-happens). */
function NeedAction({
  company,
  onExpand,
  size = "default",
}: {
  company: CompanySummary;
  onExpand: (next: Expanded) => void;
  size?: "default" | "sm";
}) {
  const t = useTranslations("home.row");
  const [resent, setResent] = useState(false);
  const resend = useInvitationRecovery("resend");
  const reissue = useInvitationRecovery("reissue");
  const mark = markOf(company);
  const invitation = company.invitation;
  const admin = company.administrators[0];

  if (company.standing === "Paused")
    return (
      <Button
        size={size}
        variant="outline"
        onClick={() => onExpand({ tenantId: company.tenantId, kind: "resume" })}
      >
        <RotateCcw data-icon="inline-start" />
        {t("resume")}
      </Button>
    );

  if (mark?.kind === "NoAdministrator")
    return (
      <Button
        size={size}
        onClick={() => onExpand({ tenantId: company.tenantId, kind: "recover" })}
      >
        <RotateCcw data-icon="inline-start" />
        {t("recover")}
      </Button>
    );

  if (invitation) {
    if (resent)
      return (
        <span className="type-control-strong text-success">{t("resent")}</span>
      );
    const action = invitation.allowedActions.includes("resend")
      ? resend
      : invitation.allowedActions.includes("reissue")
        ? reissue
        : null;
    if (!action) return null;
    const fresh = action === reissue;
    return (
      <AsyncButton
        size={size}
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
        {fresh
          ? t("reissue")
          : t("resendTo", { name: firstWord(invitation.name) })}
      </AsyncButton>
    );
  }

  if (mark?.kind === "NothingBroughtIn" && admin)
    return (
      <Button
        size={size}
        onClick={() => {
          void navigator.clipboard
            ?.writeText(admin.email)
            .catch(() => undefined);
          toast.success(t("emailCopied", { name: admin.name }));
        }}
      >
        <Copy data-icon="inline-start" />
        {t("copyEmail", { name: firstWord(admin.name) })}
      </Button>
    );

  return null;
}

// ── Across Fusion and Fusion itself ───────────────────

function AcrossFusion({
  companies,
  sums,
  people,
  thisWeek,
  lastWeek,
}: {
  companies: CompanySummary[];
  sums: { weekStart: string; signedIn: number }[];
  people: number;
  thisWeek: number;
  lastWeek: number;
}) {
  const t = useTranslations("home.across");
  const fmt = useFormat();
  const max = Math.max(1, ...sums.map((week) => week.signedIn));
  const diff = thisWeek - lastWeek;
  const movers = companies
    .map((company) => ({ company, change: lastOf(company) - beforeOf(company) }))
    .filter((entry) => (diff < 0 ? entry.change < 0 : entry.change > 0))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, 2);

  return (
    <div className="flex min-w-0 flex-[999_1_560px] flex-wrap gap-x-10 gap-y-6 rounded-surface bg-card p-surface">
      <div className="flex flex-[1_1_220px] flex-col gap-5">
        <h2 className="type-section-title">{t("title")}</h2>
        <div className="grid gap-1">
          <span className="type-metric-lg tabular-nums">
            {fmt.number(thisWeek)}
          </span>
          <span className="type-body text-muted-foreground">
            {t("of", { people: fmt.number(people) })}
          </span>
          {diff !== 0 ? (
            <span
              className={cn(
                "mt-1 type-control-strong",
                diff < 0 ? "text-destructive" : "text-success"
              )}
            >
              {diff < 0 ? "↓" : "↑"}{" "}
              {t(diff < 0 ? "fewer" : "more", { count: Math.abs(diff) })}
            </span>
          ) : null}
        </div>
        {movers.length > 0 ? (
          <div className="mt-auto grid gap-2.5">
            <span className="type-meta text-muted-foreground">
              {t(diff < 0 ? "dropFrom" : "riseFrom")}
            </span>
            <ul className="grid gap-2">
              {movers.map((entry) => (
                <li key={entry.company.tenantId}>
                  <Link
                    href={companyHref(entry.company.tenantId)}
                    className="flex items-center gap-2.5 type-body hover:underline"
                  >
                    <CompanyTile company={entry.company} size="xs" />
                    <span className="min-w-0 truncate">{entry.company.name}</span>
                    <span
                      className={cn(
                        "ms-auto type-control-strong tabular-nums",
                        entry.change < 0 ? "text-destructive" : "text-success"
                      )}
                    >
                      {entry.change > 0 ? "+" : "−"}
                      {fmt.number(Math.abs(entry.change))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      <figure
        className="m-0 flex min-w-0 flex-[999_1_380px] flex-col justify-end gap-3"
        role="img"
        aria-label={t("chartLabel", { weeks: sums.length, now: thisWeek })}
      >
        <div className="flex h-[200px] items-end gap-[clamp(4px,1.2%,12px)]">
          {sums.map((week, index) => {
            const last = index === sums.length - 1;
            return (
              <div
                key={week.weekStart}
                className="group relative flex h-full flex-1 flex-col justify-end"
              >
                <span
                  className={cn(
                    "pb-1.5 text-center type-meta-strong tabular-nums",
                    last
                      ? "text-foreground"
                      : "text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                  )}
                >
                  {fmt.number(week.signedIn)}
                </span>
                <div
                  className={cn(
                    "rounded-t-control rounded-b-detail transition-colors",
                    last
                      ? "bg-primary"
                      : "bg-primary-tint group-hover:bg-primary/45"
                  )}
                  style={{ height: `${Math.max((week.signedIn / max) * 80, 1.5)}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="flex gap-[clamp(4px,1.2%,12px)] type-meta text-muted-foreground">
          {sums.map((week, index) => {
            const last = index === sums.length - 1;
            const shown = last || (index % 4 === 0 && index < sums.length - 2);
            return (
              <span
                key={week.weekStart}
                className={cn(
                  "flex-1 text-center whitespace-nowrap",
                  last && "text-foreground"
                )}
              >
                {shown ? (last ? t("thisWeek") : fmt.date(week.weekStart)) : null}
              </span>
            );
          })}
        </div>
      </figure>
    </div>
  );
}

/** What Fusion can say about itself from what it just read: sign-in answered, Core HR answered, invitations delivered. */
function FusionItself({ companies }: { companies: CompanySummary[] }) {
  const t = useTranslations("home.itself");
  const coreHrDown = companies.some(
    (company) => company.activatedAt && company.people === null
  );
  const undelivered = companies.filter(
    (company) =>
      company.invitation?.lastDeliveryOutcome === "Failed" ||
      company.marks.some((mark) => mark.kind === "InvitationNotDelivered")
  ).length;
  const lines = [
    { name: t("signIn"), Icon: LogIn, ok: true, note: t("running") },
    {
      name: t("coreHr"),
      Icon: Users,
      ok: !coreHrDown,
      note: coreHrDown ? t("unreachable") : t("running"),
    },
    {
      name: t("email"),
      Icon: Mail,
      ok: undelivered === 0,
      note:
        undelivered === 0
          ? t("delivered")
          : t("notDelivered", { count: undelivered }),
    },
  ];
  const troubled = lines.filter((line) => !line.ok).length;
  return (
    <div className="flex flex-[1_1_300px] flex-col gap-6 rounded-surface bg-card p-surface">
      <h2 className="type-section-title">{t("title")}</h2>
      <div className="flex items-center gap-4">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-full",
            troubled ? "bg-warning-subtle text-warning" : "bg-success-subtle text-success"
          )}
        >
          {troubled ? (
            <AlertTriangle className="size-6" />
          ) : (
            <CircleCheck className="size-6" />
          )}
        </span>
        <span className="type-panel-title">
          {troubled ? t("troubled", { count: troubled }) : t("allRunning")}
        </span>
      </div>
      <ul className="grid divide-y divide-border rounded-control bg-inlay px-4">
        {lines.map((line) => (
          <li
            key={line.name}
            className="flex items-center gap-3 py-3 type-body whitespace-nowrap"
          >
            <line.Icon
              aria-hidden="true"
              className={cn(
                "size-[18px] shrink-0",
                line.ok ? "text-muted-foreground" : "text-warning"
              )}
            />
            <span>{line.name}</span>
            <span
              className={cn(
                "ms-auto type-body-secondary",
                line.ok ? "text-success" : "text-warning"
              )}
            >
              {line.note}
            </span>
          </li>
        ))}
      </ul>
      <Link
        href="/activity"
        className="mt-auto flex items-center gap-1.5 type-control-strong hover:underline"
      >
        {t("activity")}
        <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
      </Link>
    </div>
  );
}

// ── Companies ─────────────────────────────────────────

function tabOf(company: CompanySummary): Tab | null {
  if (company.sandbox || company.standing === "Archived") return null;
  if (company.standing === "Paused") return "paused";
  return company.marks.length > 0 ? "needs" : "running";
}

function CompaniesTable({
  companies,
  now,
  expanded,
  onExpand,
  onClose,
}: {
  companies: CompanySummary[];
  now: Date;
  expanded: Expanded | null;
  onExpand: (next: Expanded) => void;
  onClose: () => void;
}) {
  const t = useTranslations("home.table");
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const q = query.trim().toLocaleLowerCase();
  const hidden = companies.filter((company) => tabOf(company) === null);
  const sandboxes = hidden.filter((company) => company.sandbox).length;
  const archived = hidden.length - sandboxes;
  const count = (key: Tab) =>
    companies.filter((company) =>
      key === "all" ? tabOf(company) !== null : tabOf(company) === key
    ).length;
  const rows = groupCompanies(companies)
    .flatMap((group) => group.companies)
    .filter((company) => {
      const key = tabOf(company);
      if (key === null) return showHidden && tab === "all";
      return tab === "all" || key === tab;
    })
    .filter((company) => !q || company.name.toLocaleLowerCase().includes(q));

  return (
    <section className="flex flex-col overflow-hidden rounded-surface bg-card">
      <div className="flex min-h-16 flex-wrap items-center gap-3 border-b border-border px-6 py-3 max-sm:px-4">
        <h2 className="type-section-title me-2">{t("title")}</h2>
        <Segmented<Tab>
          size="md"
          label={t("show")}
          value={tab}
          onChange={setTab}
          options={(["all", "needs", "running", "paused"] as const).map(
            (key) => ({
              value: key,
              label: (
                <>
                  {t(`tabs.${key}`)}
                  <span className="tabular-nums text-muted-foreground">
                    {count(key)}
                  </span>
                </>
              ),
            })
          )}
        />
        <label className="ms-auto inline-flex h-9 w-60 max-sm:w-full items-center gap-2 rounded-control bg-inlay px-2.5 text-muted-foreground">
          <Search className="size-[15px]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("find")}
            aria-label={t("find")}
            className="w-full border-0 bg-transparent type-control text-foreground outline-none"
          />
        </label>
      </div>
      <TooltipProvider delayDuration={200}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse type-body max-sm:block max-sm:[&>tbody]:block max-sm:[&>thead]:hidden max-sm:min-w-0 max-sm:[&_:is(th,td):nth-child(n+3)]:hidden">
          <thead>
            <tr className="text-start type-meta whitespace-nowrap text-muted-foreground">
              <th className="px-3 pt-3.5 pb-2.5 ps-6 text-start font-normal max-sm:ps-4">
                {t("company")}
              </th>
              <th className="px-3 pt-3.5 pb-2.5 text-start font-normal">
                {t("stage")}
              </th>
              <th className="px-3 pt-3.5 pb-2.5 text-end font-normal">
                {t("signedIn")}
              </th>
              <th className="px-3 pt-3.5 pb-2.5 text-start font-normal">
                {t("weeks")}
              </th>
              <th className="px-3 pt-3.5 pb-2.5 text-start font-normal">
                {t("modules")}
              </th>
              <th className="px-3 pt-3.5 pb-2.5 text-start font-normal">
                {t("administrators")}
              </th>
              <th className="px-3 pt-3.5 pb-2.5 pe-6" />
            </tr>
          </thead>
          <tbody>
            {rows.map((company) => (
              <Fragment key={company.tenantId}>
                <CompanyRow company={company} now={now} onExpand={onExpand} />
                {expanded?.tenantId === company.tenantId ? (
                  <tr>
                    <td colSpan={7}>
                      <ExpandedRow
                        company={company}
                        expanded={expanded}
                        onClose={onClose}
                      />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
            {rows.length === 0 ? (
              <tr className="border-t border-border">
                <td
                  colSpan={7}
                  className="px-6 py-4 type-body-secondary text-muted-foreground"
                >
                  {q ? t("noMatch", { query: query.trim() }) : t("none")}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      </TooltipProvider>
      {hidden.length > 0 ? (
        <p className="flex min-h-12 items-center gap-1 border-t border-border px-6 type-meta text-muted-foreground">
          {t("hidden", { sandboxes, archived })}{" "}
          <button
            type="button"
            className="underline-offset-2 hover:text-foreground hover:underline"
            onClick={() => {
              setShowHidden((value) => !value);
              setTab("all");
            }}
          >
            {showHidden ? t("hide") : t("showHidden")}
          </button>
        </p>
      ) : null}
    </section>
  );
}

function CompanyRow({
  company,
  now,
  onExpand,
}: {
  company: CompanySummary;
  now: Date;
  onExpand: (next: Expanded) => void;
}) {
  const t = useTranslations("home.table");
  const sub = useTranslations("home.sub");
  const fmt = useFormat();
  const when = useWhen();
  const mark = markOf(company);
  const now0 = lastOf(company);
  const change = now0 - beforeOf(company);
  const shares = company.weeks.map((week) =>
    company.people ? Math.min(1, week.signedIn / company.people) : 0
  );
  const falling =
    shares.length > 2 &&
    shares[shares.length - 1]! < shares[shares.length - 2]! - 0.05;
  const points = shares
    .map(
      (value, index) =>
        `${(2 + index * (108 / Math.max(1, shares.length - 1))).toFixed(1)},${(25 - value * 22).toFixed(1)}`
    )
    .join(" ");

  const stage: { text: string; tone: StatusTone } = (() => {
    if (company.standing === "Archived") return { text: sub("archived"), tone: "muted" };
    if (company.standing === "Paused") return { text: t("paused"), tone: "muted" };
    if (mark && mark.kind !== "Paused")
      return { text: sub(mark.kind), tone: mark.tone === "bad" ? "danger" : "warning" };
    if (company.stage === "PeopleBroughtIn") return { text: t("firstWeek"), tone: "info" };
    return { text: t("running"), tone: "success" };
  })();

  const lastWeekUse = (module: string) =>
    (company.moduleUse
      .find((use) => use.module === module)
      ?.weeks.at(-1)?.signedIn ?? 0) > 0;

  const usable = company.administrators.filter((admin) => admin.canSignIn);
  const shownAdmins = usable.length > 0 ? usable : company.administrators;

  const seen = shownAdmins
    .map((admin) => admin.lastSignInAt)
    .filter((value): value is string => !!value)
    .sort()
    .pop();
  // What needs Fusion is acted on in the list above; the table keeps only Resume.
  const acts = company.standing === "Paused";

  return (
    <tr
      className={cn(
        "border-t border-border hover:bg-inlay/40 max-sm:flex max-sm:items-center",
        company.standing !== "Active" && "opacity-70"
      )}
    >
      <td className="min-w-[240px] py-3 ps-6 pe-4 max-sm:min-w-0 max-sm:flex-1 max-sm:ps-4 max-sm:pe-1">
        <Link
          href={companyHref(company.tenantId)}
          className="flex items-center gap-3 rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CompanyTile company={company} />
          <span className="grid min-w-0 flex-1">
            <b className="truncate font-medium">{company.name}</b>
            <span className="truncate type-meta text-muted-foreground">
              {company.people !== null && company.people > 0
                ? `${t("people", { count: company.people })} · `
                : ""}
              {t("opened", { date: fmt.date(company.openedAt) })}
            </span>
          </span>
        </Link>
      </td>
      <td className="px-3 py-3 whitespace-nowrap">
        <StatusBadge tone={stage.tone}>{stage.text}</StatusBadge>
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center justify-end gap-2.5">
          <span className="w-16 text-end type-body-secondary tabular-nums whitespace-nowrap">
            <b className="font-semibold">{fmt.number(now0)}</b>
            <span className="text-muted-foreground">
              {" "}
              / {company.people ? fmt.number(company.people) : "—"}
            </span>
          </span>
          <span
            className={cn(
              "w-9 text-end type-meta tabular-nums",
              change <= -5
                ? "text-destructive"
                : change > 0
                  ? "text-success"
                  : "text-muted-foreground"
            )}
          >
            {change > 0 ? `+${change}` : change < 0 ? `−${Math.abs(change)}` : ""}
          </span>
        </div>
      </td>
      <td className="px-3 py-3">
        <svg width="84" height="28" viewBox="0 0 112 28" preserveAspectRatio="none" aria-hidden="true">
          <polyline
            points={points}
            fill="none"
            strokeWidth="1.6"
            strokeLinejoin="round"
            className={
              company.standing !== "Active" || !company.people
                ? "stroke-muted-foreground/40"
                : falling
                  ? "stroke-destructive"
                  : "stroke-foreground"
            }
          />
        </svg>
      </td>
      <td className="px-3 py-3">
        <ModuleStrip
          on={company.modules}
          used={lastWeekUse}
          faded={company.standing !== "Active"}
        />
      </td>
      <td className="min-w-[190px] px-3 py-3">
        {company.invitation ? (
          <AdminCell
            name={company.invitation.name}
            note={t("invitedNote")}
            faded
          />
        ) : usable.length === 0 && company.standing === "Active" ? (
          <span className="type-body-secondary text-destructive">{t("noAdmin")}</span>
        ) : shownAdmins[0] ? (
          <AdminCell
            name={shownAdmins[0].name}
            more={shownAdmins.length - 1}
            note={seen ? t("seenNote", { when: when(seen, now) }) : t("neverSeen")}
            faded={usable.length === 0}
          />
        ) : null}
      </td>
      <td className="py-3 ps-3 pe-6 text-end whitespace-nowrap">
        {acts ? <NeedAction company={company} onExpand={onExpand} size="sm" /> : null}
      </td>
    </tr>
  );
}

const MODULE_ICONS: Record<string, typeof Sparkles> = {
  CoreHR: FUSION_MODULE_ICONS.core!,
  Performance: FUSION_MODULE_ICONS.performance!,
  Learning: FUSION_MODULE_ICONS.learning!,
  Recruitment: FUSION_MODULE_ICONS.recruitment!,
  Interview: FUSION_MODULE_ICONS.interview!,
};

/** Every module as its icon: the company's own as tiles (filled when used this week), the rest stacked after them. */
function ModuleStrip({
  on,
  used,
  faded,
}: {
  on: string[];
  used: (module: string) => boolean;
  faded: boolean;
}) {
  const t = useTranslations("home.table");
  // Ask Fusion stays out of the strip (user 2026-11-28).
  const shown = MODULES.filter((entry) => entry.module !== "Assistant");
  const mine = shown.filter((entry) => on.includes(entry.module));
  const rest = shown.filter((entry) => !on.includes(entry.module));
  const tile = (entry: (typeof MODULES)[number], kind: "used" | "on" | "off", index: number) => {
    const Icon = MODULE_ICONS[entry.module] ?? Sparkles;
    return (
      <Tooltip key={entry.module}>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            aria-label={t(kind === "used" ? "moduleUsed" : kind === "on" ? "moduleUnused" : "moduleOff", { module: entry.name })}
            className={cn(
              "grid shrink-0 place-items-center rounded-detail outline-none focus-visible:ring-2 focus-visible:ring-ring",
              kind === "off"
                ? cn("size-6 bg-inlay text-muted-foreground/60 ring-2 ring-card", index > 0 &&
                    "-ms-3 transition-[margin] group-hover/stack:ms-0.5 group-focus-within/stack:ms-0.5")
                : cn("size-7", kind === "used" ? "bg-foreground text-background" : "bg-inlay text-foreground")
            )}
          >
            <Icon aria-hidden="true" className={kind === "off" ? "size-3" : "size-4"} />
          </span>
        </TooltipTrigger>
        <TooltipContent>
          {t(kind === "used" ? "moduleUsed" : kind === "on" ? "moduleUnused" : "moduleOff", { module: entry.name })}
        </TooltipContent>
      </Tooltip>
    );
  };
  return (
    <span className={cn("flex items-center gap-1", faded && "opacity-60")}>
      {mine.map((entry, index) => tile(entry, used(entry.module) ? "used" : "on", index))}
      {rest.length > 0 ? (
        <span className="group/stack ms-1.5 flex items-center">
          {rest.map((entry, index) => tile(entry, "off", index))}
        </span>
      ) : null}
    </span>
  );
}

/** An administrator in the table: their avatar, name and one line of state. */
function AdminCell({
  name,
  note,
  more = 0,
  faded = false,
}: {
  name: string;
  note: string;
  more?: number;
  faded?: boolean;
}) {
  return (
    <span className={cn("flex items-center gap-2.5", faded && "opacity-60")}>
      <PersonAvatar name={name} size="sm" />
      <span className="grid min-w-0">
        <span className="truncate type-body-secondary whitespace-nowrap">
          {name}
          {more > 0 ? <span className="text-muted-foreground"> +{more}</span> : null}
        </span>
        <span className="truncate type-meta whitespace-nowrap text-muted-foreground">{note}</span>
      </span>
    </span>
  );
}

// ── Around today and Modules ──────────────────────────

/** What's due in the next week beside what just happened, each line with its company's tile. */
function AroundPanel({
  companies,
  now,
}: {
  companies: CompanySummary[];
  now: Date;
}) {
  const t = useTranslations("home");
  const when = useWhen();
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
    <div className="flex min-w-0 flex-[3_1_560px] flex-wrap rounded-surface bg-card">
      <div className="flex min-w-[260px] flex-1 flex-col gap-4 p-7 max-sm:p-surface">
        <h2 className="type-section-title">{t("comingUp")}</h2>
        {soon.length === 0 ? (
          <p className="type-body-secondary text-muted-foreground">
            {t("nothingComing")}
          </p>
        ) : (
          <ul className="grid gap-1">
            {soon.map(({ item, company }) => (
              <AroundLine
                key={`${company.tenantId}-${item.kind}`}
                company={company}
                text={item.text}
                when={when(item.at, now)}
              />
            ))}
          </ul>
        )}
      </div>
      <div className="flex min-w-[260px] flex-1 flex-col gap-4 border-s border-border p-7 max-sm:border-s-0 max-sm:border-t max-sm:p-surface">
        <h2 className="type-section-title">{t("latest")}</h2>
        {activity.error ? (
          <PageFailure
            size="row"
            error={activity.error}
            onRetry={() => void activity.refetch()}
          />
        ) : !activity.data ? (
          Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-9" />
          ))
        ) : latest.length === 0 ? (
          <p className="type-body-secondary text-muted-foreground">
            {t("nothingYet")}
          </p>
        ) : (
          <ul className="grid gap-1">
            {latest.map((entry, index) => (
              <AroundLine
                key={`${entry.occurredAt}-${index}`}
                company={byId.get(entry.tenantId)!}
                text={emphasise(entry.text, [entry.tenantName, entry.actorName])}
                when={when(entry.occurredAt, now)}
                warn={entry.warn}
              />
            ))}
          </ul>
        )}
        <Link
          href="/activity"
          className="mt-auto flex items-center gap-1.5 pt-2 type-control-strong hover:underline"
        >
          {t("allActivity")}
          <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </Link>
      </div>
    </div>
  );
}

function AroundLine({
  company,
  text,
  when,
  warn = false,
}: {
  company: CompanySummary;
  text: ReactNode;
  when: string;
  warn?: boolean;
}) {
  return (
    <li>
      <Link
        href={companyHref(company.tenantId)}
        className="-mx-2 flex items-start gap-3 rounded-inset px-2 py-2 hover:bg-inlay/60"
      >
        <CompanyTile company={company} size="xs" />
        <span
          className={cn(
            "min-w-0 flex-1 type-body-secondary",
            warn ? "text-destructive" : "text-foreground"
          )}
        >
          {text}
        </span>
        <span
          className={cn(
            "shrink-0 pt-0.5 type-meta whitespace-nowrap",
            warn ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {when}
        </span>
      </Link>
    </li>
  );
}

/** The modules some company has on, with how many used them this week; the rest in one line. */
function ModulesPanel({ companies }: { companies: CompanySummary[] }) {
  const t = useTranslations("home.modulesPanel");
  const total = companies.length;
  const rows = MODULES.filter((entry) => entry.module !== "Assistant").map(
    (entry) => {
      const on = companies.filter((company) =>
        company.modules.includes(entry.module)
      ).length;
      const used = companies.filter(
        (company) =>
          company.modules.includes(entry.module) &&
          (company.moduleUse
            .find((use) => use.module === entry.module)
            ?.weeks.at(-1)?.signedIn ?? 0) > 0
      ).length;
      return { ...entry, on, used };
    }
  );
  const live = rows.filter((row) => row.on > 0);
  const off = rows.filter((row) => row.on === 0);

  return (
    <div className="flex flex-[2_1_380px] flex-col gap-5 rounded-surface bg-card p-surface">
      <h2 className="type-section-title">{t("title")}</h2>
      <ul className="grid gap-5">
        {live.map((row) => {
          const Icon = MODULE_ICONS[row.module] ?? Sparkles;
          return (
            <li key={row.module} className="grid gap-2.5">
              <span className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-control bg-inlay">
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <span className="grid min-w-0">
                  <span className="type-body">{row.name}</span>
                  <span className="type-meta text-muted-foreground">
                    {t("usedThisWeek", { count: row.used })}
                  </span>
                </span>
                <span className="ms-auto type-body-secondary whitespace-nowrap tabular-nums text-muted-foreground">
                  <b className="type-panel-title text-foreground">{row.on}</b>{" "}
                  {t("ofCompanies", { total })}
                </span>
              </span>
              <span
                className="flex h-2 overflow-hidden rounded-full bg-inlay"
                aria-hidden="true"
              >
                <span
                  className="bg-primary"
                  style={{ width: `${(row.used / Math.max(1, total)) * 100}%` }}
                />
                <span
                  className="bg-primary-tint"
                  style={{
                    width: `${((row.on - row.used) / Math.max(1, total)) * 100}%`,
                  }}
                />
              </span>
            </li>
          );
        })}
      </ul>
      {off.length > 0 ? (
        <div className="mt-auto flex items-center gap-3 border-t border-border pt-4">
          <span className="flex items-center" aria-hidden="true">
            {off.map((row, index) => {
              const Icon = MODULE_ICONS[row.module] ?? Sparkles;
              return (
                <span
                  key={row.module}
                  className={cn(
                    "grid size-7 place-items-center rounded-detail bg-inlay text-muted-foreground ring-2 ring-card",
                    index > 0 && "-ms-2"
                  )}
                >
                  <Icon className="size-3.5" />
                </span>
              );
            })}
          </span>
          <span className="type-body-secondary text-muted-foreground">
            {t("offAll", { list: off.map((row) => row.name).join(", ") })}
          </span>
        </div>
      ) : null}
    </div>
  );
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
