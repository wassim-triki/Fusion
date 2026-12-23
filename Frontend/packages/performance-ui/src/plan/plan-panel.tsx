"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  createPerformanceApi,
  createPlatformApiClient,
  performanceQueryKeys,
  type EmployeePlanDto,
  type PlanGoalChangeDto,
  type PlanObjectiveDto,
} from "@repo/api";
import {
  useApiMutation,
  useApiQuery,
  useApiQueryClient,
} from "@repo/api/query";
import { Button } from "@repo/ds/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@repo/ds/components/ui/sheet";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { AsyncButton, Said } from "@repo/ds/shell";
import { formatDate } from "@repo/ds/lib/dates";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Lightbulb,
  Pencil,
  Undo2,
} from "@repo/ds/icons";
import { PersonInitials } from "../people";
import { ObjectiveStatusBadge } from "../objective-status";
import { PlanChain, planShares, teamGoalOf, type GoalOwner } from "./plan-chain";

type Decided = "approved" | "sentBack" | null;

function usePerformance() {
  const client = useMemo(() => createPlatformApiClient(), []);
  return useMemo(() => createPerformanceApi(client), [client]);
}

const firstOf = (name: string | null | undefined) =>
  (name ?? "").trim().split(" ")[0] ?? "";
const day = (iso: string, locale: string) =>
  formatDate(iso.slice(0, 10), { locale });
const fullDay = (iso: string, locale: string) =>
  formatDate(iso.slice(0, 10), { year: "always", locale });

/** A value in its measure's units: "90%", "14 revisions". */
function valueIn(unit: string | null | undefined, value: number): string {
  const v = +value.toFixed(1);
  const u = unit?.trim();
  return !u || u.startsWith("%") ? `${v}%` : `${v} ${u}`;
}

/**
 * Someone's plan as a wide panel over where the reader was, in Performance or on Home (D-109, B-754): whose plan and
 * when it was sent, the decision opposite, then the plan as its owner wrote it, the chain under the team's goal. A goal
 * opens in place with its measure, its steps and its dates. Sending back asks for the note in the panel; either
 * answer says what happened where the buttons were. `actions` adds what the host offers beyond the reviewer's
 * decision (an administrator's approval, asking for an update).
 */
export function PlanPanel({
  cycleId,
  planId,
  onClose,
  onDecided,
  sendingBack = false,
  actions,
}: {
  cycleId: string;
  planId: string;
  onClose: () => void;
  /** After an approval or a send-back, for the host to refresh what it shows. */
  onDecided?: (kind: Exclude<Decided, null>) => void;
  /** Opened to send it back: the note is already open. */
  sendingBack?: boolean;
  actions?: (plan: EmployeePlanDto) => ReactNode;
}) {
  const t = useTranslations("performanceUi.PlanPanel");
  const performance = usePerformance();
  const [open, setOpen] = useState(true);
  const detail = useApiQuery(
    performanceQueryKeys.planDetail(cycleId, planId),
    (signal) => performance.getPlanDetail(cycleId, planId, signal)
  );
  const map = useApiQuery(
    performanceQueryKeys.alignmentMap(cycleId),
    (signal) => performance.getAlignmentMap(cycleId, signal)
  );
  const plan = detail.data;

  let body: ReactNode;
  if (detail.error)
    body = (
      <div className="grid justify-items-center gap-3 py-24 text-center">
        <p className="type-panel-title text-foreground">{t("couldNotLoad")}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void detail.refetch()}
        >
          {t("tryAgain")}
        </Button>
      </div>
    );
  else if (!plan || (map.isLoading && !map.error)) body = <PanelLoading />;
  else
    body = (
      <PlanBody
        plan={plan}
        team={
          map.data
            ? teamGoalOf(map.data.nodes, { goals: plan.objectives })
            : null
        }
        ownerOf={(objectiveId) => {
          const node = map.data?.nodes.find((x) => x.id === objectiveId);
          return node ? { id: node.ownerEmployeeId, name: node.ownerName } : null;
        }}
        sendingBack={sendingBack}
        onDecided={onDecided}
        actions={actions}
      />
    );

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        setOpen(false);
        onClose();
      }}
    >
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden bg-card p-0 data-[side=right]:sm:max-w-[780px]">
        <SheetTitle className="sr-only">
          {plan?.employee.name
            ? t("sPlan", { name: plan.employee.name })
            : t("plan")}
        </SheetTitle>
        <SheetDescription className="sr-only">
          {t("description")}
        </SheetDescription>
        <div className="min-h-0 flex-1 overflow-y-auto px-8 pt-7 pb-10">
          {body}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function PlanBody({
  plan,
  team,
  ownerOf,
  sendingBack,
  onDecided,
  actions,
}: {
  plan: EmployeePlanDto;
  team: ReturnType<typeof teamGoalOf>;
  ownerOf: (objectiveId: string) => GoalOwner | null;
  sendingBack: boolean;
  onDecided?: (kind: Exclude<Decided, null>) => void;
  actions?: (plan: EmployeePlanDto) => ReactNode;
}) {
  const first = firstOf(plan.employee.name) || plan.employee.name || "";
  const [openId, setOpenId] = useState<string | null>(null);
  const [decided, setDecided] = useState<Decided>(null);
  const running = plan.isLocked;
  const changes = running ? [] : (plan.changesSinceReturn ?? []);

  return (
    <div className="grid gap-7">
      <PlanHead
        plan={plan}
        first={first}
        decided={decided}
        sendingBack={sendingBack}
        onDecided={(kind) => {
          setDecided(kind);
          onDecided?.(kind);
        }}
        actions={actions}
      />
      <PlanChain
        team={team}
        ownerOf={ownerOf}
        goals={plan.objectives}
        shares={planShares(plan.objectives)}
        openId={openId}
        onOpen={(id) => setOpenId((was) => (was === id ? null : id))}
        below={(goal) => (
          <GoalBelow
            goal={goal}
            first={first}
            open={openId === goal.id}
            running={running}
            change={changes.find((c) => c.objectiveId === goal.id) ?? null}
          />
        )}
        adding={null}
        writer={null}
        whose={first}
      />
      <Development cycleId={plan.cycleId} employeeId={plan.employee.id} />
      {running ? null : <LastNote plan={plan} first={first} />}
    </div>
  );
}

