"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  AlertTriangle,
  Archive,
  Blocks,
  Briefcase,
  Languages,
  Lock,
  LogIn,
  ShieldCheck,
  Users,
  Check,
  Clock,
  MoreHorizontal,
  Pause,
  Pencil,
  RefreshCw,
  RotateCcw,
  UserPlus,
} from "@repo/ds/icons";
import { PageFailure } from "@repo/auth";
import { Segmented } from "@repo/ds/choice";
import { Button } from "@repo/ds/components/ui/button";
import { AsyncButton } from "@repo/ds/shell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ds/components/ui/dropdown-menu";
import { Input } from "@repo/ds/components/ui/input";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { Switch } from "@repo/ds/components/ui/switch";
import { formatLocale } from "@repo/ds/lib/dates";
import { isEmailAddress } from "@repo/ds/lib/email";
import { useSay } from "@repo/ds/lib/say";
import { EmptyPage } from "@repo/ds/shell";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import type { TenantModule } from "@/features/tenants/api";
import {
  useInvitationRecovery,
  useRenameTenant,
  useTenantDetail,
  useTenantLifecycle,
} from "@/features/tenants/queries";
import type {
  CompanyActivityKind,
  CompanySummary,
} from "@/features/companies/api";
import { CompanyTile } from "@/features/companies/company-tile";
import { industryLabel } from "@/features/companies/industry";
import {
  broughtInAt,
  companyLaneFor,
  daysSince,
  markOf,
  MODULES,
  weekHolding,
} from "@/features/companies/model";
import { useCompanies, useCompanyActivity } from "@/features/companies/queries";
import { ActivityLine, useWhen } from "@/features/home/home-page";
import { CompanyLane, HatchPattern } from "@/features/home/lanes";
import { ExpandedRow } from "@/features/home/row-actions";
import { Passport } from "./passport";

/** The big lane's width, the explorer's 760. */
const BIG_W = 760;
const BIG_H = 132;
/** How long a company shows its passport before its weeks of use. */
const MOVING_IN_DAYS = 28;

type Strip = "pause" | "archive" | "rename" | null;

const firstWord = (value: string) => value.trim().split(/\s+/)[0] ?? value;

/**
 * A company's page (B-563, explorer `B-556-platform-explorer.html`, "company"): its row from Home grown into a page.
 * The big lane and this week's figure, modules with weekly use, administrators (first when something is wrong),
 * activity, what Fusion sees and what the company set; pause, resume, rename and archive previewed in place.
 */
export function CompanyPage({ tenantId }: { tenantId: string }) {
  const t = useTranslations("company");
  const companies = useCompanies();
  if (companies.error)
    return (
      <PageFailure
        error={companies.error}
        onRetry={() => void companies.refetch()}
      />
    );
  if (!companies.data) return <CompanySkeleton />;
  const company = companies.data.find((item) => item.tenantId === tenantId);
  if (!company)
    return (
      <EmptyPage
        headingLevel={1}
        title={t("missing.title")}
        description={t("missing.description")}
        action={
          <Button asChild>
            <Link href="/">{t("missing.home")}</Link>
          </Button>
        }
      />
    );
  return <Company key={company.tenantId} company={company} />;
}

/** The page while it loads; also the route's pending shape, so nothing jumps. */
export function CompanySkeleton() {
  return (
    <div aria-busy className="grid gap-[22px] px-10 pt-[30px] pb-14">
      <div className="flex items-center justify-between gap-5">
        <Skeleton className="h-5 w-64" />
        <div className="flex gap-2"><Skeleton className="h-9 w-24 rounded-control" /><Skeleton className="size-9 rounded-control" /></div>
      </div>
      {/* The passport: identity, then its stamps (B-611). */}
      <div className="grid gap-6 rounded-surface bg-card px-7 pt-6 pb-7">
        <div className="flex gap-6">
          <Skeleton className="size-24 rounded-surface" />
          <div className="grid content-start gap-2.5"><Skeleton className="h-3 w-32" /><Skeleton className="h-8 w-64" />{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-3.5 w-56" />)}</div>
        </div>
        <div className="flex flex-wrap gap-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-[8.5rem] rounded-control" />)}</div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-7">
        <div className="grid gap-[22px]">
          <div className="grid gap-3 rounded-surface bg-card p-6">
            <Skeleton className="h-6 w-32" />
            <div className="grid gap-2.5 sm:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24 rounded-inset" />)}</div>
          </div>
          <Skeleton className="h-48 rounded-surface" />
        </div>
        <div className="grid content-start gap-4">
          <Skeleton className="h-52 rounded-surface" />
          <Skeleton className="h-36 rounded-surface" />
        </div>
      </div>
    </div>
  );
}

