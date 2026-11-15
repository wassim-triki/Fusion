"use client";

import { useSay } from "@repo/ds/lib/say";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import {
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DatePicker,
  Input,
  Label,
  Sheet,
  SheetContent,
  SheetTitle,
} from "@repo/ds";
import { PageListSkeleton } from "@repo/ds/shell";
import { toast } from "sonner";
import { useBreadcrumbLabel } from "@repo/ds/shell";
import { useOrgChartAccess } from "@repo/auth";
import {
  canAccessCorePeople,
  canAccessCoreTeam,
  canEnterPerformance,
  canManageCoreEmployees,
  canViewWorkforceAccess,
  canManageWorkforceAccess,
  useAuth, PageFailure } from "@repo/auth";
import { classifyApiError, type WorkforceAccessCandidateDto } from "@repo/api";
import { ArrowLeftRight, CalendarDays, Camera, Check, ChevronRight, Link2, MessageSquarePlus, MoreHorizontal, RotateCcw, UserRoundPlus, TreePalm, UserRoundX, Workflow } from "@repo/ds/icons";
import {
  usePeopleAccessStatus,
  usePeopleJobHistory,
  usePeoplePersonal,
  usePeopleProfile,
  usePeopleTimeline,
  useUpdatePeopleWorkEmail,
} from "../api/use-people";
import { useWorkforceDate } from "./workforce-ui";
import { WorkerProfile } from "./worker-profile/worker-profile";
import { PerformanceRecordView, PerformanceTabView, usePerformanceSummary } from "./record-views";
import { WorkerProfileSkeleton } from "./worker-profile/worker-profile-skeleton";
import { fromPeopleProfile } from "./worker-profile/worker-profile-view";
import { PersonRoles } from "@/features/settings/roles/person-roles";
import { AccessTab } from "./worker-profile/access-tab";
import { PersonSignInLinks } from "@/features/settings/sso/person-sign-in";
import { AccountInspector } from "@/features/workforce-access/components/account-inspector";
import { AccessHistory } from "./worker-profile/access-history";
import { IdentityCorrection } from "@/features/workforce-access/components/identity-correction";
import { JobTab } from "./worker-profile/job-tab";
import { PersonalTab, useSeenBy } from "./worker-profile/personal-tab";
import { BirthdaySharing } from "@/features/checklists/birthday-sharing";
import { ChecklistSection } from "@/features/checklists/checklist-section";
import { OverviewTab, performanceUpcoming, useDayParts } from "./worker-profile/overview-tab";
import { useFormat } from "@repo/ds/lib/use-format";
import { DocumentsTab } from "./worker-profile/documents-tab";
import { PhotoDialog } from "./worker-profile/photo-dialog";
import { useProfileTabs } from "./worker-profile/profile-tabs";
import { useRecentRecord } from "@repo/api/react";
import { useChangeSheet } from "../changes/change-sheet";
import { usePendingRequestCards } from "@/features/changes/pending-requests";
import { ComingUpCard, changeDay } from "../changes/coming-up";
import { DottedLines } from "../changes/dotted-lines";
import { useChangeRights } from "../changes/use-changes";
import { useInvitationMutations } from "../api/use-people-directory";

function isoDay(value: string): string {
  return value.length >= 10 ? value.slice(0, 10) : value;
}

/**
 * One person's page across modules (B-180): Core HR's record, My profile and Performance's person page are this one
 * page. `self` is the signed-in person's own page at /profile; the tabs follow what the viewer may see.
 */
