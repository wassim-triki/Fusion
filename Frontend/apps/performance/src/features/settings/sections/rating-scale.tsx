"use client";

import { useCallback, useRef, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslations } from "next-intl";
import type { FusionSettingsSection, RatingScaleLevelDto } from "@repo/api";
import { useSettingsConflictSaver } from "@repo/api/query";
import { useStagedSettings } from "@repo/api/react";
import { cn } from "@repo/ds";
import { GripVertical, Plus, X } from "@repo/ds/icons";
import { SettingsPage, SettingsSaveStatus, useSettingsSectionName } from "@repo/ds/shell";
import { PageFailure } from "@repo/auth";
import { useRatingScale, useSettings } from "@/features/performance/api/use-performance";
import { Scale } from "@/features/performance/components/reviews/review-form";
import { useSaveRatingScale } from "../api";
import { useSaveFailure } from "../say";
import { sectionShape } from "../section-skeletons";

/** Levels on screen; descriptions are kept as text, empty meaning none. */
type Levels = RatingScaleLevelDto[];

const MIN_LEVELS = 3;
const MAX_LEVELS = 7;

/** Levels are numbered by their place, from 1 (the server's rule). */
const renumber = (levels: Levels): Levels => levels.map((level, index) => ({ ...level, value: index + 1 }));

/**
 * Calibration's nine-box splits the scale into low, middle and high (Settings › Reviews). The company's split while it
 * still fits the levels on screen, else the default one the server falls back to (`NineBoxBands`).
 */
function bandsFor(levels: Levels, saved?: { lowTop: number; midTop: number }) {
  const n = levels.length;
  const values = levels.map((level) => level.value);
  const fits = saved && values.includes(saved.lowTop) && values.includes(saved.midTop) && saved.lowTop < saved.midTop && saved.midTop < n;
  const low = fits ? saved.lowTop : Math.floor((n + 1) / 3);
  const middle = fits ? saved.midTop - saved.lowTop : Math.floor(n / 3);
  return { low, middle, high: n - low - middle };
}

/** The bands' tones, shared with Settings › Reviews' nine-box editor. */
const BAND_TEXT = { low: "text-warning", middle: "text-info", high: "text-success" } as const;
const BAND_CELL = { low: "bg-warning-subtle text-warning", middle: "bg-info-subtle text-info", high: "bg-success-subtle text-success" } as const;
const BAND_PICKED = { low: "bg-warning text-background", middle: "bg-info text-background", high: "bg-success text-background" } as const;

/**
 * Where each level lands in calibration: one tinted bar cut into the three bands, each band as wide as its levels but
 * never narrower than its name, the picked level filled.
 */
