"use client";

import { useCallback, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  type CycleSettingsDto,
  type FusionSettingsSection,
  type MeasurementMethod,
  type OneOnOneCadence,
  type PlanAlignmentPolicy,
  type RatingScaleLevelDto,
} from "@repo/api";
import { useSettingsConflictSaver } from "@repo/api/query";
import { useStagedSettings, type StagedSettings } from "@repo/api/react";
import { cn, Input, Switch } from "@repo/ds";
import { OptionCards } from "@repo/ds/choice";
import { SettingsPage, SettingsSaveStatus, SettingsValue, useSettingsSectionName } from "@repo/ds/shell";
import { useRatingScale, useSettings } from "@/features/performance/api/use-performance";
import { useSaveCycleSettings, type CycleSettingsRequest } from "../api";
import { CYCLE_SETTINGS_SECTIONS } from "../performance-settings";
import { sectionShape } from "../section-skeletons";
import { useSaveFailure, useSettingsSay } from "../say";
import { PageFailure } from "@repo/auth";
import { ReviewQuestions, ReviewsCard } from "./review-questions";

type Draft = CycleSettingsDto;
type Update = StagedSettings<Draft>["update"];

/** Each method's words are `planning.measurement.<method>`. */
const MEASUREMENT: readonly MeasurementMethod[] = ["NumericTarget", "ManualPercentage", "WeightedMilestones"];

const ALIGNMENT: readonly PlanAlignmentPolicy[] = ["EveryObjectiveConnected", "AtLeastOneConnected", "Optional"];

const CADENCE: readonly OneOnOneCadence[] = ["Weekly", "EveryTwoWeeks", "Monthly"];

function toRequest(saved: Draft, draft: Draft): CycleSettingsRequest {
  const { nineBoxBands, ...rest } = draft;
  const bandsChanged = nineBoxBands.lowTop !== saved.nineBoxBands.lowTop || nineBoxBands.midTop !== saved.nineBoxBands.midTop;
  return {
    ...rest,
    expectedVersion: saved.version,
    ...(bandsChanged ? { nineBoxBands: { lowTop: nineBoxBands.lowTop, midTop: nineBoxBands.midTop } } : {}),
  };
}

/**
 * The frame every cycle-settings section shares: the saved values, edits that save as you go, "Saved", and the
 * conflict naming whoever saved one of the four sections first.
 */
function CycleSettingsSection({
  section,
  children,
}: {
  section: FusionSettingsSection;
  children: (draft: Draft, update: Update, editable: boolean) => ReactNode;
}) {
  const say = useSettingsSay();
  const leavePending = useTranslations("ds.settings")("leavePending");
  const failure = useSaveFailure();
  const title = useSettingsSectionName()(section);
  const editable = section.access === "manage";
  const query = useSettings();
  const save = useSaveCycleSettings();
  const saved = query.data;
  const { mutateAsync } = save;
  const persist = useCallback((draft: Draft) => mutateAsync(toRequest(saved!, draft)), [mutateAsync, saved]);
  const staged = useStagedSettings(saved, persist, {
    ignore: ["version", "custom"],
    onReload: () => void query.refetch(),
    leaveMessage: leavePending,
  });
  const saver = useSettingsConflictSaver("performance", CYCLE_SETTINGS_SECTIONS, staged.conflict);

  if (query.error && !saved) {
    return (
      <SettingsPage title={title}>
        <PageFailure error={query.error} onRetry={() => void query.refetch()} headingLevel={2} />
      </SettingsPage>
    );
  }

  const draft = staged.draft;
  return (
    <SettingsPage title={title} lastChange={section.lastChange} setUpAt={section.setUpAt} viewOnly={!editable} loading={!draft} {...sectionShape(section.id)}>
      {draft ? <div className="contents" {...staged.saveOn}>{children(draft, staged.update, editable)}</div> : null}
      {editable && saved && draft ? (
        <SettingsSaveStatus
          saving={staged.saving}
          savedCount={staged.savedCount}
          error={failure(staged.error, say("cycle.notSaved", { section: title }))}
          conflict={saver}
          conflictPending={staged.conflict && !saver}
          onRetry={staged.retry}
          onReload={staged.reload}
        />
      ) : null}
    </SettingsPage>
  );
}

