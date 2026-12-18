"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import type { PerformanceReviewDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { Download, OneOnOnes } from "@repo/ds/icons";
import { AsyncButton, StateWord } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { useAcknowledge, useDownloadReviewPdf, useReviewActions } from "../../api/use-review-work";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { levelTone } from "../calibration/level-tone";
import { day, dayMonth } from "../year/year-words";
import { gradeOf, gradeShare, names, planGrade, useMeasureWords } from "./review-form";

const sameQuestion = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The released review, read like a letter (D-73, D-188): the overall level as the hero on its scale, the manager's words,
 * the questions answered side by side, and a column of goals and peers that stays in view. Acknowledged in place; Talk
 * it over in our 1:1 puts it on the next agenda (D-74).
 */
export function ReviewLetter({ record }: { record: PerformanceReviewDto }) {
  const t = useTranslations("reviews.Letter");
  const locale = useLocale();
  const words = useMeasureWords();
  const { reviewer } = names(record);
  const scale = record.ratingScale;
  const level = (value: number | null | undefined) => scale.findIndex((l) => l.value === value);
  const goals = record.items.filter((i) => i.kind === "Objective");
  const competencies = record.items.filter((i) => i.kind === "Competency");
  const finalGrade = (item: (typeof goals)[number]) => gradeOf(item, "manager");
  // Reviews released before goals were graded (D-38) carry no grade: their goals read without numbers.
  const graded = goals.some((g) => g.grade != null || g.managerGrade != null);
  const peers = (record.peers?.people ?? []).filter((p) => p.answers?.length);
  const lastYear = record.year?.lastResult?.label;
  const at = level(record.finalRating);
  const mine = level(record.selfAssessment?.overallRating);
  const download = useDownloadReviewPdf();

  // Her questions and his are separate lists; they sit side by side only where the same question was asked of both.
  const hers = record.questions.filter((q) => q.audience === "Person" && q.selfAnswer?.trim());
  const his = record.questions.filter((q) => q.audience === "Manager" && q.managerAnswer?.trim());
  const rows = hers.map((q) => ({ id: q.questionId, text: q.text, mine: q.selfAnswer!.trim(), his: his.find((m) => sameQuestion(m.text, q.text))?.managerAnswer?.trim() ?? null }));
  // Side by side only when at least one question was asked of both; otherwise her answers alone, full width.
  const paired = rows.some((row) => row.his);
  const summary = his.filter((m) => !hers.some((q) => sameQuestion(m.text, q.text)));

  return (
    <div className="mx-auto grid max-w-[1120px] gap-6 pb-16 pt-1.5">
      <div className="flex items-end gap-4 pt-2">
        <PersonInitials name={record.reviewerDisplayName} id={record.reviewerEmployeeId} size="xl" />
        <div className="grid gap-1">
          <h1 className="type-display text-foreground">{t("title", { round: record.reviewRoundName })}</h1>
          <span className="text-sm text-muted-foreground">{t("from", { name: record.reviewerDisplayName, day: record.finalizedAt ? day(record.finalizedAt, locale) : "" })}</span>
        </div>
        {record.canDownloadPdf ? (
          <Button variant="outline" size="sm" className="ms-auto"
            onClick={() => void download(record.id, `${record.reviewRoundName}.pdf`).catch((error) => reportPerformanceFailure(error, t("couldntDownload")))}>
            <Download aria-hidden className="size-4" />{t("download")}
          </Button>
        ) : null}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-6">
          <section className="grid gap-5 rounded-surface bg-card p-surface">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <span className="text-[13px] font-semibold text-muted-foreground">{t("overallFrom", { name: reviewer })}</span>
              {lastYear ? <span className="text-[13px] text-muted-foreground">{t("lastYear", { label: lastYear })}</span> : null}
            </div>
            <div className="flex items-center gap-3">
              <span className="type-narrative text-[44px] font-medium leading-none tracking-[-0.01em] text-foreground">{at >= 0 ? scale[at]!.label : "–"}</span>
            </div>
            <ol className="grid gap-x-1.5 gap-y-2" style={{ gridTemplateColumns: `repeat(${scale.length}, minmax(0, 1fr))` }}>
              {scale.map((l, i) => (
                <li key={l.value} aria-current={i === at ? "true" : undefined} className="grid content-start gap-2">
                  <span className="relative h-5">
                    {i === mine && mine !== at ? (
                      <span className="absolute bottom-1.5 start-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap text-xs font-semibold text-muted-foreground rtl:translate-x-1/2">
                        <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="xs" className="size-4 text-[8px]" />{t("youSaidLevel", { level: l.label })}
                      </span>
                    ) : null}
                  </span>
                  <i aria-hidden className={cn("h-2.5 rounded-full", i <= at ? levelTone(i, scale.length).dot : "bg-inlay",
                    i === mine && "ring-2 ring-foreground/60 ring-offset-2 ring-offset-card")} />
                  <span className={cn("text-center text-xs leading-tight", i === at ? "font-semibold text-foreground" : "text-muted-foreground")}>{l.label}</span>
                </li>
              ))}
            </ol>
            {mine >= 0 && mine === at ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="xs" className="size-4 text-[8px]" />{t("youSaidLevel", { level: scale[mine]!.label })}
              </span>
            ) : null}
          </section>

          {summary.length ? (
            <section className="grid gap-5 rounded-surface bg-card p-surface">
              <h2 className="flex items-center gap-2.5 type-section-title text-foreground">
                <PersonInitials name={record.reviewerDisplayName} id={record.reviewerEmployeeId} size="sm" />{t("words", { name: reviewer })}
              </h2>
              {/* Read as a letter: the questions were written for the manager ("What should they keep doing?"), so only the answers. */}
              {/* One open quote mark hangs in the margin: what follows is his voice, said to her. */}
              <div className="relative grid gap-5 ps-9">
                <span aria-hidden className="absolute -top-2 start-0 font-editorial text-[56px] leading-none text-primary/50">“</span>
                {summary.map((q) => (
                  <p key={q.questionId} className="type-narrative whitespace-pre-line text-[19px] leading-[1.6] text-foreground">{q.managerAnswer}</p>
                ))}
              </div>
            </section>
          ) : null}

          {rows.length ? (
            <section className="grid gap-1 rounded-surface bg-card p-surface">
              <h2 className="mb-3 flex items-center gap-2.5 type-section-title text-foreground">
                {paired ? null : <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="sm" />}
                {paired ? t("questionByQuestion") : t("yourWords")}
              </h2>
              {paired ? (
                <div className="grid grid-cols-2 gap-x-8 border-b border-border pb-2 text-[13px] font-semibold text-muted-foreground">
                  <span>{t("youSaid")}</span>
                  <span>{reviewer}</span>
                </div>
              ) : null}
              {!paired ? (
                // Her own notes, quieter than his letter: one small card per question, two abreast, read at a glance.
                <div className="grid gap-3 sm:grid-cols-2">
                  {rows.map((row) => (
                    <div key={row.id} className="grid content-start gap-2 rounded-inset bg-inlay px-5 py-4">
                      <span className="text-[13px] font-semibold text-foreground">{row.text}</span>
                      <p className="type-narrative whitespace-pre-line break-words text-[15.5px] leading-[1.55] text-foreground">{row.mine}</p>
                    </div>
                  ))}
                </div>
              ) : rows.map((row) => (
                <div key={row.id} className="grid gap-x-8 gap-y-2 border-t border-border py-4 first:border-t-0 sm:grid-cols-2">
                  <span className="text-sm font-semibold text-foreground sm:col-span-2">{row.text}</span>
                  <p className="type-narrative whitespace-pre-line break-words text-base leading-[1.6] text-foreground">{row.mine}</p>
                  {row.his ? <p className="type-narrative whitespace-pre-line break-words text-base leading-[1.6] text-foreground">{row.his}</p> : null}
                </div>
              ))}
            </section>
          ) : null}

          {competencies.length ? (
            <section className="grid gap-1 rounded-surface bg-card p-surface">
              <div className="mb-1.5 flex items-center gap-3">
                <h2 className="type-section-title text-foreground">{t("howYouWorked")}</h2>
                <span className="ms-auto flex items-center gap-[18px] text-[12.5px] text-muted-foreground">
                  <span className="inline-flex items-center gap-[7px]"><i aria-hidden className="inline-block h-1.5 w-4 rounded-full bg-primary/70" />{reviewer}</span>
                  <span className="inline-flex items-center gap-[7px]"><i aria-hidden className="inline-block h-1.5 w-4 rounded-full ring-[1.5px] ring-foreground/60 ring-offset-[1.5px] ring-offset-card" />{t("you")}</span>
                </span>
              </div>
              {competencies.map((item, index) => {
                const own = level(item.managerRating);
                const self = level(item.selfRating);
                return (
                  <div key={item.itemId} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 py-3", index > 0 && "border-t border-border")}>
                    <b className="min-w-[160px] flex-1 text-sm font-semibold text-foreground">{item.title}</b>
                    <span className="w-[110px] text-end text-[13px] text-foreground">{own >= 0 ? scale[own]!.label : "–"}</span>
                    <div className="ms-[18px] grid w-[264px] gap-[5px]" style={{ gridTemplateColumns: `repeat(${scale.length}, minmax(0, 1fr))` }} aria-hidden>
                      {scale.map((l, i) => (
                        <i key={l.value} className={cn("h-1.5 rounded-full", i <= own ? levelTone(i, scale.length).dot : "bg-inlay",
                          i === self && "ring-[1.5px] ring-foreground/60 ring-offset-[1.5px] ring-offset-card")} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          ) : null}

          <AcknowledgeBar record={record} />
        </div>

        <aside className="grid min-w-0 gap-6 lg:sticky lg:top-bar-0">
          {goals.length ? (
            <section className="grid gap-4 rounded-surface bg-card p-surface">
              <div className="flex items-baseline gap-3">
                <h2 className="type-section-title text-foreground">{t("yourGoals")}</h2>
                {graded ? <span className="ms-auto text-[17px] font-semibold tabular-nums text-foreground">{gradeShare(planGrade(goals, finalGrade))}</span> : null}
              </div>
              <ul className="grid gap-4">
                {goals.map((item) => {
                  const grade = finalGrade(item);
                  return (
                    <li key={item.itemId} className="grid gap-1.5">
                      <span className="type-narrative text-[15.5px] font-medium leading-snug text-foreground">{item.title}</span>
                      {graded ? (
                        <span className="flex items-center gap-3">
                          <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-inlay">
                            <i className={cn("block h-full rounded-full", grade >= 1 ? "bg-success" : grade < 0.5 ? "bg-warning" : "bg-[color-mix(in_oklab,var(--foreground)_55%,var(--muted))]")} style={{ width: `${Math.min(100, Math.round(grade * 100))}%` }} />
                          </span>
                          <span className="w-10 text-end text-sm font-semibold tabular-nums text-foreground" title={words(item)}>{gradeShare(grade)}</span>
                        </span>
                      ) : null}
                      {item.managerGradeReason ? <span className="text-[13px] text-muted-foreground">{t("gradeChanged", { name: reviewer, reason: item.managerGradeReason })}</span> : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {peers.length ? <PeerWords peers={peers} /> : null}
        </aside>
      </div>
    </div>
  );
}

/** What the peers said: their faces, one quote, and the way to all of them. */
function PeerWords({ peers }: { peers: NonNullable<NonNullable<PerformanceReviewDto["peers"]>["people"]> }) {
  const t = useTranslations("reviews.Letter");
  const [all, setAll] = useState(false);
  const first = peers[0]!;
  const shown = all ? peers : [first];
  return (
    <section className="grid gap-3 rounded-surface bg-card p-surface">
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

/**
 * Acknowledge in place, the bar staying at the foot of the viewport until it's done (D-74, D-188): the manager sees when
 * it's read; the person may ask to talk it over in the next 1:1, and leave a comment with it or after.
 */
function AcknowledgeBar({ record }: { record: PerformanceReviewDto }) {
  const t = useTranslations("reviews.Letter");
  const locale = useLocale();
  const acknowledge = useAcknowledge(record.id);
  const actions = useReviewActions(record.id);
  const { reviewer } = names(record);
  const [commenting, setCommenting] = useState(false);
  const [comment, setComment] = useState(record.acknowledgement?.comment ?? "");
  const talk = record.talkItOverAt ? (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-foreground"><OneOnOnes aria-hidden className="size-4" />{t("onAgenda", { day: day(record.talkItOverAt, locale) })}</span>
  ) : null;
  const talkButton = record.talkItOverAt ? null : (
    <AsyncButton variant="outline" pending={actions.talkItOver.isLoading}
      onClick={() => void actions.talkItOver.mutateAsync(undefined).then((r) => toast.success(t("onAgenda", { day: day(r.at, locale) })))
        .catch((error) => reportPerformanceFailure(error, t("couldntTalk", { name: reviewer })))}>
      <OneOnOnes aria-hidden className="size-4" />{t("talkItOver")}
    </AsyncButton>
  );

  if (!record.acknowledgement) {
    return (
      <div className="sticky bottom-4 z-[2] grid gap-3 rounded-surface bg-card py-4 pe-5 ps-6 shadow-[0_-10px_24px_-18px_oklch(0_0_0/0.6)]">
        {commenting ? (
          <Textarea aria-label={t("commentFor", { name: reviewer })} rows={3} maxLength={1000} autoFocus value={comment} onChange={(e) => setComment(e.target.value)} />
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-foreground">{t("seesWhenRead", { name: reviewer })}</span>
          {talk}
          <div className="ms-auto flex flex-wrap items-center gap-2">
            {talkButton}
            {!commenting ? <Button variant="outline" onClick={() => setCommenting(true)}>{t("addComment", { name: reviewer })}</Button> : null}
            {record.canAcknowledge ? (
              <AsyncButton pending={acknowledge.isLoading}
                onClick={() => void acknowledge.mutateAsync(comment.trim() || null).then(() => toast.success(t("acknowledged", { name: reviewer })))
                  .catch((error) => reportPerformanceFailure(error, t("couldntAcknowledge")))}>
                {t("acknowledge")}
              </AsyncButton>
            ) : null}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="grid gap-3 rounded-surface bg-card py-4 pe-5 ps-6 animate-in fade-in-0 slide-in-from-bottom-1">
      <div className="flex flex-wrap items-center gap-3">
        <StateWord tone="ok">{t("acknowledgedOn", { day: dayMonth(record.acknowledgement.at, locale) })}</StateWord>
        {talk}
        <div className="ms-auto flex items-center gap-2">
          {talkButton}
          {!commenting ? (
            <Button variant="outline" onClick={() => setCommenting(true)}>
              {record.acknowledgement.comment ? t("editComment") : t("addComment", { name: reviewer })}
            </Button>
          ) : null}
        </div>
      </div>
      {commenting ? (
        <div className="grid gap-2">
          <Textarea aria-label={t("commentFor", { name: reviewer })} rows={3} maxLength={1000} autoFocus value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCommenting(false)}>{t("cancel")}</Button>
            <AsyncButton pending={actions.comment.isLoading} disabled={!comment.trim()}
              onClick={() => void actions.comment.mutateAsync(comment.trim()).then(() => { setCommenting(false); toast.success(t("commentSent", { name: reviewer })); })
                .catch((error) => reportPerformanceFailure(error, t("couldntComment")))}>
              {t("send")}
            </AsyncButton>
          </div>
        </div>
      ) : record.acknowledgement.comment ? (
        // Her answer, in her voice: her face beside it, as on her own words above.
        <div className="flex items-start gap-2.5">
          <PersonInitials name={record.subjectDisplayName} id={record.subjectEmployeeId} size="sm" />
          <p className="type-narrative pt-0.5 text-[16px] leading-[1.5] text-foreground">“{record.acknowledgement.comment}”</p>
        </div>
      ) : null}
    </div>
  );
}
