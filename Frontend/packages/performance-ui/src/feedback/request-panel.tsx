"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  conversationQueryKeys,
  createConversationsApi,
  createPlatformApiClient,
  fusionAttentionQueryKeys,
  newClientId,
  performanceQueryKeys,
  type FeedbackGoalDto,
  type FeedbackRequestDto,
  type FeedbackSubjectDto,
} from "@repo/api";
import {
  useApiMutation,
  useApiQuery,
  useApiQueryClient,
} from "@repo/api/query";
import { Button } from "@repo/ds/components/ui/button";
import { Input } from "@repo/ds/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@repo/ds/components/ui/sheet";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { AsyncButton, Said, StateWord, StatusBadge } from "@repo/ds/shell";
import { formatDate } from "@repo/ds/lib/dates";
import { cn } from "@repo/ds/lib/utils";
import { Check, Eye, Send, Target, X } from "@repo/ds/icons";
import { GoalLine } from "../goal-line";
import { usePerformanceWords } from "../use-words";
import { PersonInitials } from "../people";
import { AboutTag } from "../values";

const ANSWER_MAX = 2000;

/** The feedback request a link points at (`/performance/feedback?request={id}`), so it opens in place. */
export function feedbackRequestId(href: string): string | null {
  return /\/feedback\?(?:.*&)?request=([0-9a-f-]{36})/i.exec(href)?.[1] ?? null;
}
const firstName = (name: string | null | undefined) =>
  (name ?? "").split(/\s+/)[0] || "They";

function useRequest(requestId: string | null) {
  const api = useMemo(
    () => createConversationsApi(createPlatformApiClient()),
    []
  );
  const cache = useApiQueryClient();
  const query = useApiQuery(
    conversationQueryKeys.feedbackRequest(requestId ?? ""),
    (signal) => api.getFeedbackRequest(requestId!, signal),
    {
      enabled: Boolean(requestId),
    }
  );
  const options = {
    onSuccess: (request: FeedbackRequestDto) => {
      cache.setQueryData(
        conversationQueryKeys.feedbackRequest(request.id),
        request
      );
    },
    invalidateQueries: [
      { queryKey: conversationQueryKeys.all() },
      { queryKey: [...performanceQueryKeys.all(), "person-summary"] },
      { queryKey: fusionAttentionQueryKeys.all() },
    ],
  };
  const id = requestId ?? "";
  return {
    query,
    answer: useApiMutation(
      (args: { feedbackId: string; message: string }) =>
        api.answerFeedbackRequest(id, args.feedbackId, args.message),
      options
    ),
    decline: useApiMutation(
      (reason: string | null) => api.declineFeedbackRequest(id, reason),
      options
    ),
    close: useApiMutation(() => api.closeFeedbackRequest(id), options),
  };
}

/** What a request is about: one of the asker's goals (a link to it) or a competency, as a plain tag. */
function SubjectChip({ subject, className }: { subject: FeedbackSubjectDto; className?: string }) {
  const tag = <AboutTag kind={subject.kind === "Competency" ? "competency" : "goal"} label={subject.label} className={className} />;
  return subject.href && subject.kind !== "Competency" ? <a href={subject.href} className="max-w-full hover:underline">{tag}</a> : tag;
}

/**
 * One feedback request, for both sides, opened over whatever screen the person is on (Home, a goal, Feedback,
 * a notification). Built like the plan panel: who and when in the head with the one decision beside it, the question in
 * their words, then the answer. The person who asked sees who was asked, where each stands and the answers.
 */