export default function PeopleProfileWorkspace({
  employeeKey,
  self = false,
  selfService,
  design = "band",
}: {
  employeeKey: string;
  self?: boolean;
  /** The page's design: "rail" is D-144's other option, at /people/{key}/rail to compare (B-494). */
  design?: "band" | "rail";
  /** The company's self-service rules, for the person's own Personal tab. */
  selfService?: { canEditPreferredName: boolean; canEditPhone: boolean };
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const asOfParam = searchParams.get("asOf");

  const { user, isLoading: authLoading } = useAuth();
  const orgChart = useOrgChartAccess();
  const t = useTranslations("profile.record");
  const nav = useTranslations("frame.nav");
  const tPhoto = useTranslations("profile.band");
  const say = useSay("profile");
  const locale = useLocale();
  const workforceDate = useWorkforceDate();
  const canManage = canManageCoreEmployees(user);
  const rights = useChangeRights();
  const changeSheet = useChangeSheet(employeeKey);
  const tc = useTranslations("changes.menu");
  // Performance exists only where the viewer can enter it (hide, don't deny).
  const showPerformance = canEnterPerformance(user);
  // Managers and HR may see more than the directory; the Personal read says how much for this person.
  const canExplore = canAccessCoreTeam(user);
  const canSeeAccess = canAccessCorePeople(user);
  const mayExplore = canExplore || canSeeAccess || canManage;

  const profile = usePeopleProfile(employeeKey, asOfParam);
  const isSelf = Boolean(user?.employeeId) && user?.employeeId === profile.data?.identity.employeeId;
  const personal = usePeoplePersonal(employeeKey, Boolean(profile.data) && (mayExplore || isSelf));
  // A colleague outside the viewer's branch: header, rail and reporting line only.
  const directoryOnly = personal.data ? personal.data.access === "Directory" : !(mayExplore || isSelf);
  const tabsKnown = Boolean(personal.data) || personal.error != null || !(mayExplore || isSelf);
  const explores = tabsKnown && !directoryOnly;
  const seesAll = personal.data?.access === "Full";

  const { tab, tabs } = useProfileTabs({
    job: explores,
    personal: explores,
    performance: showPerformance,
    documents: seesAll,
    access: canSeeAccess,
  });
  const seenBy = useSeenBy(personal.data?.audience, isSelf, profile.data?.identity.displayName ?? "");
  const [asOfOpen, setAsOfOpen] = useState(false);
  const tUp = useTranslations("profile.overview");
  const format = useFormat();
  const dayParts = useDayParts();
  // Performance's part of Coming up, from the same summary the Performance section reads.
  const summary = usePerformanceSummary(profile.data?.identity.employeeId ?? "", showPerformance);
  const timeline = usePeopleTimeline(employeeKey, Boolean(profile.data) && explores && (tab === "job" || tab === "overview"));
  const jobHistory = usePeopleJobHistory(employeeKey, Boolean(profile.data) && explores && tab === "job");
  // Whoever may invite reads it on every tab, so the ⋯ menu can offer the invitation (D-134).
  const access = usePeopleAccessStatus(employeeKey, Boolean(profile.data) && canSeeAccess && (tab === "access" || canManageWorkforceAccess(user)));
  const invitations = useInvitationMutations();
  const ti = useTranslations("people.directory");
  const managerKey = profile.data?.primaryManager?.employeeKey ?? "";
  const team = usePeopleProfile(explores && profile.data?.directReportCount === 0 ? managerKey : "", null);

  const [workEmailEditorOpen, setWorkEmailEditorOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  // The person's Fusion account, opened from the Access tab (it used to live on Workforce access, D-11).
  const [accountOpen, setAccountOpen] = useState(false);
  const [correcting, setCorrecting] = useState<WorkforceAccessCandidateDto | null>(null);
  const workEmailActionHandled = useRef(false);
  const requestedAction = searchParams.get("action");
  const returnTo = null;

  const established = searchParams.get("established");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [showResult, setShowResult] = useState(Boolean(established));
  useBreadcrumbLabel(employeeKey, profile.data?.identity.displayName);
  useRecentRecord(
    "core",
    profile.data && !self
      ? { label: profile.data.identity.displayName, kind: "Person", href: `/core/people/${encodeURIComponent(employeeKey)}` }
      : null,
  );

  useEffect(() => {
    if (profile.data && established) headingRef.current?.focus();
  }, [established, profile.data]);

  useEffect(() => {
    if (!showResult) return;
    const timer = window.setTimeout(() => setShowResult(false), 6000);
    return () => window.clearTimeout(timer);
  }, [showResult]);

  useEffect(() => {
    if (requestedAction !== "work-email") {
      workEmailActionHandled.current = false;
      return;
    }
    if (
      workEmailActionHandled.current ||
      !profile.data ||
      !canManage ||
      profile.data.isAsOf
    ) {
      return;
    }

    workEmailActionHandled.current = true;
    setWorkEmailEditorOpen(true);
    const nextSearchParams = new URLSearchParams(searchParams.toString());
    nextSearchParams.delete("action");
    const nextSearch = nextSearchParams.toString();
    window.history.replaceState(
      window.history.state,
      "",
      nextSearch ? `${pathname}?${nextSearch}` : pathname
    );
  }, [canManage, pathname, profile.data, requestedAction, searchParams]);

  // Requests about this person that wait for an answer, for whoever approves, asked or can change (B-179).
  const managesThisPerson = Boolean(rights.employeeId) && profile.data?.primaryManager?.employeeId === rights.employeeId;
  const pendingRequests = usePendingRequestCards(employeeKey,
    Boolean(profile.data) && !profile.data?.isAsOf && (rights.approve || canManage || (rights.propose && managesThisPerson)));

  if (profile.isLoading || authLoading) return <WorkerProfileSkeleton />;

  if (profile.error || !profile.data) {
    return (
      <PageFailure
        error={profile.error}
        onRetry={() => void profile.refetch()}
        back={{ href: "/core/people", label: nav("people") }}
      />
    );
  }

  const employee = profile.data;
  const isAsOf = employee.isAsOf;
  const view = fromPeopleProfile(
    employee,
    timeline.data?.timeline,
    canSeeAccess ? (access.data ?? null) : null,
    { say, locale }
  );

  const isFormer = employee.employment.state === "Former";
  // Reporting admins change the line too; the panel shows them only the line and the team. A manager who may propose
  // changes describes one for their direct reports (B-179).
  const proposesHere = rights.propose && !canManage && managesThisPerson;
  const showActions = (rights.lines || proposesHere) && !isAsOf && (!isFormer || canManage);
  const orgChartHref = orgChart.canSee ? `/organization?focus=${encodeURIComponent(employeeKey)}` : undefined;
  const goAsOf = (date: string) => router.push(`${pathname}?asOf=${date}${tab === "overview" ? "" : `&tab=${tab}`}`);
  const returnToToday = () => router.push(tab === "overview" ? pathname : `${pathname}?tab=${tab}`);

  const accessState = access.isLoading ? ("loading" as const) : access.error ? ("error" as const) : ("ready" as const);
  const canManageWorkEmail = canManage && !isAsOf;
  const accessAction =
    access.data && view.workEmail && canViewWorkforceAccess(user) ? (
      <Button variant="link" className="h-auto p-0 type-meta text-primary-ink" onClick={() => setAccountOpen(true)}>
        {access.data.state === "NoAccess" ? t("setUpAccess") : t("reviewAccess")}
      </Button>
    ) : undefined;
  const workEmailAction = canManageWorkEmail ? (
    <Button writes
      variant="link"
      className="h-auto p-0 type-meta text-primary-ink"
      onClick={() => setWorkEmailEditorOpen(true)}
    >
      {view.workEmail ? t("editWorkEmail") : t("addWorkEmail")}
      <ChevronRight className="ms-1 size-3.5 rtl:rotate-180" aria-hidden />
    </Button>
  ) : undefined;

  const jobHistoryForbidden = Boolean(jobHistory.error) && classifyApiError(jobHistory.error) === "auth";
  const timelineForbidden = Boolean(timeline.error) && classifyApiError(timeline.error) === "auth";
  const teammates = (team.data?.directReports ?? [])
    .filter((mate) => mate.employeeKey !== employeeKey)
    .map((mate) => ({ name: mate.displayName, href: `/people/${mate.employeeKey}`, jobTitle: mate.jobTitle, photoUrl: mate.photoUrl }));
  const canChangePhoto = !isAsOf && (canManage || (isSelf && personal.data?.canEdit === true));
  const hasDottedLines = employee.dottedLineManagers.length > 0 || (rights.lines && !isFormer);

  const tabHref = (key: string) => tabs.find((item) => item.key === key)?.href;
  const comingUpCards = !isAsOf
    ? [
        ...pendingRequests.cards,
        ...employee.comingUp.map((change) => (
          <ComingUpCard key={change.id} change={change} canChange={change.details.isReportingOnly ? rights.lines : rights.people} onEdit={changeSheet.edit}
            seeHref={canExplore ? `${pathname}?asOf=${changeDay(change)}` : undefined} />
        )),
      ]
    : [];

  const body = !tabsKnown ? (
    <PageListSkeleton rows={4} />
  ) : tab === "personal" ? (
    <div className="space-y-5">
      <PersonalTab
        employeeKey={employeeKey}
        displayName={view.displayName}
        workEmail={view.workEmail}
        isSelf={isSelf}
        selfService={isSelf ? selfService : undefined}
      />
      {isSelf && !isAsOf ? <BirthdaySharing /> : null}
    </div>
  ) : tab === "performance" ? (
    <PerformanceTabView employeeId={employee.identity.employeeId} />
  ) : tab === "documents" ? (
    <DocumentsTab employeeKey={employeeKey} audience={seenBy?.full} />
  ) : tab === "access" ? (
    <AccessTab
      view={view}
      state={accessState}
      onRetry={() => void access.refetch()}
      accessAction={accessAction}
      workEmailAction={workEmailAction}
      roles={<PersonRoles employeeId={employee.identity.employeeId} />}
      signInWith={<PersonSignInLinks userId={access.data?.userId} />}
      history={
        canViewWorkforceAccess(user) ? (
          <AccessHistory employeeId={employee.identity.employeeId} firstName={view.displayName.split(" ")[0] ?? view.displayName} />
        ) : undefined
      }
    />
  ) : tab === "job" ? (
    <JobTab
      view={view}
      jobHistory={
        jobHistoryForbidden
          ? undefined
          : {
              rows: jobHistory.data?.rows,
              isLoading: jobHistory.isLoading,
              failed: Boolean(jobHistory.error),
              retry: () => void jobHistory.refetch(),
            }
      }
      timeline={timelineForbidden ? undefined : { events: view.timeline, isLoading: timeline.isLoading }}
      dottedLines={!isAsOf && hasDottedLines ? <DottedLines person={employee} canEdit={rights.lines && !isFormer} /> : undefined}
      comingUp={!isAsOf && (comingUpCards.length > 0 || showActions) ? comingUpCards : undefined}
      onSchedule={showActions && !isFormer ? () => changeSheet.start(employeeKey, "job") : undefined}
    />
  ) : (
    <OverviewTab
      view={view}
      canEditAbout={!isAsOf && personal.data?.canEdit === true}
      isSelf={isSelf}
      changes={comingUpCards}
      upcoming={showPerformance ? performanceUpcoming(summary.data, {
        oneOnOne: tUp("oneOnOne", { name: view.displayName }),
        asked: (by, title) => tUp("asked", { by, title }),
        askedOn: (date) => tUp("askedOn", { date: format.date(date) }),
        review: (round) => tUp("review", { round }),
        reviewDue: (date) => tUp("reviewDue", { date: format.date(date) }),
        open: tUp("open"),
        today: tUp("today"),
        month: dayParts.month,
        day: dayParts.day,
        time: (iso) => format.time(iso),
        date: (iso) => format.date(iso, { weekday: true }),
      }) : []}
      performance={showPerformance ? <PerformanceRecordView employeeId={employee.identity.employeeId} /> : undefined}
      performanceHref={showPerformance ? tabHref("performance") : undefined}
      timeline={explores && !timelineForbidden ? { isLoading: timeline.isLoading } : undefined}
      jobHref={tabHref("job")}
      checklist={isAsOf ? undefined : <ChecklistSection employeeKey={employeeKey} isSelf={isSelf} />}
      teammates={teammates}
      design={design}
    />
  );

  const firstName = view.displayName.split(" ")[0] ?? view.displayName;
  const invitable = canManageWorkforceAccess(user) && !isSelf && !isFormer && !isAsOf && Boolean(view.workEmail) && access.data?.state === "NoAccess";
  const invite = () => {
    invitations.send.mutateAsync({ audience: "Chosen", employeeIds: [employee.identity.employeeId] })
      .then((result) => {
        if (result.invited + result.linked > 0) toast.success(ti("invitedOne", { name: firstName }));
        else toast.error(ti("notSent", { name: firstName }));
        void access.refetch();
      })
      .catch(() => toast.error(ti("notSent", { name: firstName })));
  };

  // The band's ⋯ menu (D-01): whatever else there is to do with this person, never empty.
  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="outline" aria-label={tc("more")}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {invitable ? (
          <DropdownMenuItem disabled={invitations.send.isLoading} onSelect={invite}>
            <UserRoundPlus className="size-4" /> {ti("invite", { name: firstName })}
          </DropdownMenuItem>
        ) : null}
        {showPerformance && !isSelf ? (
          <DropdownMenuItem asChild>
            <a href={`/performance/feedback?give=${encodeURIComponent(employee.identity.employeeId)}`}>
              <MessageSquarePlus className="size-4" /> {tc("giveFeedback")}
            </a>
          </DropdownMenuItem>
        ) : null}
        {orgChartHref ? (
          <DropdownMenuItem asChild>
            <Link href={orgChartHref}><Workflow className="size-4" /> {tc("showInChart")}</Link>
          </DropdownMenuItem>
        ) : null}
        {explores && canExplore && !isAsOf ? (
          <DropdownMenuItem onSelect={() => setAsOfOpen(true)}>
            <CalendarDays className="size-4" /> {tc("asOf")}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          onSelect={() => {
            void navigator.clipboard?.writeText(`${window.location.origin}/core/people/${encodeURIComponent(employeeKey)}`).then(() => toast.success(tc("linkCopied")));
          }}
        >
          <Link2 className="size-4" /> {tc("copyLink")}
        </DropdownMenuItem>
        {showActions && (canManage || proposesHere) && !isFormer ? (
          <DropdownMenuItem onSelect={() => changeSheet.start(employeeKey, "leave")}>
            <TreePalm className="size-4" /> {tc("setLeave")}
          </DropdownMenuItem>
        ) : null}
        {showActions && canManage && !isFormer ? (
          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => changeSheet.start(employeeKey, "end")}>
            <UserRoundX className="size-4" /> {tc("endEmployment")}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {established
          ? established === "hire"
            ? t("hiredAnnouncement")
            : t("addedAnnouncement")
          : ""}
      </div>
      <WorkerProfile
        view={view}
        headingRef={headingRef}
        tabs={tabsKnown ? tabs : undefined}
        workEmailAction={workEmailAction}
        design={design}
        currentTab={tab}
        teammates={teammates}
        nameBadge={
          showResult && established ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-subtle px-2.5 py-1 type-meta font-medium text-foreground animate-in fade-in">
              <Check className="size-3.5 text-success" aria-hidden />
              {established === "hire" ? t("hired") : t("added")}
            </span>
          ) : undefined
        }
        photoAction={
          canChangePhoto ? (
            <Button writes size="icon" variant="outline" className="size-9 rounded-full bg-popover shadow-raised dark:bg-popover dark:hover:bg-muted" aria-label={tPhoto("changePhoto")} onClick={() => setPhotoOpen(true)}>
              <Camera className="size-4" aria-hidden />
            </Button>
          ) : undefined
        }
        headerActions={
          <>
            {isAsOf ? (
              <div className="inline-flex items-center gap-2.5 rounded-full border border-primary/30 bg-primary/[0.06] py-1.5 ps-3.5 pe-1.5 animate-in fade-in">
                <span className="type-label">
                  {t("asOf", { date: workforceDate(employee.viewedDate, { month: "long" }) })}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1.5 rounded-full px-2.5 text-muted-foreground hover:text-foreground"
                  onClick={returnToToday}
                >
                  <RotateCcw className="size-3.5" /> {t("today")}
                </Button>
              </div>
            ) : null}
            {showActions ? (
              isFormer ? (
                <Button writes variant="outline" onClick={() => changeSheet.start(employeeKey, "start")}>
                  <UserRoundPlus className="size-4" /> {tc("startEmployment")}
                </Button>
              ) : (
                <Button writes onClick={() => changeSheet.start(employeeKey, "job")}>
                  <ArrowLeftRight className="size-4" /> {canManage ? tc("makeChange") : proposesHere ? tc("propose") : tc("changeManager")}
                </Button>
              )
            ) : null}
            {menu}
          </>
        }
      >
        {body}
      </WorkerProfile>
      <AsOfDialog open={asOfOpen} onOpenChange={setAsOfOpen} today={isoDay(employee.viewedDate)} onPick={(date) => { setAsOfOpen(false); goAsOf(date); }} />
      {self ? null : <DesignSwitch employeeKey={employeeKey} design={design} />}
      {changeSheet.element}
      {pendingRequests.sheet}
      {canViewWorkforceAccess(user) ? (
        <AccountInspector
          employeeId={accountOpen ? employee.identity.employeeId : null}
          accessState={null}
          canManage={canManageWorkforceAccess(user)}
          onOpenChange={setAccountOpen}
          onCorrect={(candidate) => {
            setAccountOpen(false);
            setCorrecting(candidate);
          }}
        />
      ) : null}
      <Sheet open={Boolean(correcting)} onOpenChange={(open) => { if (!open) setCorrecting(null); }}>
        <SheetContent side="right" className="w-full overflow-y-auto p-0 sm:!max-w-xl">
          <SheetTitle className="sr-only">{t("reviewAccess")}</SheetTitle>
          {correcting ? (
            <IdentityCorrection
              source={correcting}
              onBack={() => {
                setCorrecting(null);
                setAccountOpen(true);
              }}
              onDone={() => {
                setCorrecting(null);
                void access.refetch();
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>
      {canChangePhoto ? (
        <PhotoDialog
          open={photoOpen}
          onOpenChange={setPhotoOpen}
          employeeKey={employeeKey}
          displayName={view.displayName}
          photoUrl={view.photoUrl}
          isSelf={isSelf}
        />
      ) : null}
      <WorkEmailEditorDialog
        open={workEmailEditorOpen}
        onOpenChange={setWorkEmailEditorOpen}
        employeeKey={employeeKey}
        displayName={employee.identity.displayName}
        employeeNumber={employee.identity.employeeNumber}
        currentEmail={employee.identity.workEmail}
        expectedVersion={employee.version}
        returnTo={returnTo}
      />
    </>
  );
}

/** Flips between the two person page designs while the user compares them (B-494); goes once one is picked. */
function DesignSwitch({ employeeKey, design }: { employeeKey: string; design: "band" | "rail" }) {
  const t = useTranslations("profile.design");
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const base = `/people/${encodeURIComponent(employeeKey)}`;
  const options = [
    { key: "band" as const, label: t("band"), href: base },
    { key: "rail" as const, label: t("rail"), href: `${base}/rail` },
  ];
  return (
    <nav aria-label={t("label")} className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border bg-popover p-1 shadow-raised">
      <span className="px-2.5 type-meta text-muted-foreground">{t("label")}</span>
      {options.map((option) => (
        <Link
          key={option.key}
          href={search ? `${option.href}?${search}` : option.href}
          aria-current={design === option.key ? "page" : undefined}
          className={design === option.key
            ? "rounded-full bg-primary px-3 py-1.5 type-label text-primary-foreground"
            : "rounded-full px-3 py-1.5 type-label text-muted-foreground hover:bg-foreground/5 hover:text-foreground"}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}

/** The page as it stood on another date, picked from the ⋯ menu. */
function AsOfDialog({
  open,
  onOpenChange,
  today,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  today: string;
  onPick: (date: string) => void;
}) {
  const t = useTranslations("profile.record");
  const [date, setDate] = useState(today);
  useEffect(() => {
    if (open) setDate(today);
  }, [open, today]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("viewAsOfDate")}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-5 pt-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (date) onPick(date);
          }}
        >
          <DatePicker value={date} onChange={setDate} aria-label={t("viewAsOfDate")} />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
            <Button type="submit" disabled={!date}>{t("show")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function WorkEmailEditorDialog({
  open,
  onOpenChange,
  employeeKey,
  displayName,
  employeeNumber,
  currentEmail,
  expectedVersion,
  returnTo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeKey: string;
  displayName: string;
  employeeNumber: string;
  currentEmail: string | null;
  expectedVersion: number;
  returnTo: string | null;
}) {
  const router = useRouter();
  const t = useTranslations("profile.workEmail");
  const english = useLocale() === "en";
  const record = useTranslations("profile.record");
  const editTitle = record("editWorkEmail");
  const addTitle = record("addWorkEmail");
  const updateWorkEmail = useUpdatePeopleWorkEmail(employeeKey);
  const [draft, setDraft] = useState(currentEmail ?? "");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(currentEmail ?? "");
    setError(null);
  }, [currentEmail, open]);

  async function handleSubmit() {
    const workEmail = draft.trim().toLowerCase();
    if (!workEmail) {
      setError(t("required"));
      return;
    }

    setError(null);
    try {
      await updateWorkEmail.mutateAsync({ workEmail, expectedVersion });
      toast.success(currentEmail ? t("updated") : t("added"));
      onOpenChange(false);
      if (returnTo) router.push(returnTo);
    } catch (mutationError) {
      setError(
        english && mutationError instanceof Error && mutationError.message.trim()
          ? mutationError.message
          : t("failed")
      );
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!updateWorkEmail.isLoading) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {currentEmail ? editTitle : addTitle}
          </DialogTitle>
        </DialogHeader>

        <form
          className="space-y-5 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
        >
          <div className="rounded-surface border bg-inlay px-4 py-3">
            <p className="type-label">{displayName}</p>
            <p className="mt-1 type-code text-muted-foreground">
              {employeeNumber}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="people-work-email">{t("label")}</Label>
            <Input
              id="people-work-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={updateWorkEmail.isLoading}
              placeholder={t("placeholder")}
              aria-invalid={error ? true : undefined}
            />
          </div>

          {error ? (
            <p
              className="rounded-control bg-danger/10 px-3 py-2 type-meta font-medium text-danger"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={updateWorkEmail.isLoading}
            >
              {t("cancel")}
            </Button>
            <Button writes
              type="submit"
              disabled={!draft.trim() || updateWorkEmail.isLoading}
            >
              {updateWorkEmail.isLoading ? t("saving") : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
