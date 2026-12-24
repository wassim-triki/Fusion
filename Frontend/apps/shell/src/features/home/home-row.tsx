"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@repo/ds/toast";
import {
  coreChangesQueryKeys,
  createCoreChangesApi,
  createPlatformApiClient,
  fusionAttentionQueryKeys,
  getFusionAttentionModule,
  type FusionAttentionModuleKey,
  type FusionWorkDone,
  type FusionWorkItem,
  type FusionWorkLine,
} from "@repo/api";
import { Button, PersonAvatar, cn } from "@repo/ds";
import { useApiQuery, usePhoto } from "@repo/api/query";
import { usePersonPhoto } from "@repo/api/photo";
import { ArrowRight, CalendarDays, Check, MessagesSquare } from "@repo/ds/icons";
import { AnswerFeedbackButton, feedbackRequestId } from "./home-feedback";
import { dateFormatter } from "@repo/ds/lib/dates";
import {
  StateWord,
  daysUntil,
  dueLabel,
  useDueWords,
  type Kind,
  type WorkListItem,
} from "@repo/ds/shell";

/** How long an answer can be taken back before it's sent (D-111). */
export const UNDO_MS = 5000;

const TONE = { ok: "ok", warn: "warn", bad: "bad" } as const;
export const HUES = [
  "var(--identity-1)",
  "var(--identity-2)",
  "var(--identity-3)",
  "var(--identity-4)",
  "var(--identity-5)",
];

export type Answer = { done: FusionWorkDone; path: string; body: object; method?: "post" | "put" };

/**
 * An answer said in the row at once and sent after `UNDO_MS` unless taken back (D-111). Leaving the page sends it
 * straight away, so an answer given is never lost; a refusal brings the row back with the reason.
 */