function CalibrationBands({ levels, current, saved }: { levels: Levels; current: number; saved?: { lowTop: number; midTop: number } }) {
  const t = useTranslations("settings.reviews");
  const bands = bandsFor(levels, saved);
  const spans = (["low", "middle", "high"] as const).filter((band) => bands[band] > 0);
  let start = 0;
  return (
    <div className="flex gap-1.5">
      {spans.map((band) => {
        const from = start;
        start += bands[band];
        return (
          <div key={band} className="flex min-w-fit flex-col gap-2" style={{ flex: `${bands[band]} 1 0%` }}>
            <span className={cn("whitespace-nowrap type-meta", BAND_TEXT[band])}>{t(band)}</span>
            <div className="flex gap-0.5 overflow-hidden rounded-control-sm">
              {levels.slice(from, from + bands[band]).map((level, offset) => (
                <span
                  key={level.value}
                  className={cn(
                    "grid h-9 min-w-0 flex-1 place-items-center type-label tabular-nums transition-colors",
                    from + offset === current ? BAND_PICKED[band] : BAND_CELL[band]
                  )}
                >
                  {level.value}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Settings › Rating scale (B-691, explorer D): the levels as the words of the verdict, each one's meaning typed in
 * place, 3 to 7 of them; under them the pills a manager rates with and the result a person reads. Saving makes the
 * next version once reviews rate on the current one; until then it saves in place.
 */
export function RatingScaleSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("settings.ratingScale");
  const failure = useSaveFailure();
  const title = useSettingsSectionName()(section);
  const editable = section.access === "manage";
  const query = useRatingScale();
  const cycleSettings = useSettings();
  const save = useSaveRatingScale();
  const saved = query.data?.levels;
  const version = query.data?.version ?? 0;
  const scaleVersion = query.data?.scaleVersion ?? 1;
  const { mutateAsync } = save;
  const leavePending = useTranslations("ds.settings")("leavePending");
  // Whether the last save started a new version: reviews already rating on the old one keep its words.
  const [newVersion, setNewVersion] = useState(false);
  const persist = useCallback(
    async (levels: Levels) => {
      const result = await mutateAsync({
        expectedVersion: version,
        levels: levels.map((level) => ({ ...level, label: level.label.trim(), description: level.description?.trim() || null })),
      });
      setNewVersion(result.scaleVersion !== scaleVersion);
      return result;
    },
    [mutateAsync, version, scaleVersion]
  );
  const staged = useStagedSettings(saved, persist, {
    onReload: () => void query.refetch(),
    leaveMessage: leavePending,
    // A level saves once it has a name of its own.
    ready: (draft) => draft.every((level) => level.label.trim()) && new Set(draft.map((level) => level.label.trim().toLowerCase())).size === draft.length,
  });
  const saver = useSettingsConflictSaver("performance", [section.id], staged.conflict);
  const levels = staged.draft;
  const [picked, setPicked] = useState<number | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  // Rows keep an id of their own while they move, so a dragged or inserted row stays the same row on screen.
  const nextId = useRef(0);
  const newId = () => `level-${nextId.current++}`;
  const [ids, setIds] = useState<string[]>([]);
  if (levels && ids.length !== levels.length) setIds(levels.map(newId));
  const sensors = useSensors(
    // A small threshold keeps a click on the number from starting a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  if (query.error && !query.data) {
    return (
      <SettingsPage title={title}>
        <PageFailure error={query.error} onRetry={() => void query.refetch()} headingLevel={2} />
      </SettingsPage>
    );
  }

  const count = levels?.length ?? 0;
  const current = Math.min(picked ?? Math.min(3, count - 1), count - 1);
  const setLevel = (index: number, change: Partial<RatingScaleLevelDto>) =>
    staged.update((all) => all.map((level, i) => (i === index ? { ...level, ...change } : level)));
  const addAfter = (index: number) => {
    const id = newId();
    staged.update((all) => renumber([...all.slice(0, index + 1), { value: 0, label: "", description: null }, ...all.slice(index + 1)]));
    setIds((all) => [...all.slice(0, index + 1), id, ...all.slice(index + 1)]);
    setPicked(index + 1);
    setAdded(id);
  };
  const remove = (index: number) => {
    staged.update((all) => renumber(all.filter((_, i) => i !== index)));
    setIds((all) => all.filter((_, i) => i !== index));
    setPicked(Math.max(0, Math.min(current, count - 2)));
  };
  const move = ({ active, over }: DragEndEvent) => {
    const from = ids.indexOf(String(active.id));
    const to = over ? ids.indexOf(String(over.id)) : -1;
    if (from === -1 || to === -1 || from === to) return;
    staged.update((all) => renumber(arrayMove(all, from, to)));
    setIds((all) => arrayMove(all, from, to));
    setPicked(to);
  };

  const level = levels?.[current];

  return (
    <SettingsPage title={title} lastChange={section.lastChange} viewOnly={!editable} loading={!levels} {...sectionShape("rating-scale")}>
      {levels ? (
        <div className="contents" {...staged.saveOn}>
          <section aria-label={t("levels")} className="flex flex-col">
            <p className="mb-5 type-page-title italic text-muted-foreground">{t("opening")}</p>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={move}>
              <SortableContext items={ids} strategy={verticalListSortingStrategy}>
                <ol className="-mx-5 flex flex-col gap-1">
                  {levels.map((item, index) => (
                    <LevelRow
                      key={ids[index] ?? index}
                      id={ids[index] ?? String(index)}
                      level={item}
                      on={index === current}
                      editable={editable}
                      justAdded={ids[index] === added}
                      canRemove={count > MIN_LEVELS}
                      canAdd={count < MAX_LEVELS}
                      onPick={() => setPicked(index)}
                      onChange={(change) => setLevel(index, change)}
                      onAddAfter={() => addAfter(index)}
                      onRemove={() => remove(index)}
                    />
                  ))}
                </ol>
              </SortableContext>
            </DndContext>
          </section>

          <section aria-label={t("inReview")} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex min-w-0 flex-col gap-4 rounded-surface bg-card p-6">
              <span className="type-subsection-title text-foreground">{t("managerRating")}</span>
              <Scale levels={levels.map((item) => ({ ...item, label: item.label || t("unnamed") }))} value={level?.value ?? null}
                onPick={(value) => setPicked(value - 1)} label={t("managerRating")} />
            </div>
            <div className="flex min-w-0 flex-col gap-4 rounded-surface bg-card p-6">
              <span className="type-subsection-title text-foreground">{t("inCalibration")}</span>
              <CalibrationBands levels={levels} current={current} saved={cycleSettings.data?.nineBoxBands} />
            </div>
          </section>

          {editable && saved ? (
            <SettingsSaveStatus
              saving={staged.saving}
              savedCount={staged.savedCount}
              savedNote={newVersion ? t("consequence") : null}
              error={failure(staged.error, t("notSaved"))}
              conflict={saver}
              conflictPending={staged.conflict && !saver}
              onRetry={staged.retry}
              onReload={staged.reload}
            />
          ) : null}
        </div>
      ) : null}
    </SettingsPage>
  );
}

/** Row actions: shown on the row's hover, or when one is focused. */
const ROW_ACTION =
  "grid size-11 shrink-0 place-items-center rounded-control text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover/level:opacity-100";

/** One level: its number doubles as the handle to drag it up or down; add a level after it, or remove it. */
function LevelRow({
  id,
  level,
  on,
  editable,
  justAdded,
  canRemove,
  canAdd,
  onPick,
  onChange,
  onAddAfter,
  onRemove,
}: {
  id: string;
  level: RatingScaleLevelDto;
  on: boolean;
  editable: boolean;
  justAdded: boolean;
  canRemove: boolean;
  canAdd: boolean;
  onPick: () => void;
  onChange: (change: Partial<RatingScaleLevelDto>) => void;
  onAddAfter: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations("settings.ratingScale");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !editable });
  const name = level.label || String(level.value);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onClick={onPick}
      onFocus={onPick}
      className={cn(
        "group/level flex cursor-pointer items-center gap-5 rounded-surface px-5 py-3.5 transition-colors",
        on ? "bg-card" : "hover:bg-card/60",
        isDragging && "relative z-10 bg-card shadow-overlay"
      )}
    >
      {editable ? (
        <button
          type="button"
          aria-label={t("move", { label: name })}
          {...attributes}
          {...listeners}
          className={cn(
            "group/grip grid size-10 shrink-0 cursor-grab touch-none place-items-center rounded-full type-label tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing",
            on ? "bg-primary text-primary-foreground" : "bg-inlay text-muted-foreground"
          )}
        >
          <span className="group-hover/level:hidden group-focus-visible/grip:hidden">{level.value}</span>
          <GripVertical className="hidden size-4.5 group-hover/level:block group-focus-visible/grip:block" aria-hidden />
        </button>
      ) : (
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full type-label tabular-nums transition-colors",
            on ? "bg-primary text-primary-foreground" : "bg-inlay text-muted-foreground"
          )}
        >
          {level.value}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        {editable ? (
          <>
            <input
              // A level just added waits for its name: the row mounts with the cursor in it.
              autoFocus={justAdded}
              aria-label={t("levelName", { value: level.value })}
              placeholder={t("namePlaceholder")}
              value={level.label}
              onChange={(event) => onChange({ label: event.target.value })}
              className="w-full bg-transparent type-display text-foreground outline-none placeholder:text-muted-foreground/60"
            />
            <input
              aria-label={t("levelDescription", { value: level.value })}
              placeholder={t("meaningPlaceholder")}
              value={level.description ?? ""}
              onChange={(event) => onChange({ description: event.target.value })}
              className="w-full bg-transparent type-body text-muted-foreground outline-none placeholder:text-muted-foreground/60"
            />
          </>
        ) : (
          <>
            <span className="type-display text-foreground">{level.label}</span>
            {level.description ? <span className="type-body text-muted-foreground">{level.description}</span> : null}
          </>
        )}
      </span>
      {editable ? (
        <span className="flex shrink-0 items-center">
          {canAdd ? (
            <button
              type="button"
              aria-label={t("addAfter", { label: name })}
              title={t("addAfter", { label: name })}
              onClick={(event) => {
                event.stopPropagation();
                onAddAfter();
              }}
              className={ROW_ACTION}
            >
              <Plus className="size-4.5" aria-hidden />
            </button>
          ) : null}
          {canRemove ? (
            <button
              type="button"
              aria-label={t("remove", { label: name })}
              title={t("remove", { label: name })}
              onClick={(event) => {
                event.stopPropagation();
                onRemove();
              }}
              className={ROW_ACTION}
            >
              <X className="size-4.5" aria-hidden />
            </button>
          ) : null}
        </span>
      ) : null}
    </li>
  );
}
