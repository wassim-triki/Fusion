"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { DevelopmentPlanDto, PerformanceReviewDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { Check } from "@repo/ds/icons";
import { AsyncButton, Said } from "@repo/ds/shell";
import { toast } from "@repo/ds/toast";
import { PersonInitials } from "@repo/performance-ui";
import { useOneOnOnes } from "../../api/use-conversations";
import { useDevelopmentMutations, useDevelopmentPlan } from "../../api/use-performance";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useAcknowledge, useReviewActions } from "../../api/use-review-work";
import { day, dayMonth } from "../year/year-words";
import { names } from "./review-form";

// A company writes its own questions, so the two about next year are found by what they ask; none found, no card.
const GROW = /\bgrow|\bdevelop|\bimprove|progresser|développer|évoluer|يتطور|تطور/i;
const LEARN = /\blearn|\bnext\b|apprendre|تتعلم|تعلم/i;
const OPENERS = /^(i want to|i would like (?:you )?to|i'd like (?:you )?to|je veux|je voudrais|j'aimerais)\s+/i;

/** An answer's first sentence as a goal's title: "I want to take a course. It…" gives "Take a course". */
export function goalTitle(answer: string): string {
  const first = answer.trim().match(/^[\s\S]+?(?=[.!?؟](\s|$)|\n|$)/)?.[0] ?? answer.trim();
  const bare = first.replace(/’/g, "'").replace(OPENERS, "").trim();
  return (bare.charAt(0).toLocaleUpperCase() + bare.slice(1)).slice(0, 200);
}

const onBand = "bg-primary-foreground text-primary hover:bg-primary-foreground/90 focus-visible:ring-primary-foreground";
const quietOnBand = "bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/25 focus-visible:ring-primary-foreground";

/**
 * What the review leads to: his answer on where to grow and hers on what to learn, each a growth goal in one click; the
 * next 1:1; and reading confirmed at the foot (D-74), with a comment if they like.
 */
export function ReviewNext({ record }: { record: PerformanceReviewDto }) {
  const t = useTranslations("reviews.Letter");
  const locale = useLocale();
  const { reviewer } = names(record);
  const actions = useReviewActions(record.id);
  const development = useDevelopmentPlan(record.cycleId, record.subjectEmployeeId);
  const { add } = useDevelopmentMutations(record.cycleId, record.subjectEmployeeId);
  const meetings = useOneOnOnes();
  // The answer to an add is the newest plan: a second add right after must not go out on the old version.
  const [saved, setSaved] = useState<DevelopmentPlanDto | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const plan = saved && saved.version > (development.data?.version ?? 0) ? saved : development.data ?? null;

  const grow = record.questions.find((q) => q.audience === "Manager" && GROW.test(q.text) && q.managerAnswer?.trim())?.managerAnswer;
  const learn = record.questions.find((q) => q.audience === "Person" && LEARN.test(q.text) && q.selfAnswer?.trim())?.selfAnswer;
  const ideas = [
    ...(grow ? [{ key: "grow", title: goalTitle(grow), label: t("reviewerSeesYou", { name: reviewer }), name: record.reviewerDisplayName, id: record.reviewerEmployeeId }] : []),
    ...(learn ? [{ key: "learn", title: goalTitle(learn), label: t("youAskedFor"), name: record.subjectDisplayName, id: record.subjectEmployeeId }] : []),
  ];
  const withManager = meetings.data?.withManager;
  const meetingAt = record.talkItOverAt ?? (withManager?.with.employeeId === record.reviewerEmployeeId ? withManager.nextMeetingAt : null);
  const cards = ideas.length + (meetingAt ? 1 : 0);

  const makeGoal = async (key: string, title: string) => {
    if (!plan) return;
    setAdding(key);
    try {
      setSaved(await add.mutateAsync({ expectedVersion: plan.version, title, competencyId: null, actions: [], targetDate: null, status: "NotStarted" }));
      toast.success(t("goalAdded"));
    } catch (error) {
      reportPerformanceFailure(error, t("couldntAddGoal"));
    } finally {
      setAdding(null);
    }
  };

  return (
    <section className="grid gap-6 rounded-surface bg-primary p-6 text-primary-foreground sm:p-9">
      {cards ? (
        <>
          <h2 className="type-moment text-[clamp(28px,3.4vw,38px)]">{t("whatsNext")}</h2>
          <div className={cn("grid gap-4", cards === 3 ? "lg:grid-cols-3" : cards === 2 && "lg:grid-cols-2")}>
            {ideas.map((idea) => (
              <NextCard key={idea.key} title={idea.title}
                label={<><PersonInitials name={idea.name} id={idea.id} size="md" />{idea.label}</>}>
                {plan?.goals.some((g) => g.title === idea.title) ? (
                  <Done><Link href={`/goals?cycle=${record.cycleId}#development`} className="underline-offset-4 hover:underline">{t("inGrowthGoals")}</Link></Done>
                ) : plan?.canEdit && plan.room > 0 ? (
                  <AsyncButton className={onBand} pending={adding === idea.key} disabled={adding !== null} onClick={() => void makeGoal(idea.key, idea.title)}>{t("makeGoal")}</AsyncButton>
                ) : null}
              </NextCard>
            ))}
            {meetingAt ? (
              <NextCard title={t("nextOneOnOne", { name: reviewer })}
                label={<><span aria-hidden className="grid size-8 place-items-center rounded-control-sm bg-primary-foreground text-[15px] font-bold tabular-nums text-primary">{new Date(meetingAt).getDate()}</span>{day(meetingAt, locale)}</>}>
                {record.talkItOverAt ? <Done>{t("onAgenda")}</Done> : (
                  <AsyncButton className={onBand} pending={actions.talkItOver.isLoading}
                    onClick={() => void actions.talkItOver.mutateAsync(undefined).then(() => toast.success(t("agendaAdded", { name: reviewer }))).catch((error) => reportPerformanceFailure(error, t("couldntTalk", { name: reviewer })))}>
                    {t("talkItOver")}
                  </AsyncButton>
                )}
              </NextCard>
            ) : null}
          </div>
        </>
      ) : null}
      <ReadIt record={record} divided={cards > 0} />
    </section>
  );
}

