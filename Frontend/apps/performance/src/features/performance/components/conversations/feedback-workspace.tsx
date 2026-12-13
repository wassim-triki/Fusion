"use client";

import { FeedSkeleton } from "@/shell/workspace-skeletons";

import { useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { FeedbackDto, FeedbackRequestRowDto, FeedbackSummaryDto, FeedbackView } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { PageContainer, Section, StatusBadge, Said } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { ChevronRight } from "@repo/ds/icons";
import { useFeedbackList, useFeedbackRequests, useFeedbackSummary, useOneOnOnes } from "../../api/use-conversations";
import { usePersonSummary } from "../../api/use-performance";

import { formatDay } from "../one-on-ones/one-on-one-lib";
import { ContentUnavailable } from "../content-unavailable";
import type { PickedColleague } from "./colleague-picker";
import { FeedbackComposer, RequestComposer, type FixedObjective } from "./composers";
import { SubjectChip, firstName } from "./conversation-parts";
import { AddToNextOneOnOne, FeedbackDrawer, PraiseDrawer, RequestDrawer } from "./drawers";
import { PraiseComposer } from "./praise-composer";
import { AnswerForm } from "./request-record";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";
import { PERFORMANCE_SPOTS } from "../screen-tours";
import { useLanding } from "@/lib/use-landing";

type Composing = { kind: "feedback"; to?: string } | { kind: "request"; objective?: FixedObjective; to?: string } | { kind: "praise"; to?: string } | null;

/**
 * Feedback as one page (D-179): what's asked of you first, then what you got grouped by the question it answered, then
 * what you asked; a manager also reads what's been said about their team. Text kinds stay apart: names in label, a
 * person's own words in quotes (`Said`), sublines in meta. Feedback and requests open in drawers; the open-in-address
 * entries (`?feedback=`, `?praise=`, `?give=`, `?compose=ask&to=`) keep landing from notifications and other modules.
 */
export function FeedbackWorkspace() {
  const tr = useTranslations("conversations.FeedbackWorkspace");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const feedbackId = params.get("feedback");
  const praiseId = params.get("praise");
  // `?give=<employeeId>` opens feedback for that person: the person page's "Give feedback" lands here (B-180).
  const giveTo = params.get("give");
  // `?compose=ask&to=<employeeId>` starts a request for that person: the top bar search lands here (B-211).
  const composeTo = params.get("to") ?? undefined;
  const [composing, setComposing] = useState<Composing>(
    giveTo
      ? { kind: "feedback", to: giveTo }
      : params.get("compose") === "ask"
        ? { kind: "request", to: composeTo }
        : params.get("compose") === "praise"
          ? { kind: "praise", to: composeTo }
          : null,
  );
  const summary = useFeedbackSummary();
  const requests = useFeedbackRequests();
  const received = useFeedbackList({ view: "received", before: null, limit: 50 });
  const oneOnOnes = useOneOnOnes();
  const managesPeople = (oneOnOnes.data?.reports.length ?? 0) + (oneOnOnes.data?.startWithReports.length ?? 0) > 0;
  const team = useFeedbackList({ view: "team", before: null, limit: 50 }, managesPeople);

  const update = (next: Record<string, string | null>) => {
    const query = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value === null) query.delete(key);
      else query.set(key, value);
    }
    query.delete("compose");
    const text = query.toString();
    router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false });
  };
  const open = (id: string) => update({ feedback: id });
  // A notification lands on its quote; one that isn't on the page opens in the drawer.
  useLanding("feedback", Boolean(received.data) && (!managesPeople || Boolean(team.data)), open);
  const ask = (objective?: FixedObjective) => setComposing({ kind: "request", objective });

  const waiting = requests.data?.toAnswer.filter((r) => r.state === "Open" && r.myStatus === "Waiting") ?? [];
  const loaded = Boolean(requests.data && received.data);
  const nothing = loaded && waiting.length === 0 && received.data!.items.length === 0 && requests.data!.mine.length === 0;

  return (
    <PageContainer width="wide">
      <div className="mx-auto grid max-w-[1120px] gap-[18px]">
        <header className="flex flex-wrap items-end gap-3 pt-2">
          <h1 className="type-display text-foreground">{tr("feedback")}</h1>
          <div className="ms-auto flex items-center gap-2">
            <Button variant="outline" data-tour={PERFORMANCE_SPOTS.feedbackGive} onClick={() => setComposing({ kind: "feedback" })}>{tr("giveFeedback")}</Button>
            <Button onClick={() => ask()}>{tr("askForFeedback")}</Button>
          </div>
        </header>
        {requests.error ? (
          <ContentUnavailable error={requests.error} onRetry={requests.refetch} />
        ) : received.error ? (
          <ContentUnavailable error={received.error} onRetry={received.refetch} />
        ) : !loaded ? (
          <FeedSkeleton />
        ) : (
          <>
            {nothing ? <NothingYet summary={summary.data} onAsk={ask} /> : null}
            {waiting.length > 0 ? (
              <Section id="to-answer" title={tr("toAnswer")} meta={waiting.length} tour={PERFORMANCE_SPOTS.feedbackAsked}>
                <ul className="grid gap-3">{waiting.map((row) => <ToAnswer key={row.id} row={row} />)}</ul>
              </Section>
            ) : null}
            {received.data!.items.length > 0 ? (
              <Section id="you-got" title={tr("whatYouGot")}>
                <PagedFeedback view="received" render={(items) => <Got items={items} mine={requests.data!.mine} onOpen={open} />} />
              </Section>
            ) : null}
            {managesPeople ? (
              <Section id="about-your-team" title={tr("aboutYourTeam")}>
                {team.error ? (
                  <ContentUnavailable error={team.error} onRetry={team.refetch} />
                ) : !team.data ? (
                  <FeedSkeleton />
                ) : team.data.items.length === 0 ? (
                  <p className="type-body-secondary text-muted-foreground">{tr("noFeedbackAboutYourTeam")}</p>
                ) : (
                  <PagedFeedback view="team" render={(items) => <ul className="grid gap-4">{items.map((f) => <TeamItem key={f.id} feedback={f} onOpen={open} />)}</ul>} />
                )}
              </Section>
            ) : null}
            <YouAsked rows={requests.data!.mine} />
          </>
        )}
      </div>
      <FeedbackDrawer feedbackId={feedbackId} onClose={() => update({ feedback: null })} />
      <PraiseDrawer praiseId={praiseId} onClose={() => update({ praise: null })} />
      {composing?.kind === "feedback" ? (
        composing.to ? (
          <FeedbackTo employeeId={composing.to} onClose={() => setComposing(null)} />
        ) : (
          <FeedbackComposer onClose={() => setComposing(null)} />
        )
      ) : null}
      {composing?.kind === "request" ? (
        <ComposeFor employeeId={composing.to}>
          {(people) => (
            <RequestComposer objective={composing.objective} people={people} onClose={() => setComposing(null)} onSent={(id) => router.push(`/feedback/requests/${id}`)} />
          )}
        </ComposeFor>
      ) : null}
      {composing?.kind === "praise" ? (
        <ComposeFor employeeId={composing.to}>
          {(people) => <PraiseComposer to={people?.[0]} onClose={() => setComposing(null)} />}
        </ComposeFor>
      ) : null}
    </PageContainer>
  );
}