export function RequestPanel({
  requestId,
  onClose,
}: {
  requestId: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("performanceUi.RequestPanel");
  const { query, answer, decline, close } = useRequest(requestId);
  const request =
    query.data && query.data.id === requestId ? query.data : undefined;

  let body: ReactNode;
  if (request) {
    body =
      request.viewerRole === "Invitee" ? (
        <InviteeBody request={request} answer={answer} decline={decline} />
      ) : (
        <RequesterBody request={request} close={close} />
      );
  } else if (query.error) {
    body = <p className="type-body text-foreground">{t("unavailable")}</p>;
  } else {
    body = (
      <div aria-label={t("loading")} className="grid gap-7">
        <div className="flex items-center gap-4">
          <Skeleton className="size-14 rounded-full" />
          <div className="grid flex-1 gap-2">
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
        <Skeleton className="h-28 w-full rounded-inset" />
        <Skeleton className="h-40 w-full rounded-inset" />
      </div>
    );
  }

  return (
    <Sheet
      open={Boolean(requestId)}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden bg-card p-0 data-[side=right]:sm:max-w-[620px]">
        <SheetTitle className="sr-only">{t("request")}</SheetTitle>
        <SheetDescription className="sr-only">
          {request?.question ?? t("request")}
        </SheetDescription>
        <div className="min-h-0 flex-1 overflow-y-auto px-8 pt-7 pb-10">
          {body}
        </div>
      </SheetContent>
    </Sheet>
  );
}

type Command<T> = {
  mutate: (args: T) => void;
  isLoading: boolean;
  error: Error | null;
};

/** The face, the line that says what this is, and when; the decision (or what came of it) opposite. */
function Head({
  name,
  id,
  title,
  when,
  late = false,
  side,
}: {
  name: string | null;
  id: string;
  title: string;
  when: string | null;
  late?: boolean;
  side?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 pe-10">
      <PersonInitials name={name} id={id} size="xl" />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <h2 className="type-display text-foreground">{title}</h2>
        {when ? (
          <span
            className={cn(
              "type-control",
              late ? "text-destructive" : "text-foreground/75"
            )}
          >
            {when}
          </span>
        ) : null}
      </div>
      {side ? (
        <div className="ms-auto flex items-center gap-2">{side}</div>
      ) : null}
    </div>
  );
}

/** The question in the asker's words, and the goal it's about. */
function Question({ request }: { request: FeedbackRequestDto }) {
  return (
    <div className="grid gap-4 rounded-inset bg-inlay p-5">
      <p className="type-panel-title text-foreground">{request.question}</p>
      {request.goal ? (
        <AboutGoal goal={request.goal} />
      ) : request.subject ? (
        <SubjectChip
          subject={request.subject}
          className="justify-self-start bg-card"
        />
      ) : null}
    </div>
  );
}

function Done({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center gap-2 type-subsection-title text-success animate-in fade-in-0 duration-300">
      <Check aria-hidden className="size-[18px]" />
      {children}
    </span>
  );
}

/** Asked of you: answer in place, or decline with an optional reason. */
function InviteeBody({
  request,
  answer,
  decline,
}: {
  request: FeedbackRequestDto;
  answer: Command<{ feedbackId: string; message: string }>;
  decline: Command<string | null>;
}) {
  const t = useTranslations("performanceUi.RequestPanel");
  const locale = useLocale();
  const day = (iso: string | null | undefined) =>
    formatDate(iso, { fallback: "", locale });
  const [feedbackId] = useState(newClientId);
  const [message, setMessage] = useState("");
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const name = request.requester.name ?? t("aColleague");
  const first = firstName(request.requester.name);
  const open = request.state === "Open";
  const declined = request.mine?.status === "Declined";

  let side: ReactNode = null;
  if (request.myAnswer) side = <Done>{t("sentTo", { name: first })}</Done>;
  else if (declined)
    side = (
      <span className="type-subsection-title text-foreground/75">
        {t("youDeclined")}
      </span>
    );

  let rest: ReactNode;
  if (request.myAnswer) {
    rest = (
      <section className="grid gap-3">
        <h3 className="type-subsection-title text-foreground">
          {t("yourAnswerOn", { day: day(request.myAnswer.sentAt) })}
        </h3>
        <Said>{request.myAnswer.message}</Said>
      </section>
    );
  } else if (declined) {
    rest = request.mine?.declineReason ? (
      <Said>{request.mine.declineReason}</Said>
    ) : null;
  } else if (!request.can.answer) {
    rest = (
      <p className="type-body text-foreground">
        {t("closedThisRequest", { name })}
      </p>
    );
  } else if (declining) {
    rest = (
      <div className="grid gap-3 rounded-inset bg-inlay p-4 animate-in fade-in-0 slide-in-from-top-1 duration-200">
        <Input
          aria-label={t("whyNot")}
          placeholder={t("whyNot")}
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="bg-card"
          autoFocus
        />
        {decline.error ? (
          <span role="alert" className="type-control text-destructive">
            {decline.error.message}
          </span>
        ) : null}
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => setDeclining(false)}
            disabled={decline.isLoading}
          >
            {t("cancel")}
          </Button>
          <AsyncButton
            variant="outline"
            pending={decline.isLoading}
            onClick={() => decline.mutate(reason.trim() || null)}
          >
            <X data-icon="inline-start" aria-hidden />
            {t("declineFor", { name: first })}
          </AsyncButton>
        </div>
      </div>
    );
  } else {
    rest = (
      <section aria-label={t("yourAnswer")} className="grid gap-3">
        <Textarea
          aria-label={t("yourFeedbackFor", { name })}
          placeholder={t("yourAnswerFor", { name: first })}
          maxLength={ANSWER_MAX}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={6}
          className="min-h-40 resize-y bg-inlay"
          autoFocus
        />
        {answer.error ? (
          <span role="alert" className="type-control text-destructive">
            {answer.error.message}
          </span>
        ) : null}
        <span className="flex items-center gap-2 type-control text-foreground/75">
          <Eye aria-hidden className="size-4" />
          {t("andTheirManagerReadIt", { name: first })}
        </span>
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => setDeclining(true)}
            disabled={answer.isLoading}
          >
            {t("decline")}
          </Button>
          <AsyncButton
            pending={answer.isLoading}
            disabled={!message.trim()}
            onClick={() =>
              answer.mutate({ feedbackId, message: message.trim() })
            }
          >
            <Send data-icon="inline-start" aria-hidden />
            {t("sendTo", { name: first })}
          </AsyncButton>
        </div>
      </section>
    );
  }

  return (
    <div className="grid gap-7">
      <Head
        name={request.requester.name}
        id={request.requester.id}
        title={t("asksForYourView", { name: first })}
        when={
          open && !request.myAnswer && !declined
            ? t(request.overdue ? "overdueSince" : "answerBy", {
                dueDate: day(request.dueDate),
              })
            : null
        }
        late={open && request.overdue && !request.myAnswer && !declined}
        side={side}
      />
      <Question request={request} />
      {rest}
    </div>
  );
}