function Toggle({ id, checked, editable, onChange }: { id: string; checked: boolean; editable: boolean; onChange: (value: boolean) => void }) {
  const t = useTranslations("settings");
  return editable ? <Switch id={id} checked={checked} onCheckedChange={onChange} /> : <SettingsValue>{checked ? t("on") : t("off")}</SettingsValue>;
}


/** How strong a nine-box cell reads: weakest at low performance and potential, strongest at the top right. */
const NINE_BOX_TONE = ["bg-primary/5", "bg-primary/10", "bg-primary/20", "bg-primary/30", "bg-primary/45"] as const;

/**
 * Where calibration splits the scale, drawn as the nine-box it feeds: performance runs along the bottom as the rating
 * levels, and the grid's two column lines are the splits. Drag a line (or focus it and use the arrow keys) to move it
 * between two levels; each column keeps at least one.
 */
function NineBoxBands({ levels, lowTop, midTop, editable, onChange }: {
  levels: RatingScaleLevelDto[];
  lowTop: number;
  midTop: number;
  editable: boolean;
  onChange: (lowTop: number, midTop: number) => void;
}) {
  const t = useTranslations("settings.reviews");
  const plot = useRef<HTMLDivElement>(null);
  const count = levels.length;
  // A split is how many levels sit before it: the low split is 1..mid-1, the high split low+1..count-1.
  const low = levels.findIndex((level) => level.value === lowTop) + 1;
  const mid = levels.findIndex((level) => level.value === midTop) + 1;
  const move = (which: "low" | "mid", to: number) => {
    const next = which === "low" ? Math.min(Math.max(to, 1), mid - 1) : Math.min(Math.max(to, low + 1), count - 1);
    if (next === (which === "low" ? low : mid)) return;
    const [l, m] = which === "low" ? [next, mid] : [low, next];
    onChange(levels[l - 1]!.value, levels[m - 1]!.value);
  };
  // The latest move, for a drag that started a render ago.
  const drag = useRef(move);
  drag.current = move;
  const at = (clientX: number) => {
    const box = plot.current!.getBoundingClientRect();
    const rtl = getComputedStyle(plot.current!).direction === "rtl";
    return Math.round(((rtl ? box.right - clientX : clientX - box.left) / box.width) * count);
  };
  const columns = [
    { key: "low", span: low },
    { key: "middle", span: mid - low },
    { key: "high", span: count - mid },
  ] as const;
  const track = { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` };
  const split = (which: "low" | "mid", value: number) => (
    <button type="button" role="slider" aria-label={t(which === "low" ? "lowSplit" : "highSplit")} aria-valuemin={1} aria-valuemax={count - 1}
      aria-valuenow={value} aria-valuetext={levels[value - 1]?.label}
      onPointerDown={(event) => {
        // The whole drag listens on the window, so the line follows the pointer wherever it goes until it's let go.
        event.preventDefault();
        event.currentTarget.focus();
        const follow = (e: PointerEvent) => drag.current?.(which, at(e.clientX));
        const stop = () => { window.removeEventListener("pointermove", follow); window.removeEventListener("pointerup", stop); };
        window.addEventListener("pointermove", follow);
        window.addEventListener("pointerup", stop);
      }}
      onKeyDown={(event) => {
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        move(which, value + (getComputedStyle(event.currentTarget).direction === "rtl" ? -step : step));
      }}
      style={{ insetInlineStart: `${(100 * value) / count}%` }}
      className="group/split absolute -inset-y-2 z-10 flex w-6 -translate-x-1/2 cursor-col-resize touch-none justify-center focus-visible:outline-none rtl:translate-x-1/2">
      <span className="w-1 rounded-full bg-foreground/25 transition-[background-color,width] group-hover/split:w-1.5 group-hover/split:bg-primary group-focus-visible/split:w-1.5 group-focus-visible/split:bg-primary group-active/split:bg-primary" />
    </button>
  );
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-3">
      {/* Potential climbs the side, as on every nine-box. */}
      <span className="self-center type-label text-foreground [writing-mode:vertical-rl] rotate-180">{t("potential")}</span>
      <div ref={plot} className="relative flex flex-col gap-2">
        {/* Each column named over its cells, so a moved line visibly moves a level between Low, Middle and High. */}
        <div className="grid gap-1.5" style={track}>
          {columns.map((column) => (
            <span key={column.key} className="text-center type-label text-foreground" style={{ gridColumn: `span ${column.span}` }}>{t(column.key)}</span>
          ))}
        </div>
        <div className="grid gap-1.5" style={track}>
          {[2, 1, 0].map((row) =>
            columns.map((column, col) => (
              <div key={`${row}-${column.key}`} className={cn("h-10 rounded-inset transition-colors", NINE_BOX_TONE[row + col])}
                style={{ gridColumn: `span ${column.span}` }} />
            ))
          )}
        </div>
        {editable && count >= 3 ? (
          <>
            {split("low", low)}
            {split("mid", mid)}
          </>
        ) : null}
      </div>
      {/* Performance along the bottom: the levels, each under its place, grouped by the column it lands in. */}
      <ol className="col-start-2 grid gap-1.5" style={track}>
        {levels.map((level, index) => {
          const column = index < low ? "low" : index < mid ? "middle" : "high";
          return (
            <li key={level.value} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
              <span className={cn("grid size-7 place-items-center rounded-full type-label tabular-nums transition-colors",
                column === "high" ? "bg-primary text-primary-foreground" : column === "middle" ? "bg-primary/25 text-foreground" : "bg-inlay text-foreground")}>
                {level.value}
              </span>
              <span className="type-label text-pretty text-foreground">{level.label}</span>
            </li>
          );
        })}
      </ol>
      <span className="col-start-2 justify-self-center type-label text-foreground">{t("performance")}</span>
    </div>
  );
}

/** One part a review can include or leave out: its name and its switch, in a tile. */
function Part({ id, label, checked, editable, onChange }: {
  id: string;
  label: string;
  checked: boolean;
  editable: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex min-h-16 min-w-0 items-center justify-between gap-3 rounded-inset bg-inlay px-4">
      <label htmlFor={editable ? id : undefined} className="min-w-0 type-body text-foreground">{label}</label>
      <Toggle id={id} checked={checked} editable={editable} onChange={onChange} />
    </div>
  );
}

/** One deadline in a tile: what is due, then its days and what they count from. */
function Deadline({ id, label, value, from, max = 60, editable, onChange }: {
  id: string;
  label: string;
  value: number;
  from: string;
  max?: number;
  editable: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-inset bg-inlay px-4 py-3">
      <label htmlFor={editable ? id : undefined} className="type-label text-foreground">{label}</label>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 type-body text-foreground">
        {editable ? (
          <Input id={id} type="number" inputMode="numeric" min={1} max={max} value={Number.isFinite(value) ? value : ""}
            onChange={(event) => onChange(event.target.valueAsNumber)} className="h-8 w-14 px-2 text-center font-semibold tabular-nums" />
        ) : (
          <span className="font-semibold tabular-nums">{value}</span>
        )}
        <span>{from}</span>
      </div>
    </div>
  );
}

/**
 * Settings › Reviews: the parts a review includes, its deadlines, the calibration bands while there is calibration,
 * and the questions it asks. The questions save one by one; the rest save together as the cycle settings.
 */
export function ReviewsSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("settings.reviews");
  const scale = useRatingScale();
  return (
    <CycleSettingsSection section={section}>
      {(draft, update, editable) => {
        const self = draft.defaultSelfAssessmentEnabled;
        const set = <K extends keyof Draft>(key: K) => (value: Draft[K]) => update((d) => ({ ...d, [key]: value }));
        return (
          <div className="flex flex-col gap-4">
            <ReviewsCard title={t("parts")}>
              <div className="grid grid-cols-3 gap-2.5 px-3">
                <Part id="include-self" label={t("selfAssessment")} checked={self} editable={editable} onChange={set("defaultSelfAssessmentEnabled")} />
                <Part id="include-calibration" label={t("calibration")} checked={draft.defaultCalibrationEnabled} editable={editable}
                  onChange={set("defaultCalibrationEnabled")} />
                <Part id="include-ratings" label={t("ratings")} checked={draft.defaultObjectiveRatingsEnabled} editable={editable}
                  onChange={set("defaultObjectiveRatingsEnabled")} />
              </div>
              <h3 className="px-3 pb-3 pt-7 type-section-title text-foreground">{t("deadlines")}</h3>
              <div className={cn("grid gap-2.5 px-3 pb-2", self ? "grid-cols-2" : "grid-cols-3")}>
                {self ? (
                  <Deadline id="due-self" label={t("selfAssessment")} value={draft.selfAssessmentDueDays} from={t("daysAfterLaunch")}
                    editable={editable} onChange={set("selfAssessmentDueDays")} />
                ) : null}
                <Deadline id="due-peer" label={t("peerInput")} value={draft.peerInputDueDays} from={t("daysAfterLaunch")}
                  editable={editable} onChange={set("peerInputDueDays")} />
                <Deadline id="due-manager" label={t("managerAssessment")} value={draft.managerAssessmentDueDays}
                  from={self ? t("daysAfterSelf") : t("daysAfterLaunch")} editable={editable} onChange={set("managerAssessmentDueDays")} />
                <Deadline id="due-ack" label={t("acknowledgement")} value={draft.acknowledgementReminderDays} from={t("daysAfterRelease")} max={30}
                  editable={editable} onChange={set("acknowledgementReminderDays")} />
              </div>
            </ReviewsCard>

            {draft.defaultCalibrationEnabled && scale.data ? (
              <ReviewsCard title={t("bands")}>
                <div className="px-3 pb-3">
                  <NineBoxBands levels={scale.data.levels} lowTop={draft.nineBoxBands.lowTop} midTop={draft.nineBoxBands.midTop} editable={editable}
                    onChange={(lowTop, midTop) => update((d) => ({ ...d, nineBoxBands: { ...d.nineBoxBands, lowTop, midTop } }))} />
                </div>
              </ReviewsCard>
            ) : null}

            <ReviewQuestions editable={editable} />
          </div>
        );
      }}
    </CycleSettingsSection>
  );
}

/** A small mark of how a goal measured each way reads: a number it climbs, a percentage, milestones done. */
function MeasureMark({ method }: { method: MeasurementMethod }) {
  if (method === "NumericTarget") return <span aria-hidden className="type-label tabular-nums text-foreground">12<span className="text-primary"> → </span>40</span>;
  if (method === "ManualPercentage")
    return <span aria-hidden className="flex h-1.5 w-12 overflow-hidden rounded-full bg-foreground/10"><span className="w-3/5 rounded-full bg-primary" /></span>;
  return (
    <span aria-hidden className="flex w-12 gap-1">
      {[true, true, false].map((done, index) => <span key={index} className={cn("h-1.5 flex-1 rounded-full", done ? "bg-primary" : "bg-foreground/10")} />)}
    </span>
  );
}

/** How many of three goals must link to a company goal: all, one, or none. */
function AlignmentMark({ policy }: { policy: PlanAlignmentPolicy }) {
  const linked = policy === "EveryObjectiveConnected" ? 3 : policy === "AtLeastOneConnected" ? 1 : 0;
  return (
    <span aria-hidden className="flex gap-1">
      {[0, 1, 2].map((goal) => <span key={goal} className={cn("size-2.5 rounded-full", goal < linked ? "bg-primary" : "bg-foreground/15")} />)}
    </span>
  );
}

/** Goals per plan in a tile: the fewest and the most, the most following the fewest up. */
function GoalsPerPlan({ min, max, editable, onChange }: {
  min: number;
  max: number;
  editable: boolean;
  onChange: (min: number, max: number) => void;
}) {
  const t = useTranslations("settings.planning");
  const field = "h-8 w-14 px-2 text-center font-semibold tabular-nums";
  const shown = (value: number) => (Number.isFinite(value) ? value : "");
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-inset bg-inlay px-4 py-3">
      <span id="goals-per-plan" className="type-label text-foreground">{t("goalsPerPlan")}</span>
      <div role="group" aria-labelledby="goals-per-plan" className="flex flex-wrap items-center gap-x-2 gap-y-1 type-body text-foreground">
        {editable ? (
          <Input aria-label={t("fewest")} type="number" inputMode="numeric" min={1} max={20} value={shown(min)} className={field}
            onChange={(event) => {
              const next = event.target.valueAsNumber;
              onChange(next, Number.isFinite(next) ? Math.max(next, max) : max);
            }} />
        ) : (
          <span className="font-semibold tabular-nums">{min}</span>
        )}
        <span>{t("to")}</span>
        {editable ? (
          <Input aria-label={t("most")} type="number" inputMode="numeric" min={Number.isFinite(min) ? min : 1} max={20} value={shown(max)} className={field}
            onChange={(event) => onChange(min, event.target.valueAsNumber)} />
        ) : (
          <span className="font-semibold tabular-nums">{max}</span>
        )}
        <span>{t("goals")}</span>
      </div>
    </div>
  );
}

/**
 * Settings › Planning: the rules a year's plans follow (how many goals, when they're due, how they connect to the
 * company's goals) and the measure a new goal starts with. A year keeps the rules it launched with.
 */
export function PlanningSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("settings.planning");
  return (
    <CycleSettingsSection section={section}>
      {(draft, update, editable) => (
        <>
          <ReviewsCard title={t("plans")}>
            <div className="grid grid-cols-2 gap-2.5 px-3 pb-2">
              <GoalsPerPlan min={draft.suggestedObjectiveCountMin} max={draft.suggestedObjectiveCountMax} editable={editable}
                onChange={(min, max) => update((d) => ({ ...d, suggestedObjectiveCountMin: min, suggestedObjectiveCountMax: max }))} />
              <Deadline id="plans-due" label={t("plansDue")} value={draft.planningDeadlineOffsetDays} from={t("daysAfterStart")} max={365}
                editable={editable} onChange={(value) => update((d) => ({ ...d, planningDeadlineOffsetDays: value }))} />
              <Deadline id="evidence-retention" label={t("keepFiles")} value={draft.evidenceRetentionMonths} from={t("afterClose")} max={120}
                editable={editable} onChange={(value) => update((d) => ({ ...d, evidenceRetentionMonths: value }))} />
            </div>
          </ReviewsCard>
          <ReviewsCard title={t("alignment")}>
            <div className="px-3 pb-2">
              <OptionCards columns={3} label={t("alignment")} value={draft.planAlignmentPolicy} disabled={!editable}
                options={ALIGNMENT.map((policy) => ({ value: policy, label: t(`alignments.${policy}`), icon: <AlignmentMark policy={policy} /> }))}
                onChange={(value) => update((d) => ({ ...d, planAlignmentPolicy: value }))} />
            </div>
          </ReviewsCard>
          <ReviewsCard title={t("oneOnOnes")}>
            <div className="px-3 pb-2">
              <OptionCards columns={3} label={t("oneOnOnes")} value={draft.defaultOneOnOneCadence} disabled={!editable}
                options={CADENCE.map((cadence) => ({ value: cadence, label: t(`cadence.${cadence}`) }))}
                onChange={(value) => update((d) => ({ ...d, defaultOneOnOneCadence: value }))} />
            </div>
          </ReviewsCard>
          <ReviewsCard title={t("measured")}>
            <div className="px-3 pb-2">
              <OptionCards columns={3} label={t("measured")} value={draft.defaultMeasurementMethod} disabled={!editable}
                options={MEASUREMENT.map((method) => ({ value: method, label: t(`measurement.${method}`), icon: <MeasureMark method={method} /> }))}
                onChange={(value) => update((d) => ({ ...d, defaultMeasurementMethod: value }))} />
            </div>
          </ReviewsCard>
        </>
      )}
    </CycleSettingsSection>
  );
}
