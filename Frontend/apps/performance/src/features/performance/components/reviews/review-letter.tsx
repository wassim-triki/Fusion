"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { PerformanceReviewDto, ReviewItemAssessmentDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { ChevronDown, Download } from "@repo/ds/icons";
import { formatLocale } from "@repo/ds/lib/dates";
import { PersonInitials } from "@repo/performance-ui";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useObjectiveProgress } from "../../api/use-performance";
import { useDownloadReviewPdf } from "../../api/use-review-work";
import { day } from "../year/year-words";
import { gradeOf, gradeShare, names, useMeasureWords } from "./review-form";
import { ReviewNext } from "./review-next";
import { LevelBar, ReviewResult } from "./review-year-line";

const sameQuestion = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The released review (D-73, D-188; redrawn on the user's pick, B-844): the level over her year, the manager's words
 * beside her skills, each goal in one figure, her own answers folded, and what comes next, where reading is confirmed.
 */
export function ReviewLetter({ record }: { record: PerformanceReviewDto }) {
  const t = useTranslations("reviews.Letter");
  const locale = useLocale();
  const { reviewer } = names(record);
  const scale = record.ratingScale;
  const level = (value: number | null | undefined) => scale.findIndex((l) => l.value === value);
  const goals = record.items.filter((i) => i.kind === "Objective").sort((a, b) => gradeOf(b, "manager") - gradeOf(a, "manager"));
  const competencies = record.items.filter((i) => i.kind === "Competency");
  // Reviews released before goals were graded (D-38) carry no grade: their goals read without numbers.
  const graded = goals.some((g) => g.grade != null || g.managerGrade != null);
  const peers = (record.peers?.people ?? []).filter((p) => p.answers?.length);
  const download = useDownloadReviewPdf();

  // Her questions and his are separate lists; they sit side by side only where the same question was asked of both.
  const hers = record.questions.filter((q) => q.audience === "Person" && q.selfAnswer?.trim());
  const his = record.questions.filter((q) => q.audience === "Manager" && q.managerAnswer?.trim());
  const rows = hers.map((q) => ({ id: q.questionId, text: q.text, mine: q.selfAnswer!.trim(), his: his.find((m) => sameQuestion(m.text, q.text))?.managerAnswer?.trim() ?? null }));
  const paired = rows.some((row) => row.his);
  const words = his.filter((m) => !hers.some((q) => sameQuestion(m.text, q.text)));

  return (
    <div className="mx-auto grid max-w-[1180px] gap-6 pb-16 pt-1.5">
      <header className="flex items-center gap-4 pt-2">
        <PersonInitials name={record.reviewerDisplayName} id={record.reviewerEmployeeId} size="xl" />
        <div className="grid min-w-0 gap-1">
          <h1 className="type-display text-foreground">{record.reviewRoundName}</h1>
          <span className="text-[15px] text-muted-foreground">{t("from", { name: record.reviewerDisplayName, day: record.finalizedAt ? day(record.finalizedAt, locale) : "" })}</span>
        </div>
        {record.canDownloadPdf ? (
          <Button variant="outline" className="ms-auto max-sm:hidden"
            onClick={() => void download(record.id, `${record.reviewRoundName}.pdf`).catch((error) => reportPerformanceFailure(error, t("couldntDownload")))}>
            <Download aria-hidden className="size-4" />{t("download")}
          </Button>
        ) : null}
      </header>

      <ReviewResult record={record} />

      {words.length || competencies.length ? (
        <div className={cn("grid gap-6", words.length && competencies.length && "lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]")}>
          {words.length ? (
            <section className="rounded-surface bg-card p-7">
              <h2 className="mb-5 flex items-center gap-2.5 type-page-title text-[20px] text-foreground">
                <PersonInitials name={record.reviewerDisplayName} id={record.reviewerEmployeeId} size="md" />{t("words", { name: reviewer })}
              </h2>
              {/* Only the answers: the questions were written for the manager. One open quote mark hangs in the margin. */}
              <div className="relative grid gap-4 ps-10">
                <span aria-hidden className="absolute -top-1.5 start-0 font-editorial text-[68px] leading-none text-primary">“</span>
                {words.map((q) => (
                  <p key={q.questionId} dir="auto" className="type-narrative whitespace-pre-line text-[20px] leading-[1.55] text-foreground">{q.managerAnswer}</p>
                ))}
              </div>
            </section>
          ) : null}
          {competencies.length ? (
            <section className="rounded-surface bg-card p-7">
              <h2 className="mb-5 flex min-h-8 items-center type-page-title text-[20px] text-foreground">{t("howYouWorked")}</h2>
              <ul className="grid gap-5.5">
                {competencies.map((item) => {
                  const own = level(item.managerRating);
                  const self = level(item.selfRating);
                  return (
                    <li key={item.itemId}>
                      <span className="flex items-baseline justify-between gap-3 text-[15px] font-semibold text-foreground">
                        <span className="min-w-0">{item.title}</span>
                        <span className="shrink-0">{own >= 0 ? scale[own]!.label : "–"}</span>
                      </span>
                      <LevelBar at={own} levels={scale} className="mt-2 gap-[5px] [&>i]:h-[7px]" />
                      {self >= 0 && own >= 0 ? (
                        <p className="mt-2 text-sm text-foreground">
                          {self === own ? t("youSaidSame") : t(self < own ? "youSaidLess" : "youSaidLevel", { level: scale[self]!.label, name: reviewer })}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}

      {goals.length ? (
        <section aria-label={t("yourGoals")} className={cn("grid gap-6", goals.length === 2 || goals.length === 4 ? "sm:grid-cols-2" : goals.length > 2 && "sm:grid-cols-2 lg:grid-cols-3")}>
          {goals.map((goal) => <GoalResult key={goal.itemId} goal={goal} graded={graded} record={record} />)}
        </section>
      ) : null}

      {peers.length ? <PeerWords peers={peers} /> : null}

      {rows.length ? (
        <details className="group rounded-surface bg-card px-7">
          <summary className="flex min-h-[72px] cursor-pointer list-none items-center gap-2.5 type-page-title text-[20px] text-foreground [&::-webkit-details-marker]:hidden">
            <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="md" />
            {paired ? t("questionByQuestion") : t("yourWords")}
            <ChevronDown aria-hidden className="ms-auto size-5 transition-transform group-open:rotate-180" />
          </summary>
          <div className={cn("grid gap-3 pb-7", !paired && "sm:grid-cols-2")}>
            {rows.map((row) => (
              <div key={row.id} className="grid content-start gap-1.5 rounded-inset bg-inlay px-5 py-4">
                <span className="text-sm font-semibold text-foreground">{row.text}</span>
                <div className={cn("grid gap-x-8 gap-y-3", paired && "sm:grid-cols-2")}>
                  <Answer label={paired ? t("youSaid") : null}>{row.mine}</Answer>
                  {row.his ? <Answer label={reviewer}>{row.his}</Answer> : null}
                </div>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      <ReviewNext record={record} />
    </div>
  );
}

function Answer({ label, children }: { label: string | null; children: string }) {
  return (
    <div className="grid content-start gap-0.5">
      {label ? <span className="text-[13px] font-semibold text-foreground">{label}</span> : null}
      <p dir="auto" className="type-narrative whitespace-pre-line break-words text-foreground">{children}</p>
    </div>
  );
}

/** One goal: how far it got written large, its steps or its bar, and one line on what that means. */
function GoalResult({ goal, graded, record }: { goal: ReviewItemAssessmentDto; graded: boolean; record: PerformanceReviewDto }) {
  const t = useTranslations("reviews.Letter");
  const locale = useLocale();
  const measure = useMeasureWords();
  const { reviewer } = names(record);
  const history = useObjectiveProgress(goal.hasProgress ? record.cycleId : null, goal.itemId).data?.history;
  const grade = gradeOf(goal, "manager");
  const full = grade >= 1;
  const milestones = goal.measurement?.method === "WeightedMilestones" ? goal.measurement.milestones : [];
  const month = (iso: string) => new Intl.DateTimeFormat(formatLocale(locale), { month: "long" }).format(new Date(iso));
  const line = () => {
    const moves = [...(history ?? [])].filter((h) => h.deltaProgress !== 0).sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
    const last = moves[moves.length - 1];
    if (milestones.length && milestones.every((m) => m.isCompleted) && last) return t("milestonesSince", { count: milestones.length, month: month(last.recordedAt) });
    if (goal.measurement?.method !== "ManualPercentage") return measure(goal);
    if (!last) return null;
    if (last.resultingProgress >= 100) return t("reachedIn", { month: month(last.recordedAt) });
    const first = moves.find((h) => h.resultingProgress > 0);
    return first && first !== last && first.resultingProgress < last.resultingProgress
      ? t("upFrom", { value: Math.round(first.resultingProgress), month: month(first.recordedAt) }) : null;
  };
  const said = line();
  return (
    <article className="flex flex-col gap-3.5 rounded-surface bg-card p-7">
      <h2 dir="auto" className="type-page-title text-[20px] leading-[1.3] text-foreground sm:min-h-[2.6em]">{goal.title}</h2>
      {graded ? (
        <>
          <strong className={cn("type-moment leading-none", full ? "text-success" : "text-foreground")}>{gradeShare(grade)}</strong>
          {milestones.length ? (
            <span aria-hidden className="flex gap-[5px]">
              {milestones.map((m) => <i key={m.id} className={cn("h-[9px] min-w-3 rounded-full", m.isCompleted ? (full ? "bg-success" : "bg-foreground/60") : "bg-inlay")} style={{ flex: Math.max(1, m.weight) }} />)}
            </span>
          ) : (
            <span aria-hidden className="h-[9px] overflow-hidden rounded-full bg-inlay">
              <i className={cn("block h-full rounded-full", full ? "bg-success" : "bg-foreground/60")} style={{ width: `${Math.min(100, Math.round(grade * 100))}%` }} />
            </span>
          )}
          {said ? <p className="text-sm font-semibold text-balance text-foreground">{said}</p> : null}
        </>
      ) : null}
      {goal.managerGradeReason ? <p className="text-sm text-foreground">{t("gradeChanged", { name: reviewer, reason: goal.managerGradeReason })}</p> : null}
    </article>
  );
}

/** What the peers said: their faces, one quote, and the way to all of them. */
function PeerWords({ peers }: { peers: NonNullable<NonNullable<PerformanceReviewDto["peers"]>["people"]> }) {
  const t = useTranslations("reviews.Letter");
  const [all, setAll] = useState(false);
  const first = peers[0]!;
  const shown = all ? peers : [first];
  return (
    <section className="grid gap-3 rounded-surface bg-card p-7">
      <h2 className="type-section-title text-foreground">{t("fromYourPeers")}</h2>
      <span className="flex items-center -space-x-1.5 rtl:space-x-reverse">
        {peers.map((p) => <PersonInitials key={p.employeeId} name={p.displayName} id={p.employeeId} size="xs" />)}
      </span>
      {/* Each quote carries the face and name of who said it, as Karim's words carry his. */}
      {shown.map((peer) => (
        <div key={peer.employeeId} className="grid gap-2 rounded-inset bg-inlay px-4 py-3.5">
          <span className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
            <PersonInitials name={peer.displayName} id={peer.employeeId} size="xs" />{peer.displayName}
          </span>
          {(all ? peer.answers! : peer.answers!.slice(0, 1)).map((answer) => (
            <span key={answer.questionId} className="type-narrative text-[15.5px] leading-normal text-foreground">“{answer.text}”</span>
          ))}
        </div>
      ))}
      {peers.length > 1 || first.answers!.length > 1 ? (
        <button type="button" className="justify-self-start text-[13px] font-semibold text-primary-ink hover:underline" onClick={() => setAll((v) => !v)}>
          {all ? t("fewerAnswers") : t("allAnswers", { count: peers.length })}
        </button>
      ) : null}
    </section>
  );
}