function NextCard({ label, title, children }: { label: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-inset bg-primary-foreground/12 p-5.5">
      <span className="flex items-center gap-2.5 text-sm font-semibold">{label}</span>
      <h3 dir="auto" className="type-narrative mb-auto text-[22px] font-medium leading-[1.25] text-balance">{title}</h3>
      <div className="flex min-h-control items-center">{children}</div>
    </div>
  );
}

function Done({ children }: { children: ReactNode }) {
  return <span role="status" className="flex items-center gap-2 text-sm font-semibold animate-in fade-in-0 zoom-in-95"><Check aria-hidden className="size-5" />{children}</span>;
}

/** Reading confirmed: the manager sees when; a comment goes with it, or after. */
function ReadIt({ record, divided }: { record: PerformanceReviewDto; divided: boolean }) {
  const t = useTranslations("reviews.Letter");
  const locale = useLocale();
  const { reviewer } = names(record);
  const acknowledge = useAcknowledge(record.id);
  const actions = useReviewActions(record.id);
  const read = record.acknowledgement;
  const [writing, setWriting] = useState(false);
  const [comment, setComment] = useState(read?.comment ?? "");
  const send = () => void actions.comment.mutateAsync(comment.trim())
    .then(() => { setWriting(false); toast.success(t("commentSent", { name: reviewer })); })
    .catch((error) => reportPerformanceFailure(error, t("couldntComment")));
  return (
    <div className={cn("grid gap-4", divided && "border-t border-primary-foreground/25 pt-6")}>
      {read?.comment && !writing ? (
        <div className="flex items-start gap-3">
          <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="md" />
          <Said className="pt-0.5 text-[17px] text-primary-foreground">{read.comment}</Said>
        </div>
      ) : null}
      {writing ? (
        <Textarea aria-label={t("commentFor", { name: reviewer })} rows={3} maxLength={1000} autoFocus value={comment} onChange={(e) => setComment(e.target.value)}
          className="border-transparent bg-background text-foreground dark:bg-background" />
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <p className="me-auto flex items-center gap-2 text-[17px] font-semibold">
          {read ? <><Check aria-hidden className="size-5" />{t("acknowledgedOn", { name: reviewer, day: dayMonth(read.at, locale) })}</> : t("seesWhenRead", { name: reviewer })}
        </p>
        {!writing && (read || record.canAcknowledge) ? (
          <Button className={quietOnBand} onClick={() => setWriting(true)}>{read?.comment ? t("editComment") : t("addComment")}</Button>
        ) : null}
        {writing ? <Button className={quietOnBand} onClick={() => { setWriting(false); setComment(read?.comment ?? ""); }}>{t("cancel")}</Button> : null}
        {read && writing ? <AsyncButton className={onBand} pending={actions.comment.isLoading} disabled={!comment.trim()} onClick={send}>{t("send")}</AsyncButton> : null}
        {!read && record.canAcknowledge ? (
          <AsyncButton className={onBand} pending={acknowledge.isLoading}
            onClick={() => void acknowledge.mutateAsync(comment.trim() || null).then(() => { setWriting(false); toast.success(t("readSent", { name: reviewer })); }).catch((error) => reportPerformanceFailure(error, t("couldntAcknowledge")))}>
            {t("acknowledge")}
          </AsyncButton>
        ) : null}
      </div>
    </div>
  );
}