/** Your own request: who you asked and where each stands, what came back, and Close while it's open. */
function RequesterBody({
  request,
  close,
}: {
  request: FeedbackRequestDto;
  close: Command<void>;
}) {
  const t = useTranslations("performanceUi.RequestPanel");
  const locale = useLocale();
  const day = (iso: string | null | undefined) =>
    formatDate(iso, { fallback: "", locale });
  const invitees = request.invitees ?? [];
  const answers = request.answers ?? [];
  const open = request.state === "Open";
  return (
    <div className="grid gap-7">
      <Head
        name={request.requester.name}
        id={request.requester.id}
        title={t("yourQuestion")}
        when={
          open
            ? t(request.overdue ? "overdueSince" : "answerBy", {
                dueDate: day(request.dueDate),
              })
            : t("closedOn", { day: day(request.closedAt) })
        }
        late={open && request.overdue}
        side={
          request.can.close ? (
            <AsyncButton
              variant="outline"
              pending={close.isLoading}
              onClick={() => close.mutate()}
            >
              {t("closeRequest")}
            </AsyncButton>
          ) : null
        }
      />
      <Question request={request} />
      <section className="grid gap-2">
        <h3 className="type-subsection-title text-foreground">{t("asked")}</h3>
        <ul>
          {invitees.map((person) => (
            <li
              key={person.person.id}
              className="flex items-center gap-3 border-t border-border py-3 first:border-t-0"
            >
              <PersonInitials
                name={person.person.name}
                id={person.person.id}
                size="sm"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate type-label text-foreground">
                  {person.person.name}
                </span>
                {person.status === "Declined" && person.declineReason ? (
                  <span className="block truncate type-control text-foreground/75">
                    {person.declineReason}
                  </span>
                ) : null}
              </span>
              <StatusBadge
                tone={
                  person.status === "Answered"
                    ? "success"
                    : person.status === "Declined"
                      ? "muted"
                      : "warning"
                }
                dot
              >
                {person.status === "Answered"
                  ? t("statusAnswered")
                  : person.status === "Declined"
                    ? t("declined")
                    : t("waiting")}
              </StatusBadge>
            </li>
          ))}
        </ul>
      </section>
      {answers.length ? (
        <section className="grid gap-3">
          <h3 className="type-subsection-title text-foreground">
            {t("answers", { count: answers.length })}
          </h3>
          <ul className="grid gap-3">
            {answers.map((item) => (
              <li
                key={item.id}
                className="grid gap-3 rounded-inset bg-inlay p-5"
              >
                <span className="flex items-center gap-2.5">
                  <PersonInitials
                    name={item.author.name}
                    id={item.author.id}
                    size="sm"
                  />
                  <span className="type-label text-foreground">
                    {t("nameOn", {
                      name: item.author.name ?? t("aColleague"),
                      day: day(item.sentAt),
                    })}
                  </span>
                </span>
                <Said>{item.message}</Said>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

const TONE = { OnTrack: "ok", AtRisk: "warn", OffTrack: "bad" } as const;

/** The goal the question is about, drawn as Home's year draws a goal: its title and state, its line with its steps, how far. */
function AboutGoal({ goal }: { goal: FeedbackGoalDto }) {
  const words = usePerformanceWords();
  const locale = useLocale();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="grid gap-2.5 border-t border-border pt-4">
      <div className="flex min-w-0 items-start gap-2.5">
        <Target
          aria-hidden
          className="mt-1 size-4 shrink-0 text-foreground/75"
        />
        <span className="min-w-0 flex-1 font-editorial text-[17px] leading-snug text-foreground">
          {goal.title}
        </span>
        {goal.status ? (
          <StateWord tone={TONE[goal.status]}>
            {words.objectiveStatus(goal.status)}
          </StateWord>
        ) : null}
      </div>
      <GoalLine
        start={goal.startDate}
        end={goal.endDate}
        today={today}
        status={goal.status}
        height={48}
        updates={goal.line.map((point) => ({
          recordedAt: point.at,
          resultingProgress: point.progress,
          status: null,
        }))}
        milestones={goal.steps.map((step, index) => ({
          id: String(index),
          title: step.title,
          weight: 0,
          dueDate: step.dueDate,
          isCompleted: step.done,
        }))}
        ghost={goal.line.length === 0}
        dots={false}
      />
      <span className="justify-self-end text-[13px] font-semibold tabular-nums text-foreground">
        {goal.percent == null
          ? "–"
          : new Intl.NumberFormat(locale, { style: "percent" }).format(
              Math.round(goal.percent) / 100
            )}
      </span>
    </div>
  );
}