/** Whose plan and when it came, with the decision opposite; the note to send it back opens under it. */
function PlanHead({
  plan,
  first,
  decided,
  sendingBack,
  onDecided,
  actions,
}: {
  plan: EmployeePlanDto;
  first: string;
  decided: Decided;
  sendingBack: boolean;
  onDecided: (kind: Exclude<Decided, null>) => void;
  actions?: (plan: EmployeePlanDto) => ReactNode;
}) {
  const t = useTranslations("performanceUi.PlanPanel");
  const locale = useLocale();
  const performance = usePerformance();
  const cache = useApiQueryClient();
  const [writing, setWriting] = useState(sendingBack && plan.canDecide);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const refresh = () =>
    cache.invalidateQueries({ queryKey: performanceQueryKeys.all() });
  const approve = useApiMutation(() =>
    performance.approvePlan(plan.cycleId, plan.id, plan.version)
  );
  const sendBack = useApiMutation((feedback: string) =>
    performance.returnPlan(plan.cycleId, plan.id, {
      feedback,
      changeRequests: [],
      expectedVersion: plan.version,
    })
  );
  const failed = (caught: unknown, fallback: string) => {
    setError(
      caught instanceof Error && caught.message ? caught.message : fallback
    );
    void refresh();
  };

  const sends = plan.history.filter((h) => h.kind === "Submitted").length;
  const when =
    plan.state === "Approved" && plan.approvedAt
      ? t("approvedOn", { day: day(plan.approvedAt, locale) })
      : plan.state === "Submitted" && plan.submittedAt
        ? t(sends > 1 ? "sentAgain" : "sent", {
            day: day(plan.submittedAt, locale),
            count: sends,
          })
        : t("notSent");

  let side: ReactNode = null;
  if (decided)
    side = (
      <span className="flex items-center gap-2 type-subsection-title text-success animate-in fade-in-0 duration-300">
        <Check aria-hidden className="size-[18px]" />
        {decided === "approved"
          ? t("approved", { name: first })
          : t("sentBack", { name: first })}
      </span>
    );
  else if (plan.canDecide)
    side = (
      <>
        {writing ? null : (
          <Button variant="outline" onClick={() => setWriting(true)}>
            <Undo2 data-icon="inline-start" aria-hidden />
            {t("sendBack")}
          </Button>
        )}
        <AsyncButton
          pending={approve.isLoading}
          disabled={sendBack.isLoading}
          title={t("approveSays", { name: first })}
          onClick={async () => {
            setError(null);
            try {
              await approve.mutateAsync();
              onDecided("approved");
              setWriting(false);
              void refresh();
            } catch (caught) {
              failed(caught, t("couldNotApprove"));
            }
          }}
        >
          <Check data-icon="inline-start" aria-hidden />
          {t("approve")}
        </AsyncButton>
      </>
    );
  else if (actions) side = actions(plan);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-4 pe-10">
        <PersonInitials
          name={plan.employee.name}
          id={plan.employee.id}
          size="xl"
        />
        <div className="grid min-w-0 gap-0.5">
          <h1 className="type-display text-foreground">
            {t("title", { name: first, year: plan.cycleName })}
          </h1>
          <span className="type-control text-foreground/75">{when}</span>
        </div>
        {side ? (
          <div className="ms-auto flex flex-wrap items-center gap-2">
            {side}
          </div>
        ) : null}
      </div>
      {writing && !decided ? (
        <div className="grid gap-3 rounded-inset bg-inlay p-4 animate-in fade-in-0 slide-in-from-top-1 duration-200">
          <Textarea
            aria-label={t("whatShouldChange", { name: first })}
            placeholder={t("whatShouldChange", { name: first })}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            className="min-h-20 bg-card"
            autoFocus
          />
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setWriting(false)}
              disabled={sendBack.isLoading}
            >
              {t("cancel")}
            </Button>
            <AsyncButton
              pending={sendBack.isLoading}
              disabled={note.trim().length === 0}
              onClick={async () => {
                setError(null);
                try {
                  await sendBack.mutateAsync(note.trim());
                  onDecided("sentBack");
                  void refresh();
                } catch (caught) {
                  failed(caught, t("couldNotSendBack"));
                }
              }}
            >
              <Undo2 data-icon="inline-start" aria-hidden />
              {t("sendBackTo", { name: first })}
            </AsyncButton>
          </div>
        </div>
      ) : null}
      {error ? (
        <span role="alert" className="type-control text-destructive">
          {error}
        </span>
      ) : null}
    </div>
  );
}

