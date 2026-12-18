"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { tourStepDone } from "@repo/auth";
import { useLocale, useTranslations } from "next-intl";
import type {
  EvidenceDto,
  EvidenceInput,
  MilestoneChangeInput,
  ObjectiveProgressDto,
  ObjectiveStatus,
  ProgressUpdateDto,
  SubmitProgressRequest,
} from "@repo/api";
import { cn } from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { Button } from "@repo/ds/components/ui/button";
import { Checkbox } from "@repo/ds/components/ui/checkbox";
import { Textarea } from "@repo/ds/components/ui/textarea";
import {
  ChevronDown,
  FileText,
  Link2,
  Minus,
  Paperclip,
  Plus,
  TrendingUp,
} from "@repo/ds/icons";
import { AsyncButton } from "@repo/ds/shell";
import { paceOn, STATUS_STROKE } from "@repo/performance-ui";
import { reportPerformanceFailure } from "../../api/performance-failure";
import {
  useEvidenceOpener,
  useObjectiveProgress,
  useProgressHistoryPager,
  useProgressMutations,
} from "../../api/use-performance";
import { EvidenceUploader } from "../progress/evidence-uploader";
import { dayMonth } from "../year/year-words";
import { valueIn } from "./goal-panel";
import { GOALS_SPOTS } from "../goals/goals-tour";
import { GoalState } from "./goal-state";
import type { ObjectiveRecord } from "./objective-record-model";

const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/** How it's going, read from the pace (D-63): within ten points of it on track, within twenty-five at risk, else off track. */
export function statusFromPace(
  progress: number,
  pace: number
): ObjectiveStatus {
  const behind = pace - progress;
  return behind <= 10 ? "OnTrack" : behind <= 25 ? "AtRisk" : "OffTrack";
}

/** The share of the way (0–100) a numeric value stands at, from baseline to target, whichever way it runs. */
export function shareOf(
  baseline: number,
  target: number,
  value: number
): number {
  return target === baseline
    ? 0
    : ((value - baseline) / (target - baseline)) * 100;
}

/** A change in points with one decimal and its sign: "+4.1", "−2", "0". */
export function signed(delta: number): string {
  const d = Math.round(delta * 10) / 10;
  return d > 0 ? `+${d}` : d < 0 ? `−${Math.abs(d)}` : "0";
}

/**
 * The goal's updates in the original drawer's form (D-108): a dotted timeline, newest first, each update's value with
 * its change and state, chips for its note and files, opening in place to the full note and evidence. Updating adds a
 * new entry on top, inside the drawer; saved with Undo.
 */
