"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FusionWorkItem, PersonSummaryObjectiveDto } from "@repo/api";
import { Button, Skeleton, cn } from "@repo/ds";
import { ArrowRight, Bell, ChevronRight, Check, ChevronDown, MessageSquare, MessagesSquare, OneOnOnes, Pencil, Undo2 } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { formatPercent } from "@repo/ds/lib/numbers";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { StateWord, dueLabel, daysUntil, useDueWords } from "@repo/ds/shell";
import { usePhoto } from "@repo/api/query";
import { GoalLine, PlanPanel, paceOn } from "@repo/performance-ui";
import { useQueryClient } from "@tanstack/react-query";
import { fusionAttentionQueryKeys } from "@repo/api";
import { Lines, Mark, useAnswer } from "./home-row";
import { useMyYear } from "./your-year";
import { AnswerFeedbackButton, feedbackRequestId } from "./home-feedback";

const LINES_SHOWN = 5;

/** The work a manager's Home says in one line each (D-173, D-177), in the order they're read. */
const RANK: Record<string, number> = {
  "manager-assessment": 0,
  "review-self-late": 1,
  "plan-decision": 2,
  "goals-off-track": 3,
  "feedback-request": 4,
  "one-on-one-action": 5,
  "one-on-one-book": 6,
};

export const isManagerLine = (item: FusionWorkItem) => item.kind in RANK;
const isReview = (item: FusionWorkItem) => item.kind === "manager-assessment" || item.kind === "review-self-late";

/** Reviews to write first, ready ones before drafts (as served), then plans, oldest first, goals off track, feedback asked, actions owed and 1:1s to book. */
const inReadingOrder = (items: FusionWorkItem[]) =>
  items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => RANK[a.item.kind]! - RANK[b.item.kind]! || (a.item.kind === "plan-decision" ? (a.item.waitingSince ?? "").localeCompare(b.item.waitingSince ?? "") : 0) || a.index - b.index)
    .map(({ item }) => item);

/**
 * What a manager owes, one line each (D-177): who and what, one button that says what happens. Five lines, then the
 * rest behind one more line, so a long team stays calm. Every line starts closed.
 */
export function ManagerLines({ items }: { items: FusionWorkItem[] }) {
  const t = useTranslations("home.row");
  const [all, setAll] = useState(false);
  const ordered = inReadingOrder(items);
  const shown = all ? ordered : ordered.slice(0, LINES_SHOWN);
  return (
    <div className="grid divide-y divide-border border-b border-border">
      {shown.map((item, index) => <NeedLine key={item.id} item={item} first={index === 0} />)}
      {ordered.length > shown.length ? (
        <button type="button" onClick={() => setAll(true)}
          className="px-6 py-3 text-start type-control-strong text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {ordered.slice(shown.length).every(isReview) ? t("moreReviews", { count: ordered.length - shown.length }) : t("more", { count: ordered.length - shown.length })}
          <ChevronRight aria-hidden className="ms-1 inline size-3.5 rtl:rotate-180" />
        </button>
      ) : null}
    </div>
  );
}

function NeedLine({ item, first }: { item: FusionWorkItem; first: boolean }) {
  switch (item.kind) {
    case "manager-assessment":
    case "review-self-late":
      return <ReviewLine item={item} primary={first && item.kind === "manager-assessment"} />;
    case "plan-decision":
      return <PlanLine item={item} />;
    case "goals-off-track":
      return <GoalLineRow item={item} />;
    case "feedback-request":
      return <FeedbackLine item={item} />;
    case "one-on-one-action":
      return <ActionLine item={item} />;
    default:
      return <BookLine item={item} />;
  }
}

/**
 * A review to write (D-185): who, and the one button (Write, or Continue on a draft); a late self-review says so and is
 * nudged in place. The first review to write is the primary action.
 */
