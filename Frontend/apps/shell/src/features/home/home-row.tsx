"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  createPlatformApiClient,
  fusionAttentionQueryKeys,
  getFusionAttentionModule,
  type FusionAttentionModuleKey,
  type FusionWorkDone,
  type FusionWorkItem,
  type FusionWorkLine,
} from "@repo/api";
import { Button, cn } from "@repo/ds";
import { usePhoto } from "@repo/api/query";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { Check, MessagesSquare } from "@repo/ds/icons";
import { AnswerFeedbackButton, feedbackRequestId } from "./home-feedback";
import { dateFormatter } from "@repo/ds/lib/dates";
import {
  FUSION_MODULE_ICONS,
  StateWord,
  daysUntil,
  dueLabel,
  useDueWords,
  type WorkListItem,
} from "@repo/ds/shell";

/** How long an answer can be taken back before it's sent (D-111). */
export const UNDO_MS = 5000;

const TONE = { ok: "ok", warn: "warn", bad: "bad" } as const;
const HUES = [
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
  const waiting = useRef<{
    timer: ReturnType<typeof setTimeout>;
    answer: Answer;
  } | null>(null);

  const send = async (answer: Answer) => {
    waiting.current = null;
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

  return {
    given,
    error,
    sent,
    give(answer: Answer) {
      setError(null);
      setGiven(answer.done);
      waiting.current = {
        answer,
        timer: setTimeout(() => void send(answer), UNDO_MS),
      };
      // The row goes at once; the toast says what happened and holds Undo while the answer waits to be sent.
      toast.success(answer.done.title, {
        description: answer.done.href ? (
          <a href={answer.done.href} className="type-control-strong text-primary-ink hover:underline">{answer.done.detail ?? t("seeIt")}</a>
        ) : answer.done.detail ?? undefined,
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

/** The people waiting on the work, as overlapping faces with the rest counted (a team waiting on its goal). */
function Faces({ people }: { people: NonNullable<FusionWorkItem["people"]> }) {
  const shown = people.slice(0, 10);
  return (
    <span className="flex items-center" aria-label={people.map((p) => p.displayName).join(", ")}>
      {shown.map((person, index) => (
        <span key={person.employeeId ?? `${person.displayName}-${index}`} title={person.displayName} className="-ms-1.5 rounded-full ring-2 ring-card first:ms-0">
          <Face name={person.displayName} photoUrl={person.photoUrl ?? null} />
        </span>
      ))}
      {people.length > shown.length ? (
        <span className="ms-2 type-meta-strong tabular-nums text-foreground">+{people.length - shown.length}</span>
      ) : null}
    </span>
  );
}

function Face({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  const photo = usePhoto(photoUrl);
  return <PersonAvatar name={name} photo={photo} size="sm" />;
}

/** The person the row is about, or the module's mark when it's the viewer's own work. */
export function Mark({ item }: { item: FusionWorkItem }) {
  if (item.subject) return <SubjectFace name={item.subject.displayName} photoUrl={item.subject.photoUrl ?? null} />;
  const Icon = FUSION_MODULE_ICONS[item.module];
  return (
    <span
      aria-hidden
      className="grid size-9 place-items-center rounded-full bg-inlay text-muted-foreground"
    >
      {Icon ? <Icon className="size-[18px]" /> : null}
    </span>
  );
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
              className="size-2.5 rounded-[3px]"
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
        <li key={index} className="flex min-w-0 items-center gap-2.5">
          <span className="min-w-0 truncate font-editorial text-[15.5px] text-foreground">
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

/**
 * One row of Needs you as drawn (B-378): the person, what it is and since when, the answers at the right, then what it's
 * about (a plan's weights as one bar, goals with their state) and the person's own words. An answer given here says
 * what happened in the row, with Undo for a few seconds, then the row goes (D-111). Work that isn't answered in place
 * opens where it lives. Stacked (a narrow card, B-531), the answers go under what it's about.
 */
export function HomeRow({ item, stacked = false }: { item: WorkListItem; stacked?: boolean }) {
  const t = useTranslations("home.row");
  const locale = useLocale();
  const work = item as FusionWorkItem;
  const answer = useAnswer(work);
  const dueWords = useDueWords();
  const now = new Date();
  const late = work.dueOn ? daysUntil(work.dueOn, now) < 0 : false;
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
    <div className={cn("grid grid-cols-[36px_minmax(0,1fr)] items-start gap-x-3.5 gap-y-1 px-6 py-4", !stacked && "sm:grid-cols-[36px_minmax(0,1fr)_auto]")}>
      <Mark item={work} />
      <div className="grid min-w-0 gap-1">
        <span className="type-label font-semibold leading-snug text-foreground">
          {work.title}
        </span>
        {work.context || work.dueOn ? (
          <span className="type-meta text-muted-foreground">
            {work.context}
            {work.context && work.dueOn ? " · " : null}
            {work.dueOn ? (
              <span className={cn(late && "text-warning")}>
                {dueLabel(work.dueOn, now, dueWords)}
              </span>
            ) : null}
          </span>
        ) : null}
      </div>
      <div className={cn("col-start-2 flex flex-wrap items-center gap-2", stacked ? "order-last mt-2.5" : "sm:col-start-3 sm:row-start-1 sm:justify-end")}>
        {work.decision ? (
          <>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
            >
              <a href={work.href}>{t("lookAtIt")}</a>
            </Button>
            <Button
              writes
              size="sm"
              onClick={() =>
                answer.give({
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
          <AnswerFeedbackButton requestId={feedbackRequestId(work.href)!} />
        ) : (
          <Button asChild size="sm">
            <a href={work.href}>{work.actionLabel ?? t("open")}</a>
          </Button>
        )}
      </div>
      {work.people?.length ? (
        <div className="col-start-2 mt-1.5 sm:col-span-2">
          <Faces people={work.people} />
        </div>
      ) : null}
      {work.lines?.length ? (
        <div className="col-start-2 mt-1.5 sm:col-span-2">
          <Lines lines={work.lines} />
        </div>
      ) : null}
      {work.quote ? (
        <q
          dir="auto"
          className="col-start-2 mt-0.5 font-editorial text-[14.5px] text-muted-foreground sm:col-span-2"
        >
          {work.quote}
        </q>
      ) : null}
      {slots.length ? (
        <div className="col-start-2 mt-1.5 flex flex-wrap items-center gap-1.5 sm:col-span-2">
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
                    title: done?.title ?? t("booked"),
                    detail: [time.format(new Date(slot)), done?.detail]
                      .filter(Boolean)
                      .join(" · "),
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
          className="col-start-2 type-meta text-destructive sm:col-span-2"
        >
          {answer.error || t("failed")}
        </span>
      ) : null}
    </div>
  );
}