/** Someone new: nothing asked, nothing in, nothing sent; the goals that could use a first question. */
function NothingYet({ summary, onAsk }: { summary: FeedbackSummaryDto | undefined; onAsk: (objective?: FixedObjective) => void }) {
  const t = useTranslations("conversations.FeedbackWorkspace");
  const goals = summary?.askAbout ?? [];
  return (
    <section className="grid gap-4 rounded-surface bg-card p-5">
      <h2 className="type-section-title text-foreground">{t("nothingYet")}</h2>
      {goals.length > 0 ? (
        <>
          <p className="type-label text-foreground">{t("askAboutOneOfYourGoals")}</p>
          <ul className="grid gap-2">
            {goals.map((goal) => (
              <li key={goal.objectiveId} className="flex items-center gap-3 rounded-control bg-inlay px-4 py-3">
                <Said as="span" className="min-w-0 flex-1 truncate">{goal.title}</Said>
                <Button writes size="sm" variant="outline" onClick={() => onAsk({ cycleId: goal.cycleId, objectiveId: goal.objectiveId, title: goal.title })}>
                  {t("askAboutIt")}
                </Button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

/** A question asked of you: who asked, the question in their words, when it's due, and the answer to write. */
function ToAnswer({ row }: { row: FeedbackRequestRowDto }) {
  const format = useFormat();
  const t = useTranslations("conversations.AskedOfYou");
  return (
    <li className="grid gap-4 rounded-surface bg-inlay p-5">
      <div className="flex items-start gap-3">
        <PersonInitials name={row.requester.name} id={row.requester.id} />
        <div className="grid min-w-0 flex-1 gap-1.5">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="type-label text-foreground">{row.requester.name}</span>
            <span className="type-meta text-muted-foreground">{t("askedYou", { requestedAt: formatDay(row.requestedAt, format.locale) })}</span>
          </span>
          <Said>{row.question}</Said>
        </div>
        <span className={cn("shrink-0 type-meta-strong tabular-nums", row.overdue ? "text-destructive" : "text-foreground")}>
          {row.overdue ? t("overdue", { dueDate: format.date(row.dueDate) }) : t("by", { dueDate: format.date(row.dueDate) })}
        </span>
      </div>
      {row.subject ? <SubjectChip subject={row.subject} className="justify-self-start" /> : null}
      <AnswerForm requestId={row.id} requester={row.requester.name} compact />
    </li>
  );
}

/** Feedback, newest first, fifty at a time (keyset paging from the server); each page is drawn by `render`. */
function PagedFeedback({ view, render }: { view: FeedbackView; render: (items: FeedbackDto[]) => ReactNode }) {
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  return (
    <div className="grid gap-6">
      {cursors.map((before, index) => (
        <FeedbackPage
          key={before ?? "first"}
          view={view}
          before={before}
          render={render}
          onMore={index === cursors.length - 1 ? (next) => setCursors((current) => [...current, next]) : undefined}
        />
      ))}
    </div>
  );
}

function FeedbackPage({
  view,
  before,
  render,
  onMore,
}: {
  view: FeedbackView;
  before: string | null;
  render: (items: FeedbackDto[]) => ReactNode;
  onMore?: (next: string) => void;
}) {
  const t = useTranslations("conversations.FeedbackPage");
  const page = useFeedbackList({ view, before, limit: 50 });
  if (page.error) return <ContentUnavailable error={page.error} onRetry={page.refetch} />;
  if (!page.data) return <FeedSkeleton />;
  return (
    <>
      {render(page.data.items)}
      {page.data.next && onMore ? <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => onMore(page.data!.next!)}>{t("showOlder")}</Button> : null}
    </>
  );
}

/** What you got: the answers to your questions grouped under each question, then feedback nobody asked for. */
function Got({ items, mine, onOpen }: { items: FeedbackDto[]; mine: FeedbackRequestRowDto[]; onOpen: (id: string) => void }) {
  const answered = new Map<string, FeedbackDto[]>();
  const single: FeedbackDto[] = [];
  for (const item of items) {
    if (item.requestId) answered.set(item.requestId, [...(answered.get(item.requestId) ?? []), item]);
    else single.push(item);
  }
  return (
    <div className="grid gap-6">
      {[...answered].map(([requestId, answers]) => (
        <GotGroup key={requestId} answers={answers} row={mine.find((r) => r.id === requestId)} onOpen={onOpen} />
      ))}
      {single.map((feedback) => (
        <div key={feedback.id} className="grid gap-2 border-t border-border pt-4 first:border-0 first:pt-0">
          {feedback.subject ? <SubjectChip subject={feedback.subject} className="justify-self-start" /> : null}
          <Quote feedback={feedback} onOpen={onOpen} />
        </div>
      ))}
    </div>
  );
}

function GotGroup({ answers, row, onOpen }: { answers: FeedbackDto[]; row: FeedbackRequestRowDto | undefined; onOpen: (id: string) => void }) {
  const t = useTranslations("conversations.GotGroup");
  const waiting = row?.state === "Open" ? (row.invitees ?? []).filter((i) => i.status === "Waiting") : [];
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Said className="min-w-0 flex-1">{answers[0]!.requestQuestion}</Said>
        <span className="type-meta tabular-nums text-muted-foreground">
          {t("ofAnswered", { answered: row?.answered ?? answers.length, invited: row?.invited ?? answers.length })}
        </span>
      </div>
      {answers.map((feedback) => <Quote key={feedback.id} feedback={feedback} onOpen={onOpen} />)}
      {waiting.map((invitee) => (
        <p key={invitee.person.id} className="flex items-center gap-2 type-meta text-muted-foreground">
          <PersonInitials name={invitee.person.name} id={invitee.person.id} size="xs" />
          {t("hasntAnsweredYet", { name: firstName(invitee.person.name) })}
        </p>
      ))}
    </div>
  );
}

/** One piece of feedback you got: who said it, and their words; it opens in the drawer, and can go on the next 1:1. */
function Quote({ feedback, onOpen }: { feedback: FeedbackDto; onOpen: (id: string) => void }) {
  const format = useFormat();
  const t = useTranslations("conversations.FeedbackCard");
  return (
    <div id={`feedback-${feedback.id}`} className="flex scroll-mt-24 items-start gap-3 rounded-control">
      <button
        type="button"
        onClick={() => onOpen(feedback.id)}
        className="flex min-w-0 flex-1 items-start gap-3 rounded-control text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <PersonInitials name={feedback.author.name} id={feedback.author.id} />
        <span className="grid min-w-0 gap-1">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="type-label text-foreground">{feedback.author.name ?? t("aColleague")}</span>
            <span className="type-meta text-muted-foreground">{formatDay(feedback.sentAt, format.locale)}</span>
          </span>
          <Said as="span" className="line-clamp-4">{feedback.message}</Said>
        </span>
      </button>
      <AddToNextOneOnOne feedback={feedback} />
    </div>
  );
}

/** What was said about someone on your team: from whom to whom, about what, and their words. */
function TeamItem({ feedback, onOpen }: { feedback: FeedbackDto; onOpen: (id: string) => void }) {
  const format = useFormat();
  const t = useTranslations("conversations.FeedbackCard");
  return (
    <li id={`feedback-${feedback.id}`} className="grid scroll-mt-24 gap-2 border-t border-border pt-4 first:border-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <PersonInitials name={feedback.author.name} id={feedback.author.id} size="xs" />
        <span className="type-label text-foreground">{feedback.author.name ?? t("aColleague")}</span>
        <span className="type-meta text-muted-foreground">{t("to")}</span>
        <PersonInitials name={feedback.receiver.name} id={feedback.receiver.id} size="xs" />
        <span className="type-label text-foreground">{feedback.receiver.name}</span>
        <span className="type-meta text-muted-foreground">{formatDay(feedback.sentAt, format.locale)}</span>
        {feedback.visibility === "ManagerOnly" ? <StatusBadge tone="neutral" className="ms-auto">{t("managerOnly")}</StatusBadge> : null}
      </div>
      {feedback.subject ? <SubjectChip subject={feedback.subject} className="justify-self-start" /> : null}
      <button
        type="button"
        onClick={() => onOpen(feedback.id)}
        className="rounded-control text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Said as="span" className="line-clamp-4">{feedback.message}</Said>
      </button>
      <div className="flex justify-end"><AddToNextOneOnOne feedback={feedback} /></div>
    </li>
  );
}

/** What you asked: the open requests with who answered, then the closed ones; each opens beside the page. */
function YouAsked({ rows }: { rows: FeedbackRequestRowDto[] }) {
  const t = useTranslations("conversations.RequestsTab");
  const [openId, setOpenId] = useState<string | null>(null);
  if (rows.length === 0) return null;
  const sorted = [...rows.filter((r) => r.state === "Open"), ...rows.filter((r) => r.state !== "Open")];
  return (
    <Section id="you-asked" title={t("whatYouAsked")} flush>
      <ul className="divide-y divide-border">
        {sorted.map((row) => <YourRequest key={row.id} row={row} active={openId === row.id} onOpen={() => setOpenId(row.id)} />)}
      </ul>
      <RequestDrawer requestId={openId} onClose={() => setOpenId(null)} />
    </Section>
  );
}

/** A list row inside a section: edge to edge, a quiet hover, focus kept inside the frame. */
const LIST_ROW = "group px-5 py-3.5 transition-colors hover:bg-inlay/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
/** The row whose detail is open beside the list. */
const LIST_ROW_ACTIVE = "bg-inlay/50 ring-1 ring-inset ring-primary-ring";

/** One of your requests as a row: what you asked, who answered and who hasn't, and when it's due or closed. */
function YourRequest({ row, active, onOpen }: { row: FeedbackRequestRowDto; active: boolean; onOpen: () => void }) {
  const format = useFormat();
  const t = useTranslations("conversations.YourRequest");
  const invitees = row.invitees ?? [];
  const open = row.state === "Open";
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        // eslint-disable-next-line no-restricted-syntax -- the row opens this request in the side panel; pressed marks the one open
        aria-pressed={active}
        className={cn(LIST_ROW, "grid w-full gap-3 text-start md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-8", active && LIST_ROW_ACTIVE)}
      >
        <span className="grid min-w-0 gap-1.5">
          <Said as="span">{row.question}</Said>
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn("type-meta tabular-nums", open && row.overdue ? "text-destructive" : "text-muted-foreground")}>
              {!open ? t("closed") : row.overdue ? t("overdue") : t("due")} {format.date(row.dueDate)}
            </span>
            {row.subject ? <SubjectChip subject={row.subject} /> : null}
          </span>
        </span>
        <span className="flex items-center gap-3">
          {invitees.length > 0 ? <AvatarStack names={invitees.map((i) => i.person.name)} size="sm" max={4} /> : null}
          <span className="type-meta-strong tabular-nums text-foreground">{t("ofAnswered", { answered: row.answered, invited: row.invited })}</span>
          <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground rtl:-scale-x-100" aria-hidden />
        </span>
      </button>
    </li>
  );
}

/** One piece of feedback as its person and their words; the subject and provenance stay quiet beside them. */
export function FeedbackCard({
  feedback,
  view,
  onOpen,
  hideSubject = false,
}: {
  feedback: FeedbackDto;
  view: FeedbackView;
  onOpen: (id: string) => void;
  /** Where the list is already about one subject (an objective's record). */
  hideSubject?: boolean;
}) {
  const format = useFormat();
  const t = useTranslations("conversations.FeedbackCard");
  const person = view === "given" ? feedback.receiver : feedback.author;
  const subject = hideSubject ? null : feedback.subject;
  return (
    <li>
      <button
        type="button"
        id={`feedback-${feedback.id}`}
        onClick={() => onOpen(feedback.id)}
        className="flex w-full scroll-mt-24 flex-col gap-3.5 rounded-surface bg-card p-5 text-start transition-colors hover:bg-inlay/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex w-full items-center gap-3">
          <PersonInitials name={person.name} id={person.id} />
          <span className="min-w-0 flex-1">
            <span className="block truncate type-label text-foreground">
              {view === "team" ? (
                <>
                  {feedback.author.name} <span className="text-muted-foreground">{t("to")}</span> {feedback.receiver.name}
                </>
              ) : view === "given" ? (
                <>
                  <span className="text-muted-foreground">{t("to2")}</span> {feedback.receiver.name}
                </>
              ) : (
                feedback.author.name ?? t("aColleague")
              )}
            </span>
            <span className="block type-meta text-muted-foreground">{formatDay(feedback.sentAt, format.locale)}</span>
          </span>
          {feedback.visibility === "ManagerOnly" ? <StatusBadge tone="neutral">{t("managerOnly")}</StatusBadge> : null}
          {subject ? <SubjectChip subject={subject} className="hidden max-w-60 sm:inline-flex" /> : null}
        </span>
        <Said as="span" className="line-clamp-4">{feedback.message}</Said>
        {subject ? <SubjectChip subject={subject} className="sm:hidden" /> : null}
        {feedback.requestQuestion ? (
          <span className="block truncate type-meta text-muted-foreground">{t("answerTo", { requestQuestion: feedback.requestQuestion })}</span>
        ) : null}
      </button>
    </li>
  );
}

/** A composer started for one person: waits for their name, then opens with them chosen. */
function ComposeFor({ employeeId, children }: { employeeId?: string; children: (people: PickedColleague[] | undefined) => ReactNode }) {
  const person = usePersonSummary(employeeId ?? "", null, Boolean(employeeId));
  if (!employeeId) return <>{children(undefined)}</>;
  if (person.isLoading && !person.data) return null;
  const data = person.data;
  return <>{children(data?.displayName ? [{ employeeId: data.employeeId, displayName: data.displayName, subtitle: data.jobTitle }] : undefined)}</>;
}

function FeedbackTo({ employeeId, onClose }: { employeeId: string; onClose: () => void }) {
  const person = usePersonSummary(employeeId);
  if (person.isLoading && !person.data) return null;
  const data = person.data;
  return (
    <FeedbackComposer
      receiver={data?.displayName ? { employeeId: data.employeeId, displayName: data.displayName, subtitle: data.jobTitle } : undefined}
      onClose={onClose}
    />
  );
}
