"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import {
  AlertTriangle,
  Archive,
  Briefcase,
  Languages,
  Lock,
  ShieldCheck,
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
import { dateFormatter, formatLocale } from "@repo/ds/lib/dates";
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
  colourOf,
  companyLaneFor,
  daysSince,
  inkOn,
  markOf,
  MODULES,
  weekHolding,
} from "@/features/companies/model";
import { useCompanies, useCompanyActivity } from "@/features/companies/queries";
import { ActivityLine, useWhen } from "@/features/home/home-page";
import { CompanyLane, HatchPattern } from "@/features/home/lanes";
import { ExpandedRow } from "@/features/home/row-actions";
import { MODULE_ICONS } from "@/features/open/module-icons";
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
    <div aria-busy className="grid gap-[22px] px-10 pt-[30px] pb-14 max-sm:grid-cols-1 max-sm:px-4 max-sm:pt-5">
      {/* The passport a company opens on: identity and actions, then its stamps (B-611). */}
      <div className="grid h-[302px] content-center gap-7 overflow-hidden rounded-surface bg-card px-9 max-sm:px-4">
        <div className="flex items-center gap-6">
          <Skeleton className="size-24 rounded-surface" />
          <div className="grid flex-1 gap-3"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-8 w-[28rem] max-w-full" /><Skeleton className="h-7 w-80 max-w-full rounded-full" /></div>
          <div className="flex gap-2 self-start"><Skeleton className="h-9 w-24 rounded-control" /><Skeleton className="size-9 rounded-control" /></div>
        </div>
        <div className="flex gap-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-[8.5rem] rounded-control" />)}</div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-7 max-sm:grid-cols-1">
        <div className="grid gap-[22px]">
          <div className="grid gap-3 rounded-surface bg-card p-surface">
            <Skeleton className="h-6 w-32" />
            <div className="grid gap-2.5 sm:grid-cols-3">{Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex h-[76px] items-center gap-3 rounded-inset bg-inlay px-4 [&_[data-slot=skeleton]]:bg-foreground/10">
                <Skeleton className="size-8 rounded-full" /><Skeleton className="h-4 w-24" /><Skeleton className="ms-auto h-5 w-9 rounded-full" />
              </div>
            ))}</div>
          </div>
          <div className="grid gap-5 rounded-surface bg-card p-surface">
            <Skeleton className="h-6 w-40" />
            <div className="flex items-center gap-3"><Skeleton className="size-9 rounded-full" /><div className="grid gap-1.5"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-3 w-48" /></div><Skeleton className="ms-auto h-6 w-28 rounded-full" /></div>
          </div>
        </div>
        <div className="grid content-start gap-4">
          <Skeleton className="h-4 w-24" />
          <div className="grid h-[102px] content-center gap-2.5 rounded-surface bg-card px-surface"><Skeleton className="h-9 w-32" /><Skeleton className="h-3.5 w-44" /></div>
          <div className="flex gap-2"><Skeleton className="h-7 w-20 rounded-full" /><Skeleton className="h-7 w-24 rounded-full" /></div>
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

  const actions = archived ? null : (
    <>
      {paused ? (
        <Button onClick={() => setStrip(strip === "pause" ? null : "pause")}>
          <RotateCcw data-icon="inline-start" />
          {t("resume")}
        </Button>
      ) : (
        <Button variant="outline" onClick={() => setStrip(strip === "pause" ? null : "pause")}>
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
          <DropdownMenuItem variant="destructive" onSelect={() => setStrip("archive")}>
            <Archive />
            {t("archive", { name: firstWord(company.name) })}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );

  const colour = colourOf(company);
  // The company's colour is the page's accent: switches, buttons and focus rings take it (B-765).
  const accent = { "--primary": colour, "--primary-foreground": inkOn(colour), "--ring": colour } as CSSProperties;

  return (
    <div className="grid content-start gap-[22px] px-10 pt-[30px] pb-14 max-sm:grid-cols-1 max-sm:px-4 max-sm:pt-5" style={accent}>
      {/* Moving in, the passport is the header: name, logo, state and the actions (B-756). */}
      {movingIn ? null : (
        <div className="flex items-center gap-5 max-sm:flex-wrap max-sm:gap-x-4">
          <CompanyTile company={company} size="lg" />
          <div className="grid min-w-0 flex-1 gap-1 max-sm:order-3 max-sm:basis-full">
            <h1 className="type-moment truncate max-sm:whitespace-normal">{company.name}</h1>
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="type-code text-muted-foreground">{company.slug}</span>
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
          {actions ? <div className="flex gap-2 max-sm:ms-auto">{actions}</div> : null}
        </div>
      )}

      {/* Its first month, a company is moving in: its passport; after, its weeks of use (B-611). */}
      {movingIn ? <Passport company={company} actions={actions} /> : (
        <section className="grid grid-cols-[760px_minmax(0,1fr)] items-center gap-7 rounded-surface bg-card px-7 py-[22px] max-sm:grid-cols-1 max-sm:gap-5 max-sm:px-4">
          <HatchPattern />
          <div className="overflow-hidden max-sm:-mx-4 max-sm:flex max-sm:justify-end">
            <BigLane company={company} lane={lane} />
          </div>
          <BigFigure company={company} now={now} />
        </section>
      )}

      {strip ? (
        <PreviewStrip
          key={strip}
          company={company}
          strip={strip}
          onClose={() => setStrip(null)}
        />
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-7 max-sm:grid-cols-1">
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
    "flex items-center gap-3.5 rounded-control bg-inlay px-[18px] py-3.5 max-sm:flex-wrap max-sm:[&>p]:basis-[calc(100%-2.5rem)] [&>svg]:size-[18px] [&>svg]:shrink-0";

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
      <div className="flex h-[60px] items-center gap-2.5 px-surface">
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
  const colour = colourOf(company);

  return (
    <Card
      title={t("title")}
      count={t("count", {
        on: company.modules.length,
        all: MODULES.length,
      })}
    >
      <div className="grid gap-3 px-surface pb-4 sm:grid-cols-3">
        {MODULES.map((entry) => {
          const on = company.modules.includes(entry.module);
          const weeks = company.moduleUse.find((item) => item.module === entry.module)?.weeks ?? [];
          const use = weeks.at(-1)?.signedIn ?? 0;
          const top = Math.max(1, ...weeks.map((week) => week.signedIn));
          const Icon = MODULE_ICONS[entry.module];
          const live = on && !waiting && !paused && !archived;
          return (
            <div key={entry.module} className={cn("grid content-start gap-3 rounded-inset p-4",
              on ? "bg-inlay" : "bg-transparent shadow-[inset_0_0_0_1px_var(--border)]",
              open === entry.module && "ring-2 ring-primary")}>
              <div className="flex items-center gap-2.5">
                <span
                  className={cn("grid size-7 shrink-0 place-items-center rounded-full", !on && "bg-inlay text-muted-foreground")}
                  style={on ? { background: colour, color: inkOn(colour) } : undefined}
                >
                  <Icon className="size-3.5" />
                </span>
                <b className={cn("type-label truncate font-semibold", !on && "text-muted-foreground")}>{entry.name}</b>
                {entry.fixed ? (
                  // Core HR comes with every company: on, and not for turning off.
                  <Switch className="ms-auto" checked disabled aria-label={entry.name} />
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
              {live && weeks.length ? (
                <div className="flex items-end gap-3">
                  <svg viewBox="0 0 70 24" preserveAspectRatio="none" className="h-6 flex-1" aria-hidden>
                    <polyline fill="none" stroke={colour} strokeWidth="2" vectorEffect="non-scaling-stroke"
                      points={weeks.slice(-8).map((week, i, all) => `${(i / Math.max(1, all.length - 1)) * 70},${22 - (week.signedIn / top) * 20}`).join(" ")} />
                  </svg>
                  <span className="type-meta tabular-nums">{t("used", { count: use, n: fmt.number(use) })}</span>
                </div>
              ) : null}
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
      {company.invitation ? <Invited company={company} /> : null}
      {company.administrators.map((admin) => (
        <div key={admin.userId} className="flex items-center gap-3 border-t border-border px-surface py-3.5 max-sm:flex-wrap max-sm:[&>span:last-child]:ms-12">
          <PersonAvatar name={admin.name} size="md" />
          <span className="grid min-w-0 flex-1">
            <span className="type-label truncate">{admin.name}</span>
            <span className="type-meta truncate text-muted-foreground">{admin.email}</span>
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full bg-inlay px-3 py-1 type-meta",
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
      {company.administrators.length === 0 && !company.invitation ? (
        <p className="border-t border-border px-6 py-3 type-meta text-muted-foreground">{t("none")}</p>
      ) : null}
    </Card>
  );
}

/**
 * The first administrator's invitation while it waits (the handover's block, B-756): where it stands, who it went to and
 * until when, then send it again, send it to someone else, or withdraw it after saying what that does.
 */
function Invited({ company }: { company: CompanySummary }) {
  const t = useTranslations("company.admins");
  const fmt = useFormat();
  const invitation = company.invitation!;
  const resend = useInvitationRecovery("resend");
  const reissue = useInvitationRecovery("reissue");
  const replace = useInvitationRecovery("replace");
  const revoke = useInvitationRecovery("revoke");
  const [mode, setMode] = useState<"replace" | "withdraw" | null>(null);
  const [email, setEmail] = useState("");
  const again = invitation.allowedActions.includes("resend")
    ? resend
    : invitation.allowedActions.includes("reissue")
      ? reissue
      : null;
  const ids = { tenantId: company.tenantId, invitationId: invitation.invitationId };
  const failed = invitation.lastDeliveryOutcome === "Failed";
  const open = invitation.state !== "Expired" && invitation.state !== "Revoked";
  const headline =
    invitation.state === "Expired"
      ? t("invitation.expired", { date: fmt.date(invitation.expiresAt) })
      : invitation.state === "Revoked"
        ? t("invitation.withdrawn")
        : failed
          ? t("invitation.notDelivered", { email: invitation.email })
          : t("waitingOn", { first: firstWord(invitation.name) });

  return (
    <div
      className="mx-surface mb-4 grid gap-4 rounded-control p-5 max-sm:grid-cols-1 max-sm:p-4"
      style={{ background: `color-mix(in oklab, ${colourOf(company)} 12%, var(--inlay))` }}
    >
      <span className={cn("type-subsection-title", (failed || !open) && "text-destructive")}>{headline}</span>
      <div className="flex items-center gap-3 max-sm:flex-wrap">
        <PersonAvatar name={invitation.name} photo={null} size="md" />
        <span className="grid min-w-0">
          <span className="type-label truncate">{invitation.name}</span>
          <span className="type-meta truncate text-muted-foreground">{invitation.email}</span>
        </span>
        {open ? (
          <span className="ms-auto inline-flex items-center gap-1.5 type-meta text-muted-foreground max-sm:ms-0">
            <Clock className="size-3.5" />
            {t("linkUntil", { date: fmt.date(invitation.expiresAt) })}
          </span>
        ) : null}
      </div>
      {mode === "replace" ? (
        <form
          className="flex items-center gap-3 max-sm:flex-wrap"
          onSubmit={async (event) => {
            event.preventDefault();
            const next = email.trim();
            if (!isEmailAddress(next)) return;
            try {
              await replace.mutateAsync({ ...ids, email: next });
              toast.success(t("replaced", { email: next }));
              setMode(null);
              setEmail("");
            } catch {
              toast.error(t("replaceFailed"));
            }
          }}
        >
          <Input
            autoFocus
            type="email"
            aria-label={t("replaceLabel")}
            placeholder={t("replaceLabel")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-9 max-w-80 bg-card"
          />
          <AsyncButton size="sm" type="submit" pending={replace.isLoading} disabled={!isEmailAddress(email.trim())}>
            {t("replace")}
          </AsyncButton>
          <Button size="sm" variant="ghost" type="button" onClick={() => setMode(null)}>
            {t("cancel")}
          </Button>
        </form>
      ) : mode === "withdraw" ? (
        <div className="flex items-center gap-3 max-sm:flex-wrap">
          <p className="flex-1 type-body max-sm:basis-full">
            {t("withdrawConsequence", { name: firstWord(invitation.name), company: company.name })}
          </p>
          <AsyncButton
            size="sm"
            variant="destructive"
            pending={revoke.isLoading}
            onClick={async () => {
              try {
                await revoke.mutateAsync(ids);
                toast.success(t("withdrawn", { name: invitation.name }));
                setMode(null);
              } catch {
                toast.error(t("withdrawFailed"));
              }
            }}
          >
            {t("withdrawConfirm")}
          </AsyncButton>
          <Button size="sm" variant="outline" onClick={() => setMode(null)}>
            {t("keepInvitation")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {again ? (
            <AsyncButton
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
              {t(again === reissue ? "reissueTo" : "resendTo", { first: firstWord(invitation.name) })}
            </AsyncButton>
          ) : null}
          {invitation.allowedActions.includes("replace") ? (
            <Button variant="outline" className="bg-card" onClick={() => setMode("replace")}>
              <UserPlus data-icon="inline-start" />
              {t("someoneElseInstead")}
            </Button>
          ) : null}
          {invitation.allowedActions.includes("revoke") ? (
            <Button variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={() => setMode("withdraw")}>
              {t("withdrawInvitation")}
            </Button>
          ) : null}
        </div>
      )}
    </div>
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
/**
 * The document's sidebar (B-765): unframed. Their time first, for whoever calls them; what they set for themselves;
 * then Fusion's line: the counts it keeps, and what never leaves the company. Modules and stamps stay in the main column.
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
  const now = useMinute();

  return (
    <aside className="sticky top-bar-0 grid content-start gap-7 pt-2">
      <section className="grid gap-3">
        <h2 className="type-label font-semibold">{t("theirTime")}</h2>
        {tenant.error ? (
          <span className="type-body text-muted-foreground">{t("unavailable")}</span>
        ) : !detail || !now ? (
          <Skeleton className="h-36 rounded-inset" />
        ) : (
          <>
            <Clock24 timeZone={detail.timeZone} now={now} reader={reader} />
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex h-8 items-center gap-2 rounded-full bg-card px-3 type-meta">
                <Languages className={cn("size-3.5", company.brandColor ? "text-primary" : "text-primary-ink")} aria-hidden />
                {languageName(detail.locale, reader)}
              </span>
              {detail.industry ? (
                <span className="inline-flex h-8 items-center gap-2 rounded-full bg-card px-3 type-meta">
                  <Briefcase className={cn("size-3.5", company.brandColor ? "text-primary" : "text-primary-ink")} aria-hidden />
                  {industryLabel(detail.industry, sayProvisioning)}
                </span>
              ) : null}
              {movingIn ? null : (
                <span className="inline-flex h-8 items-center gap-2 rounded-full bg-card px-3 type-meta">
                  {t("openedOn", { date: fmt.date(company.openedAt, { year: "always" }) })}
                </span>
              )}
            </div>
          </>
        )}
      </section>
      <section className="grid gap-4 border-t border-border pt-7">
        <h2 className="flex items-center gap-2 type-label font-semibold">
          <ShieldCheck className="size-4 text-success" aria-hidden />
          {t("sees")}
        </h2>
        {company.people === null ? null : (
          <div className="flex items-baseline gap-6">
            <span className="flex items-baseline gap-2">
              <b className="font-editorial text-[1.75rem] leading-none font-medium tabular-nums">{fmt.number(company.people)}</b>
              <span className="type-body text-muted-foreground">{t("people")}</span>
            </span>
            <span className="flex items-baseline gap-2">
              <b className="font-editorial text-[1.75rem] leading-none font-medium tabular-nums">{arrived ? fmt.number(thisWeek) : "0"}</b>
              <span className="type-body text-muted-foreground">{t("signedInThisWeek")}</span>
            </span>
          </div>
        )}
        <Redacted label={t("private")} />
      </section>
    </aside>
  );
}

/**
 * What Fusion never sees, drawn: a company's roster with every name and record blurred out, sealed with a lock and
 * the one line that says so. Decoration that carries the promise at a glance (B-765).
 */
function Redacted({ label }: { label: string }) {
  const rows = [
    ["w-24", "w-14"],
    ["w-32", "w-10"],
    ["w-20", "w-16"],
    ["w-28", "w-12"],
  ];
  return (
    <div className="relative overflow-hidden rounded-inset bg-card px-5 py-4">
      <ul aria-hidden className="grid gap-3.5 blur-[2.5px] select-none">
        {rows.map(([name, meta], index) => (
          <li key={index} className="flex items-center gap-3">
            <span className="size-7 shrink-0 rounded-full" style={{ background: `color-mix(in oklab, var(--primary) ${28 - index * 5}%, var(--inlay))` }} />
            <span className={cn("h-2.5 rounded-full bg-foreground/25", name)} />
            <span className={cn("ms-auto h-2.5 rounded-full bg-foreground/12", meta)} />
          </li>
        ))}
      </ul>
      <div className="absolute inset-0 grid place-items-center p-4">
        <span className="flex max-w-[15rem] items-center gap-2.5 rounded-control bg-card px-4 py-3 type-label leading-snug shadow-lg">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <Lock className="size-4" aria-hidden />
          </span>
          {label}
        </span>
      </div>
    </div>
  );
}

/** The time where the company is, large, and how far it is from the reader's own. */
function Clock24({ timeZone, now, reader }: { timeZone: string; now: Date; reader: string }) {
  const t = useTranslations("company.rail");
  const city = timeZone.split("/").at(-1)?.replace(/_/g, " ") ?? timeZone;
  const time = dateFormatter({ hour: "2-digit", minute: "2-digit", timeZone }, formatLocale(reader)).format(now);
  const hours = Math.round((offsetMinutes(timeZone, now) - offsetMinutes(undefined, now)) / 60);
  return (
    <div className="grid gap-1 rounded-inset bg-card px-5 py-4">
      <span className="font-editorial text-[2.75rem] leading-none tabular-nums">{time}</span>
      <span className="type-body">
        {hours === 0
          ? t("same", { city })
          : t(hours > 0 ? "ahead" : "behind", { city, count: Math.abs(hours) })}
      </span>
    </div>
  );
}

/** A time zone's distance from UTC at that moment, in minutes ("GMT+01:00" → 60); the reader's own when none is given. */
function offsetMinutes(timeZone: string | undefined, now: Date): number {
  const name = dateFormatter({ timeZone, timeZoneName: "longOffset" }).formatToParts(now).find((part) => part.type === "timeZoneName")?.value ?? "";
  const match = /([+-])(\d{2}):?(\d{2})?/.exec(name);
  return match ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3] ?? 0)) : 0;
}

/** The current minute, client-side only (null on the server, so nothing mismatches at hydration). */
function useMinute(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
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