function ReviewLine({ item, primary }: { item: FusionWorkItem; primary: boolean }) {
  const t = useTranslations("home.row");
  const answer = useAnswer(item);
  // Only a late self-review says something: why it's Nudge and not Write.
  const late = item.lines?.find((line) => line.tone === "warn");
  const nudge = item.actions?.find((action) => action.primary);
  let button: ReactNode;
  if (nudge) {
    button = answer.given ? <span className="type-meta text-muted-foreground">{t("nudged")}</span> : (
      <Button writes size="sm" variant="secondary" className="bg-inlay"
        onClick={() => answer.give({ path: nudge.path, body: {}, done: nudge.done ?? { title: t("nudged") } })}>
        <Bell data-icon="inline-start" aria-hidden />{t("nudge")}
      </Button>
    );
  } else {
    button = (
      <Button asChild size="sm" variant={primary ? "default" : "secondary"} className={cn(!primary && "bg-inlay")}>
        <a href={item.href}><Pencil data-icon="inline-start" aria-hidden />{item.actionLabel === "Continue" ? t("continueReview") : t("writeReview")}</a>
      </Button>
    );
  }
  return (
    <div className="grid gap-2 px-6 py-3.5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1.5">
        <Mark item={item} />
        <span className="min-w-0 flex-1 truncate type-label font-semibold text-foreground">{item.title}</span>
        {late ? <span className="shrink-0 type-meta text-warning">{late.text}</span> : null}
        {button}
      </div>
      {answer.error !== null ? <span role="alert" className="type-meta text-destructive">{answer.error || t("failed")}</span> : null}
    </div>
  );
}

/** The line's frame: the person or mark, what it is, when, then the one button; the opened part under it. */
function Line({ item, button, open }: { item: FusionWorkItem; button: ReactNode; open?: ReactNode }) {
  const dueWords = useDueWords();
  const now = new Date();
  const late = item.dueOn ? daysUntil(item.dueOn, now) < 0 : false;
  const when = item.dueOn ? dueLabel(item.dueOn, now, dueWords) : item.kind === "plan-decision" || item.kind === "goals-off-track" ? item.context : null;
  return (
    <div className="grid gap-3 px-6 py-3.5">
      <div className="flex min-w-0 items-center gap-3.5">
        <Mark item={item} />
        <span className="min-w-0 flex-1 truncate type-label font-semibold text-foreground">{item.title}</span>
        {when ? <span className={cn("hidden shrink-0 type-meta sm:inline", late ? "text-warning" : "text-muted-foreground")}>{when}</span> : null}
        {button}
      </div>
      {open}
    </div>
  );
}

function OpenButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const t = useTranslations("home.row");
  return (
    <Button size="sm" variant={open ? "ghost" : "secondary"} className={cn(!open && "bg-inlay")} aria-expanded={open} onClick={onClick}>
      {open ? t("close") : t("open")}
      <ChevronDown data-icon="inline-end" aria-hidden className={cn("transition-transform", open && "rotate-180")} />
    </Button>
  );
}

/**
 * A plan waiting on the manager: Open shows the goals' weights and the decision. The goals, and Send back, open the
 * whole plan in its panel over Home (B-754): each goal with its measure, steps and dates, the note written there.
 */