export function useAnswer(item: FusionWorkItem) {
  const t = useTranslations("home.row");
  const client = useMemo(() => createPlatformApiClient(), []);
  const cache = useQueryClient();
  const base = getFusionAttentionModule(
    item.module as FusionAttentionModuleKey
  ).apiBase;
  const [given, setGiven] = useState<FusionWorkDone | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const waiting = useRef<{
    timer: ReturnType<typeof setTimeout>;
    answer: Answer;
  } | null>(null);

  const said = `answer-${item.id}`;
  const send = async (answer: Answer) => {
    waiting.current = null;
    // Sent: a message still on screen can't offer Undo any more.
    toast.dismiss(said);
    setSent(true);
    try {
      await client[answer.method ?? "post"](`${base}${answer.path}`, answer.body);
      await cache.invalidateQueries({
        queryKey: fusionAttentionQueryKeys.all(),
      });
    } catch (caught) {
      setGiven(null);
      setSent(false);
      setError(caught instanceof Error && caught.message ? caught.message : "");
    }
  };

  // Sent now when the row goes away (another page, a refetch) or the tab closes before the undo window ends.
  useEffect(() => {
    const flush = () => {
      const pending = waiting.current;
      if (!pending) return;
      clearTimeout(pending.timer);
      void send(pending.answer);
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doneToast = (done: FusionWorkDone, extra?: { duration: number; action: { label: string; onClick: () => void } }) =>
    toast.success(done.title, {
      id: said,
      action: done.href ? { label: t("seeIt"), onClick: () => window.location.assign(done.href!) } : undefined,
      ...extra,
    });

  return {
    given,
    error,
    sent,
    busy,
    /** Sent at once: the button spins while it goes, the toast says it went, then the row steps aside. */
    async now(answer: Answer) {
      setError(null);
      setBusy(true);
      try {
        await client[answer.method ?? "post"](`${base}${answer.path}`, answer.body);
        doneToast(answer.done);
        setSent(true);
        setGiven(answer.done);
        await cache.invalidateQueries({ queryKey: fusionAttentionQueryKeys.all() });
      } catch (caught) {
        setError(caught instanceof Error && caught.message ? caught.message : "");
      } finally {
        setBusy(false);
      }
    },
    give(answer: Answer) {
      setError(null);
      setGiven(answer.done);
      waiting.current = {
        answer,
        timer: setTimeout(() => void send(answer), UNDO_MS),
      };
      // The row goes at once; the toast says what happened and holds Undo while the answer waits to be sent.
      doneToast(answer.done, {
        duration: UNDO_MS,
        action: {
          label: t("undo"),
          onClick: () => {
            if (waiting.current) clearTimeout(waiting.current.timer);
            waiting.current = null;
            setGiven(null);
          },
        },
      });
    },
  };
}

/** The person's photo when their module knows it, else their initials (B-437). */
function SubjectFace({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  const photo = usePhoto(photoUrl);
  return <PersonAvatar name={name} photo={photo} size="md" />;
}

const FACES_SHOWN = 5;

/** The people the work is about, as overlapping faces, photos first, with the rest counted (a team waiting on its goal). */
export function Faces({ people }: { people: NonNullable<FusionWorkItem["people"]> }) {
  // One left over is a face, not "+1".
  const shown = [...people]
    .sort((a, b) => Number(Boolean(b.photoUrl)) - Number(Boolean(a.photoUrl)))
    .slice(0, people.length === FACES_SHOWN + 1 ? people.length : FACES_SHOWN);
  return (
    <span role="img" className="flex items-center" aria-label={people.map((p) => p.displayName).join(", ")}>
      {shown.map((person, index) => (
        <span key={person.employeeId ?? `${person.displayName}-${index}`} title={person.displayName} className="-ms-1.5 rounded-full ring-2 ring-card first:ms-0">
          <Face name={person.displayName} photoUrl={person.photoUrl ?? null} employeeId={person.employeeId} />
        </span>
      ))}
      {people.length > shown.length ? (
        <span className="ms-2 type-meta-strong tabular-nums text-foreground">+{people.length - shown.length}</span>
      ) : null}
    </span>
  );
}

function Face({ name, photoUrl, employeeId }: { name: string; photoUrl: string | null; employeeId?: string | null }) {
  const photo = usePhoto(photoUrl);
  const lookedUp = usePersonPhoto(photoUrl ? null : employeeId);
  return <PersonAvatar name={name} photo={photo ?? lookedUp} size="sm" />;
}

/** What the viewer's own work is, by its mark and hue. */
const WORK_KIND: Record<string, Kind> = {
  "team-goal": "goal",
  "plan-write": "goal",
  "plan-revise": "goal",
  "plan-decision": "goal",
  "goals-off-track": "goal",
  "update-request": "goal",
  "carried-goal": "goal",
  "feedback-request": "feedback",
  "peer-input": "feedback",
  "acknowledge-result": "feedback",
  "one-on-one-book": "meeting",
  "mid-year-check-in": "meeting",
  "one-on-one-action": "task",
  "self-assessment": "task",
  checklist: "task",
};

export const workKind = (item: FusionWorkItem): Kind | null => WORK_KIND[item.kind] ?? null;

/** Work whose title is something to do, so its date finishes the sentence (D-171). */
const DATED = new Set(["team-goal", "plan-write", "plan-revise", "self-assessment", "one-on-one-action"]);

/** A row's title with its date in it, or its date apart when it's late, due now, or the title isn't something to do. */
export function useDatedTitle(item: FusionWorkItem): { title: string; due: { text: string; late: boolean } | null } {
  const t = useTranslations("home.row");
  const locale = useLocale();
  const words = useDueWords();
  if (!item.dueOn) return { title: item.title, due: null };
  const now = new Date();
  const days = daysUntil(item.dueOn, now);
  if (days < 2 || !DATED.has(item.kind)) return { title: item.title, due: { text: dueLabel(item.dueOn, now, words), late: days < 0 } };
  const date = dateFormatter({ weekday: "short", day: "numeric", month: "short" }, locale).format(new Date(`${item.dueOn}T12:00:00`));
  return { title: t("by", { title: item.title, date }), due: null };
}

/** The person the row is about; the viewer's own work has no mark, its words say what it is. */
export function Mark({ item }: { item: FusionWorkItem }) {
  if (!item.subject) return null;
  return <SubjectFace name={item.subject.displayName} photoUrl={item.subject.photoUrl ?? null} />;
}

/** A plan's goals as one bar of their weights, each named with its share (D-111). */
function Weights({ lines }: { lines: FusionWorkLine[] }) {
  return (
    <div className="grid gap-2.5">
      <div
        aria-hidden
        className="flex h-[26px] gap-0.5 overflow-hidden rounded-inset"
      >
        {lines.map((line, index) => (
          <span
            key={index}
            className="flex min-w-0 items-center overflow-hidden px-2 text-xs font-semibold whitespace-nowrap text-card"
            style={{
              flex: line.share ?? 0,
              background: HUES[index % HUES.length],
            }}
          >
            {Math.round(line.share ?? 0)}%
          </span>
        ))}
      </div>
      <ul className="grid grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5">
        {lines.map((line, index) => (
          <li key={index} className="contents">
            <i
              aria-hidden
              className="size-2.5 rounded-detail"
              style={{ background: HUES[index % HUES.length] }}
            />
            <span className="truncate font-editorial text-[15px] text-foreground">
              {line.text}
            </span>
            <span className="type-meta text-muted-foreground tabular-nums">
              {line.meta}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Lines({ lines }: { lines: FusionWorkLine[] }) {
  if (lines.length > 0 && lines.every((line) => typeof line.share === "number"))
    return <Weights lines={lines} />;
  return (
    <ul className="grid gap-1.5">
      {lines.map((line, index) => (
        <li key={index} className="flex min-w-0 items-center gap-2.5 max-sm:flex-wrap max-sm:gap-y-1">
          <span className="min-w-0 truncate font-editorial text-[15.5px] text-foreground max-sm:whitespace-normal">
            {line.text}
          </span>
          {line.meta ? (
            line.tone ? (
              <StateWord tone={TONE[line.tone]}>{line.meta}</StateWord>
            ) : (
              <span className="shrink-0 type-meta text-muted-foreground">
                {line.meta}
              </span>
            )
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** The work item names the change; the request carries its original and proposed values. */
function ChangeRequestSummary({ work }: { work: FusionWorkItem }) {
  const t = useTranslations("home.row.change");
  const locale = useLocale();
  const id = new URLSearchParams(work.href.split("?")[1]).get("request") ?? "";
  const api = useMemo(() => createCoreChangesApi(createPlatformApiClient()), []);
  const { data: request } = useApiQuery(coreChangesQueryKeys.request(id), (signal) => api.request(id, signal), { enabled: Boolean(id) });
  const change = request?.change;
  const movesToNewRole = change?.titleChanged && change.titleFrom && change.titleTo;
  const person = work.subject;
  const subjectPhoto = usePhoto(person?.photoUrl);
  const lookedUpPhoto = usePersonPhoto(person?.photoUrl ? null : person?.employeeId);
  const requester = request?.requestedBy;
  const requesterPhoto = usePersonPhoto(requester?.employeeId);
  const date = work.dueOn ?? work.waitingSince;

  return (
    <div className="flex min-w-0 items-start gap-4">
      {person ? <PersonAvatar name={person.displayName} photo={subjectPhoto ?? lookedUpPhoto} size="xl" /> : <Mark item={work} />}
      <div className="grid min-w-0 gap-3">
        <h3 className="type-subsection-title text-foreground" dir="auto">
          {movesToNewRole && person ? person.displayName : work.title}
        </h3>
        {movesToNewRole ? (
          <div className="grid w-fit grid-cols-[minmax(0,auto)_auto_minmax(0,auto)] items-center gap-3 type-body text-foreground">
            <span>
              <span className="sr-only">{t("from")} </span>
              <bdi>{change.titleFrom}</bdi>
            </span>
            <ArrowRight aria-hidden className="size-4 shrink-0" />
            <span>
              <span className="sr-only">{t("to")} </span>
              <b><bdi>{change.titleTo}</bdi></b>
            </span>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 type-label text-foreground">
          {date ? (
            <span className="inline-flex items-center gap-2">
              <CalendarDays aria-hidden className="size-4 shrink-0" />
              <time dateTime={date}>
                {t(work.dueOn ? "effective" : "requestedOn", {
                  date: dateFormatter({ day: "numeric", month: "short", year: "numeric" }, locale).format(new Date(work.dueOn ? `${date}T12:00:00` : date)),
                })}
              </time>
            </span>
          ) : null}
          {requester ? (
            <span className="inline-flex min-w-0 items-center gap-2">
              <PersonAvatar name={requester.displayName} photo={requesterPhoto} size="xs" />
              {t("requestedBy", { name: requester.displayName })}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** A row's columns: its mark, what it is, the people it's about, its button; the faces and the button go under when narrow. */
export const NEED_ROW = "grid items-center grid-cols-[auto_minmax(0,1fr)] gap-y-2 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]";
export const NEED_FACES = "col-start-2 md:col-start-3 md:row-start-1 md:ms-4";
export const NEED_ACTION = "col-start-2 sm:col-start-4 sm:row-start-1 sm:ms-4 sm:justify-end";

/**
 * One row of Needs you as drawn (B-378): the person, what it is and since when, the answers at the right, then what it's
 * about (a plan's weights as one bar, goals with their state) and the person's own words. An answer given here says
 * what happened in the row, with Undo for a few seconds, then the row goes (D-111). Work that isn't answered in place
 * opens where it lives. Only the `primary` row's button is solid: one thing leads the page.
 */
export function HomeRow({ item, primary = false }: { item: WorkListItem; primary?: boolean }) {
  const t = useTranslations("home.row");
  const locale = useLocale();
  const work = item as FusionWorkItem;
  const changeRequest = work.kind === "change-request";
  const answer = useAnswer(work);
  const { title, due } = useDatedTitle(work);
  const time = dateFormatter(
    {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    },
    locale
  );
  const slots = work.booking?.slots ?? [];
  const inPlace = Boolean(
    work.decision || work.actions?.length || slots.length
  );

  // Answered: the row steps aside while the toast holds Undo; the list refetches once it is sent.
  if (answer.given) return null;

  return (
    <div className={cn(
      "grid items-center",
      changeRequest
        ? "my-4 grid-cols-[minmax(0,1fr)] gap-x-3.5 gap-y-4 rounded-control bg-inlay p-surface md:grid-cols-[minmax(0,1fr)_auto]"
        : NEED_ROW,
    )}>
      {changeRequest ? <ChangeRequestSummary work={work} /> : (
        <>
          {work.subject ? <span className="me-4"><Mark item={work} /></span> : null}
          <div className="col-start-2 grid min-w-0 gap-0.5">
            <span className="type-label font-semibold leading-snug text-foreground">
              {title}
            </span>
            {work.context || due ? (
              <span className="flex flex-wrap gap-x-4 type-body-secondary text-foreground">
                {work.context ? <span>{work.context}</span> : null}
                {due ? <span className={cn(due.late && "text-warning")}>{due.text}</span> : null}
              </span>
            ) : null}
          </div>
          {work.people?.length ? <div className={NEED_FACES}><Faces people={work.people} /></div> : null}
        </>
      )}
      <div className={cn("flex flex-wrap items-center gap-2",
        changeRequest ? "sm:ps-20 md:col-start-2 md:row-start-1 md:justify-end md:ps-0" : NEED_ACTION,
      )}>
        {work.decision ? (
          <>
            <Button
              asChild
              variant="ghost"
              size={changeRequest ? "default" : "sm"}
              className={cn(!changeRequest && "text-muted-foreground")}
            >
              <a href={work.href}>{t("lookAtIt")}</a>
            </Button>
            <Button
              writes
              variant={primary ? "default" : "outline"}
              size={changeRequest ? "default" : "sm"}
              pending={answer.busy}
              onClick={() =>
                void answer.now({
                  path: work.decision!.approvePath,
                  body: {},
                  done: work.decision!.approved ?? {
                    title: t("approved"),
                    detail: work.title,
                  },
                })
              }
            >
              <Check data-icon="inline-start" aria-hidden />
              {work.decision.approveLabel ?? t("approve")}
            </Button>
          </>
        ) : null}
        {work.actions?.map((action) => (
          <Button
            key={action.path}
            writes
            size="sm"
            variant={action.primary ? "outline" : "ghost"}
            className={cn(!action.primary && "text-muted-foreground")}
            onClick={() =>
              answer.give({
                path: action.path,
                body: {},
                done: action.done ?? {
                  title: t("done", { action: action.label }),
                },
              })
            }
          >
            {action.primary ? null : (
              <MessagesSquare data-icon="inline-start" aria-hidden />
            )}
            {action.label}
          </Button>
        ))}
        {inPlace ? null : feedbackRequestId(work.href) ? (
          <AnswerFeedbackButton requestId={feedbackRequestId(work.href)!} quiet={!primary} />
        ) : (
          <Button asChild size="sm" variant={primary ? "default" : "outline"}>
            <a href={work.href}>{work.actionLabel ?? t("open")}</a>
          </Button>
        )}
      </div>
      {work.lines?.length ? (
        <div className="col-start-2 mt-1.5 sm:col-span-3">
          <Lines lines={work.lines} />
        </div>
      ) : null}
      {work.quote ? (
        <q
          dir="auto"
          className="col-start-2 mt-0.5 font-editorial text-[14.5px] text-muted-foreground sm:col-span-3"
        >
          {work.quote}
        </q>
      ) : null}
      {slots.length ? (
        <div className="col-start-2 mt-1.5 flex flex-wrap items-center gap-1.5 sm:col-span-3">
          {slots.map((slot) => (
            <Button
              key={slot}
              writes
              size="sm"
              variant="secondary"
              className="bg-inlay"
              onClick={() => {
                const done = work.booking!.done;
                answer.give({
                  path: work.booking!.path,
                  body: { at: slot },
                  done: {
                    title: `${done?.title ?? t("booked")}, ${time.format(new Date(slot))}`,
                  },
                });
              }}
            >
              {time.format(new Date(slot))}
            </Button>
          ))}
          <span className="ms-1.5 type-meta text-muted-foreground">
            {t("bookHint")}
          </span>
        </div>
      ) : null}
      {answer.error !== null ? (
        <span
          role="alert"
          className={cn("type-meta text-destructive", changeRequest ? "sm:ps-20" : "col-start-2 sm:col-span-3")}
        >
          {answer.error || t("failed")}
        </span>
      ) : null}
    </div>
  );
}