/** Under a goal: what changed since the send-back, and, opened, how it's measured and when it runs. */
function GoalBelow({
  goal,
  first,
  open,
  running,
  change,
}: {
  goal: PlanObjectiveDto;
  first: string;
  open: boolean;
  running: boolean;
  change: PlanGoalChangeDto | null;
}) {
  const t = useTranslations("performanceUi.PlanPanel");
  const locale = useLocale();
  if (!open && !change && !(running && goal.status)) return null;
  return (
    <div className="grid gap-3 pb-3.5 ps-6">
      {change || (running && goal.status) ? (
        <span className="flex flex-wrap items-center gap-2">
          {change ? (
            <span className="inline-flex items-center gap-1.5 rounded-detail bg-primary/15 px-[9px] py-[3px] type-meta-strong text-primary-ink">
              <Pencil aria-hidden className="size-[13px]" />
              {changeWords(change, t as never)}
            </span>
          ) : null}
          {running ? <ObjectiveStatusBadge status={goal.status} /> : null}
        </span>
      ) : null}
      {open ? (
        <div className="grid gap-4 rounded-inset bg-inlay p-4 animate-in fade-in-0 slide-in-from-top-1 duration-200">
          {goal.description ? (
            <p className="type-body text-foreground">{goal.description}</p>
          ) : null}
          <Measure goal={goal} first={first} />
          <span className="flex items-center gap-2 type-control text-foreground/75">
            <CalendarDays aria-hidden className="size-4 shrink-0" />
            {fullDay(goal.startDate, locale)}
            <ArrowRight
              aria-hidden
              className="size-3.5 shrink-0 rtl:rotate-180"
            />
            {fullDay(goal.endDate, locale)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** How a goal is measured: from where to where, its steps with their dates and weights, or a share its owner moves. */
function Measure({ goal, first }: { goal: PlanObjectiveDto; first: string }) {
  const t = useTranslations("performanceUi.PlanPanel");
  const locale = useLocale();
  const m = goal.measurement;
  if (m?.method === "NumericTarget" && m.target != null)
    return (
      <div className="flex flex-wrap items-center gap-3">
        {m.baseline != null ? (
          <>
            <Tile label={t("from")} value={valueIn(m.unit, m.baseline)} />
            <ArrowRight
              aria-hidden
              className="size-4 shrink-0 text-foreground/60 rtl:rotate-180"
            />
          </>
        ) : null}
        <Tile label={t("target")} value={valueIn(m.unit, m.target)} strong />
      </div>
    );
  if (m?.method === "WeightedMilestones" && m.milestones.length)
    return (
      <ol className="grid gap-1">
        {m.milestones.map((step, index) => (
          <li
            key={step.id}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 rounded-detail bg-card px-3 py-2.5"
          >
            <span className="grid size-6 place-items-center rounded-full bg-foreground/10 type-meta-strong tabular-nums text-foreground">
              {index + 1}
            </span>
            <span className="type-control text-foreground">{step.title}</span>
            <span className="type-meta tabular-nums text-foreground/75">
              {step.dueDate ? day(step.dueDate, locale) : null}
            </span>
            <span className="w-11 text-end type-control-strong tabular-nums text-foreground">
              {Math.round(step.weight)}%
            </span>
          </li>
        ))}
      </ol>
    );
  return (
    <span className="type-control text-foreground">
      {t("manualSays", { name: first })}
    </span>
  );
}

function Tile({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <span className="grid min-w-28 gap-0.5 rounded-detail bg-card px-3.5 py-2.5">
      <span className="type-meta text-foreground/75">{label}</span>
      <span
        className={
          strong
            ? "type-section-title tabular-nums text-foreground"
            : "type-subsection-title tabular-nums text-foreground"
        }
      >
        {value}
      </span>
    </span>
  );
}

/** What changed on a goal since the send-back, in a few words. */
function changeWords(
  change: PlanGoalChangeDto,
  t: (key: string, values?: Record<string, string>) => string
): string {
  if (change.kind === "added") return t("chgAdded");
  if (change.kind === "removed") return t("chgRemoved");
  const field = change.fields[0];
  if (!field) return t("chgChanged");
  if (field.field === "weight")
    return t("chgWeight", {
      before: field.before ?? "–",
      after: field.after ?? "–",
    });
  return field.field === "measure" ? t("chgMeasure") : t("chgTitle");
}

/** The person's development goals, each with when it should be done. */
function Development({
  cycleId,
  employeeId,
}: {
  cycleId: string;
  employeeId: string;
}) {
  const t = useTranslations("performanceUi.PlanPanel");
  const locale = useLocale();
  const performance = usePerformance();
  const goals =
    useApiQuery(
      performanceQueryKeys.development(cycleId, employeeId),
      (signal) => performance.getDevelopmentPlan(cycleId, employeeId, signal)
    ).data?.goals ?? [];
  if (goals.length === 0) return null;
  return (
    <section className="grid gap-1">
      <h2 className="pb-1 type-label text-foreground">{t("development")}</h2>
      {goals.map((goal) => (
        <div
          key={goal.id}
          className="flex items-center gap-3 border-b border-border py-3 last:border-b-0"
        >
          <Lightbulb
            aria-hidden
            className="size-[18px] shrink-0 text-primary-ink"
          />
          <span className="min-w-0 flex-1 type-narrative text-foreground">
            {goal.title}
          </span>
          {goal.targetDate ? (
            <span className="shrink-0 type-control text-foreground/75">
              {t("by", { day: day(goal.targetDate, locale) })}
            </span>
          ) : null}
        </div>
      ))}
    </section>
  );
}

/** The last send-back: the note, what came of each thing asked, and whether the plan changed since. */
function LastNote({ plan, first }: { plan: EmployeePlanDto; first: string }) {
  const t = useTranslations("performanceUi.PlanPanel");
  const locale = useLocale();
  const sentBack =
    [...plan.history].reverse().find((h) => h.kind === "Returned") ?? null;
  if (!sentBack || (!sentBack.feedback && sentBack.changeRequests.length === 0))
    return null;
  const changed =
    plan.state === "Submitted" ? (plan.changesSinceReturn?.length ?? 0) : 0;
  return (
    <section className="grid gap-2 rounded-inset bg-inlay px-4 py-3.5">
      <span className="flex items-center gap-2 type-control text-foreground/75">
        <PersonInitials
          name={sentBack.actorName}
          id={sentBack.actorEmployeeId}
          size="xs"
        />
        {t("note", {
          name: firstOf(sentBack.actorName),
          day: day(sentBack.decidedAt, locale),
        })}
      </span>
      {sentBack.feedback ? (
        <Said className="type-narrative italic">{sentBack.feedback}</Said>
      ) : null}
      {sentBack.changeRequests.map((request) => (
        <span key={request.id} className="grid gap-0.5 type-control">
          <span className="text-foreground/75">
            {request.objectiveTitle}: {request.text}
          </span>
          {request.reply ? (
            <span className="flex items-center gap-2">
              <PersonInitials
                name={plan.employee.name}
                id={plan.employee.id}
                size="xs"
              />
              {t("answered", { name: first, reply: request.reply })}
            </span>
          ) : null}
        </span>
      ))}
      {plan.state === "Submitted" ? (
        <span className="flex items-center gap-2 type-control text-foreground">
          <PersonInitials
            name={plan.employee.name}
            id={plan.employee.id}
            size="xs"
          />
          {changed > 0
            ? t("changedSince", { name: first, count: changed })
            : t("nothingChanged", { name: first })}
        </span>
      ) : null}
    </section>
  );
}

/** The panel's shape while the plan loads: the head, the bar, the team's goal with a goal under it, two more. */
function PanelLoading() {
  return (
    <div className="grid gap-7" aria-busy>
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 rounded-full" />
        <div className="grid flex-1 gap-2">
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-9 w-28 rounded-control" />
        <Skeleton className="h-9 w-28 rounded-control" />
      </div>
      <div className="grid gap-2">
        <Skeleton className="h-3.5 w-full rounded-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Skeleton className="h-44 w-full rounded-inset" />
      <div className="grid gap-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-16 w-full rounded-inset" />
        <Skeleton className="h-16 w-full rounded-inset" />
      </div>
    </div>
  );
}