function PlanLine({ item }: { item: FusionWorkItem }) {
  const t = useTranslations("home.row");
  const answer = useAnswer(item);
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"read" | "sendBack" | null>(null);
  // Decided in the panel: the row goes once the panel closes, so the answer stays in view until then.
  const [decided, setDecided] = useState(false);
  const first = item.subject?.displayName.split(" ")[0] ?? "";
  // The row's address is the plan's own: /performance/cycles/{cycle}/plans/{plan}.
  const [, cycleId, planId] = item.href.match(/cycles\/([^/]+)\/plans\/([^/?#]+)/) ?? [];
  if (answer.given) return null;
  return (
    <>
      <Line item={item} button={<OpenButton open={open} onClick={() => setOpen((was) => !was)} />}
        open={open ? (
          <div className="grid gap-3.5 rounded-inset bg-inlay px-5 py-4 animate-in fade-in-0 duration-200">
            {item.lines?.length ? (
              <button type="button" onClick={() => setPanel("read")} title={t("seePlan", { name: first })}
                className="-m-2 rounded-inset p-2 text-start outline-none transition-colors hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring">
                <Lines lines={item.lines} />
              </button>
            ) : null}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setPanel("sendBack")}>
                <Undo2 data-icon="inline-start" aria-hidden />
                {t("sendBack")}
              </Button>
              {item.decision ? (
                <Button writes size="sm"
                  onClick={() => answer.give({ path: item.decision!.approvePath, body: {}, done: item.decision!.approved ?? { title: t("approved"), detail: item.title } })}>
                  <Check data-icon="inline-start" aria-hidden />
                  {t("approve")}
                </Button>
              ) : null}
            </div>
            {answer.error !== null ? <span role="alert" className="type-meta text-destructive">{answer.error || t("failed")}</span> : null}
          </div>
        ) : null} />
      {panel && cycleId && planId ? (
        <PlanPanel
          cycleId={cycleId}
          planId={planId}
          sendingBack={panel === "sendBack"}
          onClose={() => {
            setPanel(null);
            if (decided) void cache.invalidateQueries({ queryKey: fusionAttentionQueryKeys.all() });
          }}
          onDecided={() => setDecided(true)}
        />
      ) : null}
    </>
  );
}

/** Someone's goal off track: opened, the goal's line against the pace, their last note, and what to do about it. */
function GoalLineRow({ item }: { item: FusionWorkItem }) {
  const t = useTranslations("home.row");
  const answer = useAnswer(item);
  const [open, setOpen] = useState(false);
  if (answer.given) return null;
  return (
    <Line item={item} button={<OpenButton open={open} onClick={() => setOpen((was) => !was)} />}
      open={open ? <GoalOpen item={item} give={answer.give} error={answer.error} failed={t("failed")} /> : null} />
  );
}

function GoalOpen({ item, give, error, failed }: { item: FusionWorkItem; give: ReturnType<typeof useAnswer>["give"]; error: string | null; failed: string }) {
  const t = useTranslations("home.row");
  const year = useMyYear(item.subject?.employeeId, true);
  const goals = (year.data?.currentCycle?.objectives ?? []).filter((goal) => goal.status === "OffTrack" || goal.status === "AtRisk");
  const link = goals[0]?.href ?? item.href;
  const ask = item.actions?.find((action) => action.primary);
  const talk = item.actions?.find((action) => !action.primary);
  const answer = (action: NonNullable<FusionWorkItem["actions"]>[number]) =>
    give({ path: action.path, body: {}, done: action.done ?? { title: t("done", { action: action.label }) } });
  const photo = usePhoto(item.subject?.photoUrl ?? null);
  return (
    <div className="grid gap-4 rounded-inset bg-inlay px-5 py-4 animate-in fade-in-0 duration-200">
      {year.isPending ? (
        <Skeleton className="h-16 rounded-inset" />
      ) : year.isError ? (
        <span role="alert" className="type-meta text-destructive">{t("goalFailed")}</span>
      ) : goals.length ? (
        goals.map((goal) => <GoalAgainstPace key={goal.objectiveId} goal={goal} />)
      ) : item.lines?.length ? (
        <Lines lines={item.lines} />
      ) : null}
      {item.quote ? (
        <div className="flex items-start gap-3">
          {item.subject ? <PersonAvatar name={item.subject.displayName} photo={photo} size="sm" /> : null}
          <q dir="auto" className="min-w-0 font-editorial text-[15.5px] leading-snug text-foreground">{item.quote}</q>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {ask ? (
          <Button writes size="sm" variant="ghost" onClick={() => answer(ask)}>
            <MessageSquare data-icon="inline-start" aria-hidden />
            {ask.label}
          </Button>
        ) : null}
        {talk ? (
          <Button writes size="sm" variant="secondary" onClick={() => answer(talk)}>
            <MessagesSquare data-icon="inline-start" aria-hidden />
            {t("putOnNext")}
          </Button>
        ) : null}
        <Button asChild size="sm">
          <a href={link}>
            {t("openGoal")}
            <ArrowRight data-icon="inline-end" aria-hidden className="rtl:rotate-180" />
          </a>
        </Button>
      </div>
      {error !== null ? <span role="alert" className="type-meta text-destructive">{error || failed}</span> : null}
    </div>
  );
}

/** One goal: its title and state, its progress and its line over the year against the pace, when it was last updated. */
function GoalAgainstPace({ goal }: { goal: PersonSummaryObjectiveDto }) {
  const t = useTranslations("home.row");
  const tState = useTranslations("home.year");
  const locale = useLocale();
  const today = new Date().toISOString().slice(0, 10);
  const pace = paceOn(goal.startDate, goal.endDate, today);
  const day = dateFormatter({ weekday: "short", day: "numeric", month: "short" }, locale);
  return (
    <div className="grid gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="min-w-0 flex-1 font-editorial text-[17px] leading-snug text-foreground">{goal.title}</span>
        {goal.status ? <StateWord tone={goal.status === "OffTrack" ? "bad" : "warn"}>{tState(`state.${goal.status}`)}</StateWord> : null}
      </div>
      <div className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-4">
        <span className="font-editorial text-[28px] leading-none tabular-nums text-foreground">
          {goal.progress === null ? "–" : formatPercent(Math.round(goal.progress) / 100, undefined, locale)}
        </span>
        <div className="grid gap-1.5">
          <GoalLine start={goal.startDate} end={goal.endDate} today={today} status={goal.status} height={40}
            updates={goal.line.map((point) => ({ recordedAt: point.at, resultingProgress: point.progress, status: null }))}
            ghost={goal.line.length === 0} dots={false} />
          <div className="flex flex-wrap items-center gap-x-4 type-meta text-muted-foreground">
            <span className="me-auto">{goal.lastProgressAt ? t("updated", { day: day.format(new Date(goal.lastProgressAt)) }) : t("noUpdate")}</span>
            <span>{t("pace", { percent: formatPercent(Math.round(pace) / 100, undefined, locale) })}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Feedback someone asked for: one button to answer where it lives. */
function FeedbackLine({ item }: { item: FusionWorkItem }) {
  const t = useTranslations("home.row");
  const requestId = feedbackRequestId(item.href);
  return (
    <Line item={item} button={requestId ? <AnswerFeedbackButton requestId={requestId} quiet /> : (
      <Button asChild size="sm" variant="secondary" className="bg-inlay">
        <a href={item.href}><MessageSquare data-icon="inline-start" aria-hidden />{t("answer")}</a>
      </Button>
    )} />
  );
}

/** An action from a 1:1 that the manager owes, ticked done in place (D-177). */
function ActionLine({ item }: { item: FusionWorkItem }) {
  const t = useTranslations("home.row");
  const answer = useAnswer(item);
  if (answer.given) return null;
  const done = item.actions?.find((a) => a.primary);
  if (!done) return <Line item={item} button={null} />;
  return (
    <Line item={item} button={
      <Button writes size="sm"
        onClick={() => answer.give({ path: done.path, body: {}, done: { title: t("done", { action: item.title }) } })}>
        <Check data-icon="inline-start" aria-hidden />
        {t("markDone")}
      </Button>
    } open={answer.error !== null ? <span role="alert" className="type-meta text-destructive">{answer.error || t("failed")}</span> : null} />
  );
}

/** A report without a 1:1: the times you're both free when there are some, else the way to book. */
function BookLine({ item }: { item: FusionWorkItem }) {
  const t = useTranslations("home.row");
  const locale = useLocale();
  const answer = useAnswer(item);
  const [open, setOpen] = useState(false);
  const slots = item.booking?.slots ?? [];
  if (answer.given) return null;
  const time = dateFormatter({ weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }, locale);
  return (
    <Line item={item} button={slots.length ? (
      <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen((was) => !was)}>
        <OneOnOnes data-icon="inline-start" aria-hidden />
        {t("book")}
      </Button>
    ) : (
      <Button asChild size="sm" variant="outline">
        <a href={item.href}><OneOnOnes data-icon="inline-start" aria-hidden />{t("book")}</a>
      </Button>
    )}
    open={open ? (
      <div className="flex flex-wrap items-center gap-1.5 rounded-inset bg-inlay px-5 py-4 animate-in fade-in-0 duration-200">
        {slots.map((slot) => (
          <Button key={slot} writes size="sm" variant="secondary" className="bg-card"
            onClick={() => {
              const done = item.booking!.done;
              answer.give({
                path: item.booking!.path,
                body: { at: slot },
                done: { title: done?.title ?? t("booked"), detail: [time.format(new Date(slot)), done?.detail].filter(Boolean).join(" · ") },
              });
            }}>
            {time.format(new Date(slot))}
          </Button>
        ))}
        {answer.error !== null ? <span role="alert" className="type-meta text-destructive">{answer.error || t("failed")}</span> : null}
      </div>
    ) : null} />
  );
}