export function GoalUpdates({
  record,
  updating,
  onUpdatingChange,
}: {
  record: ObjectiveRecord;
  updating: boolean;
  onUpdatingChange: (updating: boolean) => void;
}) {
  const t = useTranslations("objective.GoalPanel");
  const progress = useObjectiveProgress(
    record.can.readProgressHistory ? record.ref.cycleId : null,
    record.can.readProgressHistory ? record.ref.objectiveId : null
  );
  if (!record.can.readProgressHistory) return null;

  if (!record.isExecuting) {
    return (
      <section className="grid gap-3">
        <div className="flex items-center gap-3">
          <h3 className="type-section-title text-foreground">{t("updates")}</h3>
          <span className="ms-auto type-meta text-muted-foreground">
            {t("onceApproved")}
          </span>
        </div>
        <div className="grid gap-4" aria-hidden>
          {[46, 60, 38].map((width) => (
            <div
              key={width}
              className="grid grid-cols-[14px_minmax(0,1fr)] items-start gap-3.5"
            >
              <span className="mt-1 size-3 rounded-full bg-muted-foreground/20" />
              <span
                className="mt-1 h-3 rounded-full bg-muted-foreground/15"
                style={{ width: `${width}%` }}
              />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!progress.data) return null;
  return (
    <Timeline
      record={record}
      progress={progress.data}
      updating={updating}
      onUpdatingChange={onUpdatingChange}
    />
  );
}

function Timeline({
  record,
  progress,
  updating,
  onUpdatingChange,
}: {
  record: ObjectiveRecord;
  progress: ObjectiveProgressDto;
  updating: boolean;
  onUpdatingChange: (updating: boolean) => void;
}) {
  const t = useTranslations("objective.GoalPanel");
  const locale = useLocale();
  const pager = useProgressHistoryPager(
    record.ref.cycleId,
    record.ref.objectiveId,
    progress.history,
    progress.historyNextCursor
  );
  const evidence = useEvidenceOpener(record.ref.cycleId);
  const state = useTranslations("objective.GoalState");
  const tour = useTranslations("goals.Tour");
  // The saved goal's figure, for the Goals tour's card: "7 of 12 findings", "2 of 3 milestones", "40%".
  const figureOf = (saved: ObjectiveProgressDto) =>
    saved.method === "WeightedMilestones"
      ? tour("milestones", { done: saved.milestones.filter((milestone) => milestone.isCompleted).length, count: saved.milestones.length })
      : saved.method === "NumericTarget" && saved.currentActual != null && saved.target != null
        ? tour("valueOf", { value: +saved.currentActual.toFixed(1), target: valueIn({ unit: saved.unit }, saved.target) })
        : `${Math.round(saved.currentPercentage ?? saved.derivedProgress)}%`;
  const [fresh, setFresh] = useState<string | null>(null);
  const history: ProgressUpdateDto[] = [...pager.items].sort((a, b) =>
    b.recordedAt.localeCompare(a.recordedAt)
  );
  const oldest = history[history.length - 1];
  return (
    <section className="grid gap-4">
      <div className="flex items-baseline gap-3">
        <h3 className="type-section-title text-foreground">{t("updates")}</h3>
        {oldest && !pager.hasMore ? (
          <span className="ms-auto type-meta text-muted-foreground">
            {t("updatesSince", {
              count: history.length,
              day: dayMonth(oldest.recordedAt, locale),
            })}
          </span>
        ) : null}
      </div>
      {updating && record.can.updateProgress ? (
        <NewUpdate
          key={progress.version}
          record={record}
          progress={progress}
          onClose={() => onUpdatingChange(false)}
          onSaved={(saved) => {
            tourStepDone(GOALS_SPOTS.update, {
              item: saved.title,
              signal: saved.currentStatus ? state(saved.currentStatus) : undefined,
              meta: figureOf(saved),
            });
            const newest = [...saved.history].sort((a, b) =>
              b.recordedAt.localeCompare(a.recordedAt)
            )[0];
            setFresh(newest?.id ?? null);
            onUpdatingChange(false);
          }}
        />
      ) : null}
      {history.length === 0 ? (
        updating ? null : (
          <p className="type-body text-muted-foreground">{t("noUpdatesYet")}</p>
        )
      ) : (
        <ol className="grid">
          {history.map((update) => (
            <Entry
              key={update.id}
              update={update}
              record={record}
              fresh={update.id === fresh}
              openingId={evidence.openingId}
              onOpenFile={(id) =>
                void evidence
                  .open(id)
                  .catch((error) =>
                    reportPerformanceFailure(error, t("couldntOpenEvidence"))
                  )
              }
            />
          ))}
        </ol>
      )}
      {pager.hasMore ? (
        <AsyncButton
          variant="ghost"
          size="sm"
          className="justify-self-start text-muted-foreground"
          pending={pager.loadingMore}
          onClick={() => void pager.loadMore()}
        >
          <ChevronDown aria-hidden className="size-3.5" />
          {t("olderUpdates")}
        </AsyncButton>
      ) : null}
    </section>
  );
}

/** One update: compact, opening in place to its full note and evidence when it carries any. */
function Entry({
  update,
  record,
  fresh,
  openingId,
  onOpenFile,
}: {
  update: ProgressUpdateDto;
  record: ObjectiveRecord;
  fresh: boolean;
  openingId: string | null;
  onOpenFile: (id: string) => void;
}) {
  const t = useTranslations("objective.GoalPanel");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const m = record.measurement;
  const files = update.evidence.filter((e) => e.kind === "File").length;
  const links = update.evidence.filter((e) => e.kind === "Link").length;
  const openable = update.evidence.filter(
    (e) => e.kind === "File" || e.kind === "Link"
  );
  const canOpen = Boolean(update.contextNote) || openable.length > 0;
  const isOpen = canOpen && open;
  const value =
    m?.method === "NumericTarget" && update.value != null
      ? valueIn(m, update.value)
      : `${+update.resultingProgress.toFixed(1)}%`;
  const delta = Math.round(update.deltaProgress * 10) / 10;
  const completed = update.milestoneChanges.filter((c) => c.completed);
  const reopened = update.milestoneChanges.filter((c) => !c.completed);
  // At risk or off track, the note is the reason and reads in full.
  const fullNote =
    isOpen || (update.status !== null && update.status !== "OnTrack");
  const tone = STATUS_STROKE[update.status ?? "none"];

  const body = (
    <>
      <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
        {dayMonth(update.recordedAt, locale)}
        {fresh ? `, ${t("justNow")}` : null}
        <span className="ms-auto flex items-center gap-1.5">
          {files ? (
            <Chip icon={<Paperclip aria-hidden className="size-3" />}>
              {t("files", { count: files })}
            </Chip>
          ) : null}
          {links ? (
            <Chip icon={<Link2 aria-hidden className="size-3" />}>
              {t("links", { count: links })}
            </Chip>
          ) : null}
          {update.contextNote && !isOpen ? (
            <Chip icon={<FileText aria-hidden className="size-3" />}>
              {t("note")}
            </Chip>
          ) : null}
          {canOpen ? (
            <ChevronDown
              aria-hidden
              className={cn(
                "size-4 text-muted-foreground transition-transform",
                isOpen && "rotate-180"
              )}
            />
          ) : null}
        </span>
      </span>
      <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <b
          className="text-2xl font-semibold tracking-[-0.01em] tabular-nums"
          style={{ color: tone }}
        >
          {value}
        </b>
        {update.kind !== "StatusOnly" ? (
          <span
            className={cn(
              "rounded-[7px] px-[7px] py-px text-[12.5px] font-semibold tabular-nums",
              delta > 0
                ? "bg-success/15 text-success"
                : delta < 0
                  ? "bg-destructive/15 text-destructive"
                  : "bg-inlay text-muted-foreground"
            )}
          >
            {signed(delta)}
          </span>
        ) : null}
        {update.status ? <GoalState status={update.status} /> : null}
        {update.isCorrection ? (
          <span className="type-meta text-muted-foreground">
            {t("correction")}
          </span>
        ) : null}
      </span>
      {completed.length ? (
        <span className="type-meta text-muted-foreground">
          {t("completed", {
            titles: completed.map((c) => c.title ?? "").join(", "),
          })}
        </span>
      ) : null}
      {reopened.length ? (
        <span className="type-meta text-muted-foreground">
          {t("reopened", {
            titles: reopened.map((c) => c.title ?? "").join(", "),
          })}
        </span>
      ) : null}
      {update.contextNote ? (
        <span
          className={cn(
            "text-[13.5px] leading-normal",
            fullNote ? "text-foreground" : "line-clamp-1 text-muted-foreground"
          )}
        >
          {update.contextNote}
        </span>
      ) : null}
    </>
  );

  return (
    <li
      className={cn(
        "group/e relative grid grid-cols-[14px_minmax(0,1fr)] gap-3.5 pb-[18px] last:pb-0",
        fresh && "animate-in fade-in-0 slide-in-from-top-1 duration-300"
      )}
    >
      <span
        aria-hidden
        className="absolute start-[6px] top-4 bottom-0 w-[1.5px] bg-border group-last/e:hidden"
      />
      <span
        aria-hidden
        className="relative z-10 mt-1 size-3 rounded-full ring-[3px] ring-popover"
        style={{ background: tone }}
      />
      <div className="grid min-w-0 gap-1.5">
        {canOpen ? (
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setOpen((v) => !v)}
            className="-mx-2.5 -mt-0.5 grid gap-1 rounded-[14px] px-2.5 pt-0.5 pb-1.5 text-start hover:bg-inlay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {body}
          </button>
        ) : (
          <div className="grid gap-1 pb-1.5">{body}</div>
        )}
        {isOpen && openable.length ? (
          <div className="grid gap-1.5">
            {openable.map((item) => (
              <EvidenceRow
                key={item.id}
                item={item}
                opening={openingId === item.id}
                onOpenFile={onOpenFile}
              />
            ))}
          </div>
        ) : null}
      </div>
    </li>
  );
}

function Chip({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex h-[22px] items-center gap-1 rounded-[8px] bg-inlay px-2 text-xs font-medium text-muted-foreground">
      {icon}
      {children}
    </span>
  );
}

/** A file by its name and size, a link by its label and host, each with Open. */
function EvidenceRow({
  item,
  opening,
  onOpenFile,
}: {
  item: EvidenceDto;
  opening: boolean;
  onOpenFile: (id: string) => void;
}) {
  const t = useTranslations("objective.GoalPanel");
  const isFile = item.kind === "File";
  const removed = item.isRemovedUnderRetention;
  const name = removed
    ? t("removedUnderRetention")
    : isFile
      ? (item.fileName ?? t("attachment"))
      : (item.fileName ?? hostname(item.url) ?? t("link"));
  const meta = isFile
    ? removed
      ? null
      : formatBytes(item.sizeBytes)
    : hostname(item.url);
  return (
    <div className="flex items-center gap-2.5 rounded-[12px] bg-inlay px-2.5 py-2 text-[13px]">
      {isFile ? (
        <Paperclip
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
      ) : (
        <Link2 aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      )}
      <span className="grid min-w-0 flex-1">
        <span className="truncate text-foreground">{name}</span>
        {meta ? (
          <small className="truncate text-xs text-muted-foreground">
            {meta}
          </small>
        ) : null}
      </span>
      {isFile && !removed && item.downloadPath ? (
        <AsyncButton
          size="sm"
          variant="outline"
          pending={opening}
          onClick={() => onOpenFile(item.id)}
        >
          {t("open")}
        </AsyncButton>
      ) : !isFile && item.url ? (
        <Button size="sm" variant="outline" asChild>
          <a href={item.url} target="_blank" rel="noreferrer noopener">
            {t("open")}
          </a>
        </Button>
      ) : null}
    </div>
  );
}

/**
 * The new entry on top of the updates (D-108): where it is now with a stepper, how it's going prefilled from the pace,
 * a note, a file or link. Saving shows a toast with undo, which records a correction back to where it was.
 */
function NewUpdate({
  record,
  progress,
  onClose,
  onSaved,
}: {
  record: ObjectiveRecord;
  progress: ObjectiveProgressDto;
  onClose: () => void;
  onSaved: (saved: ObjectiveProgressDto) => void;
}) {
  const t = useTranslations("objective.NewUpdate");
  const locale = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const { submit, uploadEvidence } = useProgressMutations(
    record.ref.cycleId,
    record.ref.objectiveId
  );
  const [evidence, setEvidence] = useState<EvidenceInput[]>([]);
  const today = todayIso();
  const pace = paceOn(record.startDate, record.endDate, today);
  const numeric =
    progress.method === "NumericTarget" &&
    progress.baseline != null &&
    progress.target != null;
  const milestones = progress.method === "WeightedMilestones";
  const m = record.measurement;

  const startValue = numeric
    ? (progress.currentActual ?? progress.baseline!)
    : (progress.currentPercentage ?? 0);
  const [text, setText] = useState(String(+startValue.toFixed(2)));
  const [done, setDone] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(progress.milestones.map((ms) => [ms.id, ms.isCompleted]))
  );
  const [note, setNote] = useState("");
  const value = Number(text.replace(",", "."));
  const valid = milestones || (text.trim() !== "" && !Number.isNaN(value));
  const share = milestones
    ? progress.milestones
        .filter((ms) => done[ms.id])
        .reduce((n, ms) => n + ms.weight, 0)
    : numeric
      ? shareOf(progress.baseline!, progress.target!, value)
      : value;
  const suggested = statusFromPace(valid ? share : 0, pace);
  const [status, setStatus] = useState<ObjectiveStatus | null>(null);
  const chosen = status ?? suggested;
  const last = [...progress.history].sort((a, b) =>
    b.recordedAt.localeCompare(a.recordedAt)
  )[0];
  const shown = (v: number) => (numeric ? valueIn(m, v) : `${+v.toFixed(1)}%`);
  const shouldBe = numeric
    ? progress.baseline! +
      ((progress.target! - progress.baseline!) * pace) / 100
    : pace;

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);

  const step = (by: number) => {
    if (Number.isNaN(value)) return;
    setText(String(+(value + by).toFixed(2)));
    setStatus(null);
  };

  const request = (): SubmitProgressRequest => ({
    expectedVersion: progress.version,
    status: chosen,
    contextNote: note.trim() || null,
    isCorrection: false,
    evidence: evidence.length > 0 ? evidence : null,
    ...(milestones
      ? {
          milestones: progress.milestones
            .filter((ms) => done[ms.id] !== ms.isCompleted)
            .map(
              (ms): MilestoneChangeInput => ({
                milestoneId: ms.id,
                completed: done[ms.id]!,
              })
            ),
        }
      : numeric
        ? { numericActual: value }
        : { percentage: value }),
  });

  // Undo is a correction back to where the goal stood before this update.
  const undoFrom = (saved: ObjectiveProgressDto): SubmitProgressRequest => ({
    expectedVersion: saved.version,
    status: progress.currentStatus ?? chosen,
    contextNote: null,
    isCorrection: true,
    ...(milestones
      ? {
          milestones: progress.milestones
            .filter((ms) => done[ms.id] !== ms.isCompleted)
            .map((ms) => ({ milestoneId: ms.id, completed: ms.isCompleted })),
        }
      : numeric
        ? { numericActual: progress.currentActual ?? progress.baseline! }
        : { percentage: progress.currentPercentage ?? 0 }),
  });

  const save = () =>
    submit
      .mutateAsync(request())
      .then((saved) => {
        onSaved(saved);
        toast.success(t("saved"), {
          action: {
            label: t("undo"),
            onClick: () =>
              void submit
                .mutateAsync(undoFrom(saved))
                .then(() => toast.success(t("undone")))
                .catch((error) =>
                  reportPerformanceFailure(error, t("couldntUndo"))
                ),
          },
        });
      })
      .catch((error) => reportPerformanceFailure(error, t("couldntSave")));

  return (
    <div
      ref={ref}
      className="grid gap-3 rounded-[20px] bg-inlay px-4 pt-3.5 pb-4 animate-in fade-in-0 slide-in-from-top-1 duration-300"
      role="group"
      aria-label={t("newUpdate")}
    >
      <span className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
        <TrendingUp aria-hidden className="size-4" />
        {t("newUpdate")}
        <span className="ms-auto font-medium text-muted-foreground">
          {dayMonth(today, locale)}
        </span>
      </span>
      {milestones ? (
        <fieldset className="grid gap-1.5">
          <legend className="sr-only">{t("milestones")}</legend>
          {progress.milestones.map((ms) => (
            <label
              key={ms.id}
              className="flex items-center gap-3 rounded-[14px] bg-card px-3 py-2.5"
            >
              <Checkbox
                checked={done[ms.id]}
                onCheckedChange={(next) => {
                  setDone((d) => ({ ...d, [ms.id]: next === true }));
                  setStatus(null);
                }}
              />
              <span className="flex-1 type-body">{ms.title}</span>
              <span className="type-meta tabular-nums text-muted-foreground">
                {ms.weight}%
                {ms.dueDate
                  ? `, ${t("due", { day: dayMonth(ms.dueDate, locale) })}`
                  : ""}
              </span>
            </label>
          ))}
        </fieldset>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-11 items-center gap-1 rounded-[14px] bg-card ps-3.5 pe-1.5 shadow-[inset_0_0_0_1px_var(--border)]">
            <input
              value={text}
              inputMode="decimal"
              aria-label={t("whereItIsNow")}
              aria-invalid={!valid}
              onChange={(e) => {
                setText(e.target.value);
                setStatus(null);
              }}
              className="w-16 bg-transparent text-[22px] font-semibold tabular-nums text-foreground outline-none"
            />
            <span className="text-muted-foreground">
              {numeric && !m?.unit?.trim().startsWith("%")
                ? (m?.unit?.trim() ?? "")
                : "%"}
            </span>
            <button
              type="button"
              aria-label={t("less")}
              onClick={() => step(-1)}
              className="grid size-[30px] place-items-center rounded-[9px] text-muted-foreground hover:bg-inlay hover:text-foreground"
            >
              <Minus aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              aria-label={t("more")}
              onClick={() => step(1)}
              className="grid size-[30px] place-items-center rounded-[9px] text-muted-foreground hover:bg-inlay hover:text-foreground"
            >
              <Plus aria-hidden className="size-4" />
            </button>
          </span>
          <span className="type-meta text-muted-foreground">
            {[
              last
                ? t("was", {
                    value: shown(
                      numeric && last.value != null
                        ? last.value
                        : numeric
                          ? startValue
                          : last.resultingProgress
                    ),
                    day: dayMonth(last.recordedAt, locale),
                  })
                : null,
              today < record.endDate
                ? t("shouldBeByNow", { value: shown(shouldBe) })
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
      )}
      <div className="grid gap-1.5">
        <span className="flex items-center gap-2.5 text-[12.5px] text-muted-foreground">
          {t("howItsGoing")}
          {status === null ? (
            <span className="text-muted-foreground/80">{t("fromThePace")}</span>
          ) : null}
        </span>
        <Segmented<ObjectiveStatus>
          variant="field"
          className="justify-self-start"
          label={t("howItsGoing")}
          value={chosen}
          onChange={setStatus}
          options={(["OnTrack", "AtRisk", "OffTrack"] as const).map((s) => ({
            value: s,
            label: <GoalState status={s} className="text-inherit" />,
          }))}
        />
      </div>
      <Textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        aria-label={
          chosen === "OnTrack" ? t("whatHappened") : t("whatsInTheWay")
        }
        placeholder={
          chosen === "OnTrack" ? t("whatHappened") : t("whatsInTheWay")
        }
        className="resize-none bg-card"
      />
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <EvidenceUploader
            items={evidence}
            onChange={setEvidence}
            upload={(file) => uploadEvidence.mutateAsync(file)}
          />
        </div>
        <Button size="sm" variant="ghost" onClick={onClose}>
          {t("cancel")}
        </Button>
        <AsyncButton
          size="sm"
          pending={submit.isLoading}
          disabled={!valid}
          onClick={() => void save()}
        >
          {t("save")}
        </AsyncButton>
      </div>
    </div>
  );
}

/** Human-readable byte size (KB/MB), or null when unknown. */
function formatBytes(bytes: number | null): string | null {
  if (bytes == null || bytes < 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

/** A link's bare host, for a compact label. */
function hostname(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