function Company({ company }: { company: CompanySummary }) {
  const t = useTranslations("company");
  const [now] = useState(() => new Date());
  const [strip, setStrip] = useState<Strip>(null);
  const archived = company.standing === "Archived";
  const paused = company.standing === "Paused";
  const mark = markOf(company);
  const trouble =
    mark?.tone === "bad" || (mark?.tone === "warn" && !!company.invitation);
  const lane = companyLaneFor(company, now, BIG_W);
  const movingIn = daysSince(company.openedAt, now) < MOVING_IN_DAYS;

  return (
    <div className="grid content-start gap-[22px] px-10 pt-[30px] pb-14">
      <div className="flex items-center gap-5">
        {movingIn ? null : <CompanyTile company={company} size="lg" />}
        <div className="grid min-w-0 flex-1 gap-1">
          {/* Moving in, the passport carries the name and the logo; the header keeps the state and the actions. */}
          <h1 className={movingIn ? "sr-only" : "type-moment truncate"}>{company.name}</h1>
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="type-code text-muted-foreground">
              {company.slug}
            </span>
            <StateWord company={company} />
            <span className="type-meta text-muted-foreground">
              {company.people === null
                ? t("peopleUnknown")
                : company.people > 0
                  ? t("people", { count: company.people })
                  : t("noPeople")}
            </span>
          </div>
        </div>
        {archived ? null : (
          <div className="flex gap-2">
            {paused ? (
              <Button
                onClick={() => setStrip(strip === "pause" ? null : "pause")}
              >
                <RotateCcw data-icon="inline-start" />
                {t("resume")}
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => setStrip(strip === "pause" ? null : "pause")}
              >
                <Pause data-icon="inline-start" />
                {t("pause")}
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label={t("more")}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[200px]">
                <DropdownMenuItem onSelect={() => setStrip("rename")}>
                  <Pencil />
                  {t("rename")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setStrip("archive")}
                >
                  <Archive />
                  {t("archive", { name: firstWord(company.name) })}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {strip ? (
        <PreviewStrip
          key={strip}
          company={company}
          strip={strip}
          onClose={() => setStrip(null)}
        />
      ) : null}

      {/* Its first month, a company is moving in: its passport; after, its weeks of use (B-611). */}
      {movingIn ? <Passport company={company} /> : (
        <section className="grid grid-cols-[760px_minmax(0,1fr)] items-center gap-7 rounded-surface bg-card px-7 py-[22px]">
          <HatchPattern />
          <div className="overflow-hidden">
            <BigLane company={company} lane={lane} />
          </div>
          <BigFigure company={company} now={now} />
        </section>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-7">
        <div className="grid gap-[22px]">
          {trouble ? (
            <>
              <Administrators company={company} />
              <Modules company={company} />
            </>
          ) : (
            <>
              <Modules company={company} />
              <Administrators company={company} />
            </>
          )}
          <Activity company={company} now={now} />
        </div>
        <Rail company={company} movingIn={movingIn} />
      </div>
    </div>
  );
}

function StateWord({ company }: { company: CompanySummary }) {
  const t = useTranslations("company.word");
  const mark = markOf(company);
  const word = (
    icon: ReactNode,
    text: string,
    tone?: "bad" | "warn" | "ok"
  ) => (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 type-control-strong [&_svg]:size-3.5",
        tone === "bad" && "text-destructive",
        tone === "warn" && "text-warning",
        tone === "ok" && "text-success"
      )}
    >
      {icon}
      {text}
    </span>
  );
  if (company.standing === "Archived") return word(<Archive />, t("archived"));
  if (company.standing === "Paused") return word(<Pause />, t("paused"));
  if (mark?.kind === "WaitingOnAdministrator" && company.invitation)
    return word(
      <Clock />,
      t("waiting", { name: firstWord(company.invitation.name) }),
      "warn"
    );
  if (mark && mark.kind !== "Paused")
    return word(
      <AlertTriangle />,
      t(mark.kind),
      mark.tone === "bad" ? "bad" : "warn"
    );
  if (company.stage === "Activated") return word(<Check />, t("activated"));
  return word(<Check />, t("inUse"), "ok");
}

/** What a pause, a resume, an archive or a new name will do, said before it's confirmed (D-72). */
function PreviewStrip({
  company,
  strip,
  onClose,
}: {
  company: CompanySummary;
  strip: Exclude<Strip, null>;
  onClose: () => void;
}) {
  const t = useTranslations("company.strip");
  const fmt = useFormat();
  const paused = company.standing === "Paused";
  const lifecycle = useTenantLifecycle(
    strip === "archive" ? "archive" : paused ? "reactivate" : "deactivate"
  );
  const rename = useRenameTenant();
  const [name, setName] = useState(company.name);
  const short = firstWord(company.name);
  const people = company.people ?? 0;
  const box =
    "flex items-center gap-3.5 rounded-control bg-inlay px-[18px] py-3.5 [&>svg]:size-[18px] [&>svg]:shrink-0";

  async function run(done: string, failed: string) {
    try {
      await lifecycle.mutateAsync(company.tenantId);
      toast.success(done);
      onClose();
    } catch {
      toast.error(failed);
    }
  }

  if (strip === "rename") {
    const next = name.trim();
    const ready = next.length > 0 && next !== company.name && !rename.isLoading;
    return (
      <form
        className={box}
        onSubmit={async (event) => {
          event.preventDefault();
          if (!ready) return;
          try {
            await rename.mutateAsync({
              tenantId: company.tenantId,
              name: next,
            });
            toast.success(t("renamed", { old: company.name, name: next }));
            onClose();
          } catch {
            toast.error(t("renameFailed"));
          }
        }}
      >
        <Pencil />
        <Input
          autoFocus
          aria-label={t("newName")}
          value={name}
          maxLength={200}
          onChange={(event) => setName(event.target.value)}
          className="h-9 max-w-80 bg-card"
        />
        <p className="flex-1 type-body">
          {t("renameConsequence", { key: company.slug })}
        </p>
        <AsyncButton size="sm" type="submit" pending={rename.isLoading} disabled={!ready}>
          {t("renameConfirm", { name: next || company.name })}
        </AsyncButton>
        <Button size="sm" variant="outline" type="button" onClick={onClose}>
          {t("keepName")}
        </Button>
      </form>
    );
  }

  if (strip === "archive")
    return (
      <div className={box}>
        <Archive />
        <p className="flex-1 type-body">
          {t("archiveConsequence", { company: company.name })}
        </p>
        <AsyncButton
          size="sm"
          variant="destructive"
          pending={lifecycle.isLoading}
          onClick={() =>
            run(
              t("archived", { company: company.name }),
              t("failed", { company: company.name })
            )
          }
        >
          {t("archiveConfirm", { name: short })}
        </AsyncButton>
        <Button size="sm" variant="outline" onClick={onClose}>
          {t("keepIt")}
        </Button>
      </div>
    );

  return (
    <div className={box}>
      {paused ? <RotateCcw /> : <Pause />}
      <p className="flex-1 type-body">
        {paused
          ? t("resumeConsequence", {
              company: company.name,
              people,
              date: fmt.date(company.pausedAt),
            })
          : t("pauseConsequence", { company: company.name, people })}
      </p>
      <AsyncButton
        size="sm"
        pending={lifecycle.isLoading}
        onClick={() =>
          paused
            ? run(
                t("resumed", { company: company.name }),
                t("failed", { company: company.name })
              )
            : run(
                t("paused", { company: company.name }),
                t("failed", { company: company.name })
              )
        }
      >
        {t(paused ? "resumeConfirm" : "pauseConfirm", { name: short })}
      </AsyncButton>
      <Button size="sm" variant="outline" onClick={onClose}>
        {t(paused ? "keepPaused" : "keepOpen")}
      </Button>
    </div>
  );
}

function BigLane({
  company,
  lane,
}: {
  company: CompanySummary;
  lane: ReturnType<typeof companyLaneFor>;
}) {
  const t = useTranslations("company");
  const fmt = useFormat();
  const cy = BIG_H / 2;
  const today = lane.x(lane.end);
  return (
    <CompanyLane
      company={company}
      lane={lane}
      size="big"
      under={
        <>
          <line
            x1="0"
            y1={cy}
            x2={BIG_W}
            y2={cy}
            stroke="var(--color-border)"
          />
          {company.weeks.map((week) => {
            const x = lane.x(new Date(`${week.weekStart}T00:00:00`).getTime());
            return x < 0 ? null : (
              <line
                key={week.weekStart}
                x1={x}
                y1={BIG_H - 6}
                x2={x}
                y2={BIG_H}
                stroke="var(--color-muted-foreground)"
                strokeOpacity=".5"
              />
            );
          })}
        </>
      }
    >
      <line
        x1={today}
        y1="0"
        x2={today}
        y2={BIG_H}
        stroke="var(--color-primary)"
        strokeWidth="1.5"
      />
      <text
        x={today - 4}
        y="11"
        textAnchor="end"
        fill="var(--color-primary-ink)"
        fontSize="11.5"
        fontWeight="600"
      >
        {t("today")}
      </text>
      <text
        x={Math.max(0, lane.x(company.openedAt))}
        y={BIG_H - 10}
        fill="var(--color-muted-foreground)"
        fontSize="12"
      >
        {fmt.parts(company.openedAt, { month: "short", day: "numeric" })}
      </text>
    </CompanyLane>
  );
}

function Big({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: "bad" | "warn";
}) {
  return (
    <span
      className={cn(
        "text-[34px] leading-none font-semibold tabular-nums",
        tone === "bad" && "text-destructive",
        tone === "warn" && "text-warning"
      )}
    >
      {children}
    </span>
  );
}

/** Beside the lane: this week's figure, or what the company is stuck on and the one thing to do about it. */
function BigFigure({ company, now }: { company: CompanySummary; now: Date }) {
  const t = useTranslations("company.figure");
  const fmt = useFormat();
  const mark = markOf(company);
  const weeks = company.weeks;
  const thisWeek = weeks[weeks.length - 1]?.signedIn ?? 0;
  const lastWeek = weeks[weeks.length - 2]?.signedIn ?? 0;
  const people = company.people ?? 0;
  const box = "grid justify-items-start gap-1.5";

  if (company.standing === "Archived")
    return (
      <div className={box}>
        <Big>{t("archived")}</Big>
        <span className="type-meta text-muted-foreground">
          {t("archivedCaption")}
        </span>
      </div>
    );

  if (company.standing === "Paused" && company.pausedAt) {
    const at = weekHolding(
      weeks.map((week) => week.weekStart),
      new Date(company.pausedAt).getTime()
    );
    const before = at !== null && at > 0 ? weeks[at - 1]!.signedIn : null;
    return (
      <div className={box}>
        <Big>{t("paused")}</Big>
        <span className="type-meta text-muted-foreground">
          {before === null
            ? t("pausedSince", { date: fmt.date(company.pausedAt) })
            : t("pausedBefore", {
                date: fmt.date(company.pausedAt),
                count: before,
                people,
              })}
        </span>
      </div>
    );
  }

  if (mark?.kind === "NoAdministrator")
    return (
      <div className={box}>
        <Big tone="bad">0</Big>
        <span className="type-meta text-muted-foreground">
          {t("noAdmin", { count: thisWeek, people })}
        </span>
      </div>
    );

  if (company.invitation && !company.activatedAt)
    return <Waiting company={company} now={now} />;

  if (company.activatedAt && !broughtInAt(company))
    return (
      <div className={box}>
        <Big tone="warn">
          {t("days", { count: daysSince(company.activatedAt, now) })}
        </Big>
        <span className="type-meta text-muted-foreground">{t("nobodyIn")}</span>
      </div>
    );

  const diff = thisWeek - lastWeek;
  return (
    <div className={box}>
      <span className="text-[40px] leading-none font-semibold tabular-nums">
        {fmt.number(thisWeek)}
        {company.people !== null ? (
          <span className="type-meta text-base font-medium text-muted-foreground">
            {" "}
            {t("of", { people: fmt.number(people) })}
          </span>
        ) : null}
      </span>
      <span className="type-meta text-muted-foreground">
        {diff > 0
          ? t("more", { count: diff })
          : diff < 0
            ? t("fewer", { count: -diff })
            : t("same")}
      </span>
    </div>
  );
}

/** Waiting on the first administrator: how long, then resend or invite someone else, right there. */
function Waiting({ company, now }: { company: CompanySummary; now: Date }) {
  const t = useTranslations("company.figure");
  const invitation = company.invitation!;
  const resend = useInvitationRecovery("resend");
  const reissue = useInvitationRecovery("reissue");
  const replace = useInvitationRecovery("replace");
  const [asking, setAsking] = useState(false);
  const [email, setEmail] = useState("");
  const again = invitation.allowedActions.includes("resend")
    ? resend
    : invitation.allowedActions.includes("reissue")
      ? reissue
      : null;
  const ids = {
    tenantId: company.tenantId,
    invitationId: invitation.invitationId,
  };
  const since =
    company.marks.find((item) => item.kind === "WaitingOnAdministrator")
      ?.since ?? company.openedAt;

  return (
    <div className="grid justify-items-start gap-1.5">
      <Big tone="warn">{t("days", { count: daysSince(since, now) })}</Big>
      <span className="type-meta text-muted-foreground">
        {t("waitingOn", { name: invitation.name })}
      </span>
      {asking ? (
        <form
          className="mt-2 grid w-full gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const next = email.trim();
            if (!isEmailAddress(next)) return;
            try {
              await replace.mutateAsync({ ...ids, email: next });
              toast.success(t("replaced", { email: next }));
              setAsking(false);
            } catch {
              toast.error(t("replaceFailed"));
            }
          }}
        >
          <Input
            autoFocus
            type="email"
            aria-label={t("theirEmail")}
            placeholder={t("theirEmail")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-9"
          />
          <div className="flex gap-2">
            <AsyncButton
              size="sm"
              type="submit"
              pending={replace.isLoading} disabled={!isEmailAddress(email.trim())}
            >
              {t("inviteInstead")}
            </AsyncButton>
            <Button
              size="sm"
              variant="ghost"
              type="button"
              onClick={() => setAsking(false)}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <>
          {again ? (
            <AsyncButton
              size="sm"
              className="mt-2"
              pending={again.isLoading}
              onClick={async () => {
                try {
                  await again.mutateAsync(ids);
                  toast.success(
                    t(again === reissue ? "reissued" : "resent", {
                      email: invitation.email,
                    })
                  );
                } catch {
                  toast.error(t("resendFailed"));
                }
              }}
            >
              <RefreshCw data-icon="inline-start" />
              {t(again === reissue ? "reissue" : "resend")}
            </AsyncButton>
          ) : null}
          {invitation.allowedActions.includes("replace") ? (
            <Button size="sm" variant="outline" onClick={() => setAsking(true)}>
              <UserPlus data-icon="inline-start" />
              {t("someoneElse")}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

function Card({
  title,
  count,
  children,
  action,
}: {
  title: string;
  count?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-surface bg-card pb-2">
      <div className="flex h-[60px] items-center gap-2.5 px-6">
        <h2 className="type-section-title">{title}</h2>
        {count !== undefined ? (
          <span className="type-meta text-muted-foreground">{count}</span>
        ) : null}
        {action ? <div className="ms-auto">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

function Modules({ company }: { company: CompanySummary }) {
  const t = useTranslations("company.modules");
  const tm = useTranslations("home.modules");
  const fmt = useFormat();
  const [open, setOpen] = useState<TenantModule | null>(null);
  const waiting = !company.activatedAt;
  const paused = company.standing === "Paused";
  const archived = company.standing === "Archived";

  return (
    <Card
      title={t("title")}
      count={t("count", {
        on: company.modules.length,
        all: MODULES.length,
      })}
    >
      <div className="grid gap-2.5 px-6 pb-4 sm:grid-cols-3">
        {MODULES.map((entry) => {
          const on = company.modules.includes(entry.module);
          const weeks = company.moduleUse.find((item) => item.module === entry.module)?.weeks ?? [];
          const use = weeks.at(-1)?.signedIn ?? 0;
          const top = Math.max(1, ...weeks.map((week) => week.signedIn));
          return (
            <div key={entry.module} className={cn("grid content-start gap-2.5 rounded-inset p-3.5",
              on ? "bg-warning/10 shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--warning)_45%,transparent)]" : "bg-inlay",
              open === entry.module && "ring-2 ring-primary")}>
              <div className="flex items-center gap-2">
                <b className="type-label font-semibold">{entry.name}</b>
                {entry.fixed ? (
                  <span className="ms-auto type-meta text-muted-foreground">{t("always")}</span>
                ) : (
                  <Switch
                    className="ms-auto"
                    checked={on}
                    disabled={archived}
                    aria-label={tm("switch", { module: entry.name, company: company.name })}
                    // The switch only asks; the line under the cards says what changes and confirms it.
                    onCheckedChange={() => setOpen((current) => (current === entry.module ? null : entry.module))}
                  />
                )}
              </div>
              {on && !waiting && !paused && !archived && weeks.length ? (
                <svg viewBox="0 0 70 24" preserveAspectRatio="none" className="h-6 w-full" aria-hidden>
                  <polyline fill="none" stroke="var(--warning)" strokeWidth="2" vectorEffect="non-scaling-stroke"
                    points={weeks.slice(-8).map((week, i, all) => `${(i / Math.max(1, all.length - 1)) * 70},${22 - (week.signedIn / top) * 20}`).join(" ")} />
                </svg>
              ) : null}
              <span className="type-meta text-muted-foreground">
                {!on ? t("off") : waiting ? t("nobodyYet") : paused || archived ? t(paused ? "paused" : "archived") : t("used", { count: use, n: fmt.number(use) })}
              </span>
            </div>
          );
        })}
      </div>
      {open ? (
        <ExpandedRow
          company={company}
          expanded={{ tenantId: company.tenantId, kind: "module", module: open }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </Card>
  );
}

function Administrators({ company }: { company: CompanySummary }) {
  const t = useTranslations("company.admins");
  const fmt = useFormat();
  const when = useWhen();
  const [now] = useState(() => new Date());
  const rescue =
    company.standing === "Active" &&
    company.marks.some((item) => item.kind === "NoAdministrator");
  const [recovering, setRecovering] = useState(rescue);
  const usable = company.administrators.filter((admin) => admin.canSignIn);

  return (
    <Card
      title={t("title")}
      count={t("canSignIn", { count: usable.length })}
      action={
        rescue && !recovering ? (
          <Button size="sm" onClick={() => setRecovering(true)}>
            <RotateCcw data-icon="inline-start" />
            {t("recover")}
          </Button>
        ) : undefined
      }
    >
      {rescue && recovering ? (
        <>
          <p className="flex items-center gap-2.5 px-6 pb-2 type-control-strong text-destructive">
            <AlertTriangle className="size-[18px]" />
            {t("nobody")}
          </p>
          <ExpandedRow
            company={company}
            expanded={{ tenantId: company.tenantId, kind: "recover" }}
            onClose={() => setRecovering(false)}
          />
        </>
      ) : null}
      {company.administrators.map((admin) => (
        <div
          key={admin.userId}
          className="flex items-center gap-3 border-t border-border px-6 py-3"
        >
          <PersonAvatar name={admin.name} size="sm" />
          <div className="grid min-w-0 flex-1">
            <span className="truncate type-control-strong">{admin.name}</span>
            <span className="truncate type-meta text-muted-foreground">
              {t("since", { date: fmt.date(admin.grantedAt) })}
            </span>
          </div>
          <span
            className={cn(
              "type-meta",
              admin.canSignIn ? "text-muted-foreground" : "text-destructive"
            )}
          >
            {!admin.canSignIn
              ? t("cannotSignIn")
              : admin.lastSignInAt
                ? t("signedIn", { when: when(admin.lastSignInAt, now) })
                : t("neverSignedIn")}
          </span>
        </div>
      ))}
      {company.invitation ? <Invited company={company} /> : null}
      {company.administrators.length === 0 && !company.invitation ? (
        <p className="border-t border-border px-6 py-3 type-meta text-muted-foreground">
          {t("none")}
        </p>
      ) : null}
    </Card>
  );
}

/** The first administrator's invitation while it waits: resend it, or withdraw it after saying what that does. */
function Invited({ company }: { company: CompanySummary }) {
  const t = useTranslations("company.admins");
  const fmt = useFormat();
  const invitation = company.invitation!;
  const resend = useInvitationRecovery("resend");
  const reissue = useInvitationRecovery("reissue");
  const revoke = useInvitationRecovery("revoke");
  const [withdrawing, setWithdrawing] = useState(false);
  const again = invitation.allowedActions.includes("resend")
    ? resend
    : invitation.allowedActions.includes("reissue")
      ? reissue
      : null;
  const ids = {
    tenantId: company.tenantId,
    invitationId: invitation.invitationId,
  };
  const status =
    invitation.state === "Expired"
      ? t("invitation.expired", { date: fmt.date(invitation.expiresAt) })
      : invitation.state === "Revoked"
        ? t("invitation.withdrawn")
        : invitation.lastDeliveryOutcome === "Failed"
          ? t("invitation.notDelivered", { email: invitation.email })
          : t("invitation.waiting", { date: fmt.date(invitation.expiresAt) });

  return (
    <>
      <div className="flex items-center gap-3 border-t border-border px-6 py-3">
        <PersonAvatar name={invitation.name} size="sm" />
        <div className="grid min-w-0 flex-1">
          <span className="truncate type-control-strong">
            {invitation.name}
          </span>
          <span className="truncate type-meta text-warning">{status}</span>
        </div>
        {again ? (
          <AsyncButton
            size="sm"
            variant="outline"
            pending={again.isLoading}
            onClick={async () => {
              try {
                await again.mutateAsync(ids);
                toast.success(t("resent", { email: invitation.email }));
              } catch {
                toast.error(t("resendFailed"));
              }
            }}
          >
            <RefreshCw data-icon="inline-start" />
            {t(again === reissue ? "reissue" : "resend")}
          </AsyncButton>
        ) : null}
        {invitation.allowedActions.includes("revoke") ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setWithdrawing(true)}
            disabled={withdrawing}
          >
            {t("withdraw")}
          </Button>
        ) : null}
      </div>
      {withdrawing ? (
        <div className="mx-6 mt-0.5 mb-2.5 flex items-center gap-3 rounded-control bg-inlay px-4 py-3.5">
          <p className="flex-1 type-body">
            {t("withdrawConsequence", {
              name: firstWord(invitation.name),
              company: company.name,
            })}
          </p>
          <AsyncButton
            size="sm"
            variant="destructive"
            pending={revoke.isLoading}
            onClick={async () => {
              try {
                await revoke.mutateAsync(ids);
                toast.success(t("withdrawn", { name: invitation.name }));
                setWithdrawing(false);
              } catch {
                toast.error(t("withdrawFailed"));
              }
            }}
          >
            {t("withdrawConfirm")}
          </AsyncButton>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setWithdrawing(false)}
          >
            {t("keepInvitation")}
          </Button>
        </div>
      ) : null}
    </>
  );
}

const KINDS: CompanyActivityKind[] = [
  "Handover",
  "Modules",
  "Administrators",
  "Standing",
  "Details",
];

function Activity({ company, now }: { company: CompanySummary; now: Date }) {
  const t = useTranslations("company.activity");
  const kinds = useTranslations("home.activity.kinds");
  const [kind, setKind] = useState<"all" | CompanyActivityKind>("all");
  const activity = useCompanyActivity({
    company: company.tenantId,
    limit: 100,
  });
  const present = KINDS.filter((value) =>
    activity.data?.some((entry) => entry.kind === value)
  );

  const settled = (activity.data ?? []).filter(
    (entry) => !(entry.warn && company.activatedAt && entry.occurredAt <= company.activatedAt)
  );
  const shown = settled.filter(
    (entry) => kind === "all" || entry.kind === kind
  );

  return (
    <section className="rounded-surface bg-card px-6 pb-[18px]">
      <div className="flex h-[60px] items-center gap-2.5">
        <h2 className="type-section-title">{t("title")}</h2>
        {present.length > 1 ? (
          <div className="ms-auto">
            <Segmented
              tone="quiet"
              size="sm"
              label={t("kind")}
              value={kind}
              onChange={setKind}
              options={(["all", ...present] as const).map((value) => ({
                value,
                label: kinds(value),
              }))}
            />
          </div>
        ) : null}
      </div>
      {activity.error ? (
        <PageFailure
          size="card"
          error={activity.error}
          onRetry={() => void activity.refetch()}
        />
      ) : !activity.data ? (
        Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="my-3 h-5" />
        ))
      ) : shown.length === 0 ? (
        <p className="border-t border-border py-2.5 type-body text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        shown.map((entry, index) => (
          <ActivityLine
            key={`${entry.occurredAt}-${index}`}
            entry={entry}
            company={company}
            now={now}
            own
          />
        ))
      )}
    </section>
  );
}

/** What Fusion sees (counts only, never names or records) and what the company set for itself. */
/**
 * The rail (B-611): what Fusion sees as its promise, the counts it may read beside what it never reads, then what the
 * company set as tiles, its time zone with the time there now. The rest is on the passport or the cards.
 */
function Rail({ company, movingIn }: { company: CompanySummary; movingIn: boolean }) {
  const t = useTranslations("company.rail");
  const fmt = useFormat();
  const reader = useLocale();
  const sayProvisioning = useSay("provisioning");
  const tenant = useTenantDetail(company.tenantId);
  const arrived = broughtInAt(company);
  const thisWeek = company.weeks.at(-1)?.signedIn ?? 0;
  const detail = tenant.data;
  const there = detail ? new Intl.DateTimeFormat(reader, { hour: "2-digit", minute: "2-digit", timeZone: detail.timeZone }).format(new Date()) : null;
  const counts = [
    { icon: <Users />, value: company.people === null ? t("unknown") : fmt.number(company.people), label: t("people") },
    { icon: <LogIn />, value: arrived ? fmt.number(thisWeek) : t("noneYet"), label: t("signedInThisWeek") },
    { icon: <Blocks />, value: fmt.number(company.modules.length), label: t("modulesOn") },
  ];

  return (
    <aside className="sticky top-bar-0 grid content-start gap-4">
      <section className="grid gap-3 rounded-surface bg-card p-5">
        <h2 className="flex items-center gap-2 type-label font-semibold"><ShieldCheck className="size-4 text-success" aria-hidden />{t("sees")}</h2>
        <div className="grid grid-cols-3 gap-2">
          {counts.map((item) => (
            <div key={item.label} className="grid justify-items-start gap-1 rounded-inset bg-inlay p-2.5 [&_svg]:size-3.5 [&_svg]:text-muted-foreground">
              {item.icon}
              <b className="font-editorial text-xl font-medium leading-none tabular-nums">{item.value}</b>
              <span className="text-[0.6875rem] leading-tight text-muted-foreground">{item.label}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3 rounded-inset bg-[repeating-linear-gradient(135deg,var(--inlay)_0_6px,transparent_6px_12px)] p-3 shadow-[inset_0_0_0_1px_var(--border)]">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-card text-muted-foreground"><Lock className="size-4" aria-hidden /></span>
          <span className="grid gap-0.5">
            <b className="type-label font-semibold">{t("never")}</b>
            <span className="type-meta text-muted-foreground">{t("private")}</span>
          </span>
        </div>
      </section>
      <section className="grid gap-3 rounded-surface bg-card p-5">
        <h2 className="type-label font-semibold">{t("setByCompany")}</h2>
        {tenant.error ? (
          <span className="type-meta text-muted-foreground">{t("unavailable")}</span>
        ) : !detail ? (
          <Skeleton className="h-20 rounded-inset" />
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {[
              { icon: <Clock />, value: there ?? "", label: detail.timeZone.split("/").at(-1)?.replace(/_/g, " ") ?? detail.timeZone },
              { icon: <Languages />, value: languageName(detail.locale, reader), label: t("language") },
              { icon: <Briefcase />, value: detail.industry ? industryLabel(detail.industry, sayProvisioning) : t("notGiven"), label: t("industry") },
            ].map((item) => (
              <div key={item.label} className="grid min-w-0 justify-items-start gap-1 rounded-inset bg-inlay p-2.5 [&_svg]:size-3.5 [&_svg]:text-muted-foreground">
                {item.icon}
                <b className="max-w-full break-words type-label font-semibold leading-tight [overflow-wrap:anywhere]">{item.value}</b>
                <span className="max-w-full truncate text-[0.6875rem] text-muted-foreground">{item.label}</span>
              </div>
            ))}
          </div>
        )}
        {movingIn ? null : <span className="type-meta text-muted-foreground">{t("openedOn", { date: fmt.date(company.openedAt, { year: "always" }) })}</span>}
      </section>
    </aside>
  );
}

/** The company's language, named in the reader's own. */
function languageName(locale: string, reader: string): string {
  const language = locale.split("-")[0] || locale;
  try {
    const name = new Intl.DisplayNames([formatLocale(reader)], {
      type: "language",
    }).of(language);
    return name
      ? name.charAt(0).toLocaleUpperCase(formatLocale(reader)) + name.slice(1)
      : locale;
  } catch {
    return locale;
  }
}
