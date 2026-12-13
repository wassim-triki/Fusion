"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type {
  MeasurementInput,
  MeasurementMethod,
  YearSetupCandidateDto,
  YearSetupDto,
} from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@repo/ds/components/ui/dialog";
import { EntityPicker } from "@repo/ds/components/ui/entity-picker";
import { Label } from "@repo/ds/components/ui/label";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { Plus, X } from "@repo/ds/icons";
import { formatNumber } from "@repo/ds/lib/numbers";
import { usePhotos } from "@repo/api/query";
import { AvatarStack } from "@repo/performance-ui";
import { parseNumeric } from "../../lib";
import { MeasurementEditor } from "../measurement/measurement-editor";
import {
  emptyMilestone,
  milestoneWeightSum,
  toMilestoneInputs,
  type MilestoneRow,
} from "../measurement/milestone-editor";
import type { GoalRow } from "./year-launch";

export const MAX_GOALS = 5;
/** Each goal's colour, in the order written. */
export const GOAL_HUES = [
  "var(--identity-1)",
  "var(--identity-3)",
  "var(--identity-2)",
  "var(--identity-5)",
  "var(--identity-4)",
];

/**
 * The year's company goals (D-165): each a card with its owner, its target large in the goal's colour, the measure and
 * where it starts, and its title; an outlined card adds one. A year on, last year's goals come first, each kept or
 * dropped. Written in one composer: title, measure, owner. Under them, the teams that set their goal under these.
 */
export function YearGoals({
  setup,
  people,
  goals,
  onGoals,
  dropped,
  onToggle,
  startDate,
  endDate,
  disabled,
}: {
  setup: YearSetupDto;
  people: YearSetupCandidateDto[];
  goals: GoalRow[];
  onGoals: (goals: GoalRow[]) => void;
  dropped: string[];
  onToggle: (id: string) => void;
  startDate: string;
  endDate: string;
  disabled: boolean;
}) {
  const t = useTranslations("year.YearSetup");
  const nextKey = useRef(goals.reduce((max, g) => Math.max(max, g.key), 0) + 1);
  const [editing, setEditing] = useState<GoalRow | null>(null);
  const kept = setup.companyGoals.filter(
    (goal) => !dropped.includes(goal.id)
  ).length;
  const room = MAX_GOALS - goals.length;
  const owners = useMemo(
    () => new Map(people.map((p) => [p.employeeId, p])),
    [people]
  );
  const photos = usePhotos(
    goals.map((g) => owners.get(g.ownerEmployeeId)?.photoUrl)
  );
  const teams = useMemo(() => teamsOf(people), [people]);
  const headPhotos = usePhotos(teams.heads.slice(0, 14).map((h) => h.photoUrl));

  const save = (row: GoalRow) => {
    onGoals(
      goals.some((g) => g.key === row.key)
        ? goals.map((g) => (g.key === row.key ? row : g))
        : [...goals, row]
    );
    setEditing(null);
  };

  return (
    <div className="grid gap-[18px]">
      {setup.lastYearName ? (
        <section className="grid rounded-surface bg-card px-[26px] pb-3 pt-5">
          <div className="flex items-baseline gap-3 pb-2">
            <h2 className="type-section-title grow text-foreground">
              {t("goalsFrom", { name: setup.lastYearName })}
            </h2>
            <span className="type-control-strong tabular-nums text-foreground">
              {t("keptCount", { count: kept })}
            </span>
          </div>
          {setup.companyGoals.length === 0 ? (
            <span className="py-3 type-body text-foreground">
              {t("noCompanyGoals", { name: setup.lastYearName })}
            </span>
          ) : (
            setup.companyGoals.map((goal) => {
              const keep = !dropped.includes(goal.id);
              return (
                <div
                  key={goal.id}
                  className={cn(
                    "flex items-center gap-4 border-t border-border py-3",
                    !keep && "opacity-50"
                  )}
                >
                  <span className="grow type-narrative text-foreground">
                    {goal.title}
                  </span>
                  {goal.ownerName ? (
                    <span className="hidden items-center gap-2 type-control-strong text-foreground md:inline-flex">
                      <PersonAvatar name={goal.ownerName} size="xs" />
                      {goal.ownerName}
                    </span>
                  ) : null}
                  <Button
                    variant={keep ? "secondary" : "outline"}
                    className="min-w-24"
                    disabled={disabled}
                    // eslint-disable-next-line no-restricted-syntax -- one keep-or-drop per row, as drawn (D-165)
                    aria-pressed={keep}
                    onClick={() => onToggle(goal.id)}
                  >
                    {keep ? t("kept") : t("keepIt")}
                  </Button>
                </div>
              );
            })
          )}
          {setup.unfinishedGoals > 0 ? (
            <div className="flex items-center gap-3 border-t border-border py-3">
              <AvatarStack
                names={setup.unfinishedOwners.map((p) => p.name)}
                ids={setup.unfinishedOwners.map((p) => p.employeeId)}
                size="xs"
                max={4}
              />
              <span className="type-body text-foreground">
                <b className="font-semibold">
                  {t("unfinished", { count: setup.unfinishedGoals })}
                </b>
                {t("intoDrafts")}
              </span>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {goals.map((goal, index) => {
          const owner = owners.get(goal.ownerEmployeeId);
          return (
            <GoalCard
              key={goal.key}
              goal={goal}
              hue={GOAL_HUES[index % GOAL_HUES.length]!}
              disabled={disabled}
              ownerName={owner?.name ?? null}
              ownerPhoto={owner?.photoUrl ? photos.get(owner.photoUrl) : null}
              onOpen={() => setEditing(goal)}
              onRemove={() => onGoals(goals.filter((g) => g.key !== goal.key))}
            />
          );
        })}
        {room > 0 ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              setEditing({
                key: nextKey.current++,
                title: "",
                ownerEmployeeId: "",
                measurement: null,
              })
            }
            className="grid min-h-[220px] place-content-center justify-items-center gap-2 rounded-surface border-2 border-dashed border-border type-control-strong text-primary-ink transition-colors hover:bg-[color-mix(in_oklab,var(--primary)_8%,transparent)] disabled:opacity-50"
          >
            <Plus aria-hidden className="size-5" />
            {t("addCompanyGoal")}
            <span className="type-meta-strong tabular-nums text-foreground/60">
              {t("goalsLeft", { count: room })}
            </span>
          </button>
        ) : null}
      </div>

      {teams.count > 0 ? (
        <section className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-surface bg-card px-[26px] py-5">
          <span className="type-display tabular-nums text-foreground">
            {t("teamsCount", { count: teams.count })}
          </span>
          <span className="type-control-strong text-foreground">
            {t("teamsUnder")}
          </span>
          <span className="ms-auto flex items-center">
            {teams.heads.slice(0, 14).map((head, i) => (
              <span
                key={head.id}
                title={head.name}
                className={cn(
                  "rounded-full ring-2 ring-card",
                  i > 0 && "-ms-2"
                )}
              >
                <PersonAvatar
                  name={head.name}
                  photo={head.photoUrl ? headPhotos.get(head.photoUrl) : null}
                  size="sm"
                />
              </span>
            ))}
            {teams.heads.length > 14 ? (
              <span className="ms-2 type-control-strong tabular-nums text-foreground/70">
                +{teams.heads.length - 14}
              </span>
            ) : null}
          </span>
        </section>
      ) : null}

      {editing ? (
        <GoalComposer
          key={editing.key}
          goal={editing}
          yearName={setup.year.name}
          people={people}
          startDate={startDate}
          endDate={endDate}
          isNew={!goals.some((g) => g.key === editing.key)}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}

/** Teams in the year and the people who lead them: a team is a unit, its head whoever most of its people report to. */
function teamsOf(people: YearSetupCandidateDto[]) {
  const byId = new Map(people.map((p) => [p.employeeId, p]));
  const units = new Map<string, Map<string, number>>();
  for (const p of people) {
    if (!p.unitId || !p.managerId || p.managerId === p.employeeId) continue;
    const managers = units.get(p.unitId) ?? new Map<string, number>();
    managers.set(p.managerId, (managers.get(p.managerId) ?? 0) + 1);
    units.set(p.unitId, managers);
  }
  const heads = new Map<
    string,
    { id: string; name: string; photoUrl: string | null }
  >();
  for (const managers of units.values()) {
    const [id] = [...managers.entries()].sort((a, b) => b[1] - a[1])[0]!;
    const head = byId.get(id);
    if (head && !heads.has(id))
      heads.set(id, { id, name: head.name, photoUrl: head.photoUrl ?? null });
  }
  return { count: units.size, heads: [...heads.values()] };
}

/** A goal's figure and its measure in words: the target large, then what it counts and where it starts. */
export function useGoalFigure(measurement: MeasurementInput | null | undefined) {
  const t = useTranslations("year.YearSetup");
  const m = measurement ?? { method: "ManualPercentage" as MeasurementMethod };
  if (m.method === "NumericTarget") {
    const unit = (m.unit ?? "").trim();
    const percent =
      unit.startsWith("%") || unit.toLowerCase().startsWith("percent");
    const rest = percent
      ? unit.replace(/^(%|percent(\s*\(%\))?)\s*/i, "")
      : unit;
    return {
      figure: `${num(m.target)}${percent ? "%" : ""}`,
      line: rest
        ? t("figureFrom", {
            what: rest,
            from: `${num(m.baseline)}${percent ? "%" : ""}`,
          })
        : t("figureFromOnly", {
            from: `${num(m.baseline)}${percent ? "%" : ""}`,
          }),
      progress: m.target
        ? Math.max(0, Math.min(1, (m.baseline ?? 0) / m.target))
        : 0,
    };
  }
  if (m.method === "WeightedMilestones") {
    const count = m.milestones?.length ?? 0;
    return {
      figure: String(count),
      line: t("figureMilestones", { count }),
      progress: 0,
    };
  }
  return { figure: "100%", line: t("figureManual"), progress: 0 };
}

const num = (value: number | null | undefined) =>
  formatNumber(value ?? 0, { maximumFractionDigits: 2 });

function GoalCard({
  goal,
  hue,
  ownerName,
  ownerPhoto,
  disabled,
  onOpen,
  onRemove,
}: {
  goal: GoalRow;
  hue: string;
  ownerName: string | null;
  ownerPhoto: string | null | undefined;
  disabled: boolean;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations("year.YearSetup");
  const { figure, line, progress } = useGoalFigure(goal.measurement);
  return (
    <section className="group relative grid content-start gap-3 rounded-surface bg-card p-[22px]">
      <div className="flex items-center gap-2.5">
        {ownerName ? (
          <PersonAvatar name={ownerName} photo={ownerPhoto} size="sm" />
        ) : null}
        <span
          className={cn(
            "type-control-strong",
            ownerName ? "text-foreground" : "text-warning"
          )}
        >
          {ownerName ?? t("noOwnerYet")}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ms-auto opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
          disabled={disabled}
          aria-label={t("removeGoal")}
          onClick={onRemove}
        >
          <X aria-hidden className="size-4" />
        </Button>
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={onOpen}
        className="grid gap-3 text-start outline-none after:absolute after:inset-0 after:rounded-surface focus-visible:after:ring-2 focus-visible:after:ring-primary"
      >
        <span
          className="type-moment leading-none tabular-nums"
          style={{ color: hue }}
        >
          {figure}
        </span>
        <span className="-mt-1 type-control-strong text-foreground">
          {line}
        </span>
        <span className="h-1.5 overflow-hidden rounded-full bg-inlay">
          <span
            className="block h-full rounded-full"
            style={{
              width: `${Math.max(progress * 100, 3)}%`,
              background: hue,
            }}
          />
        </span>
        <span className="pt-2 type-narrative text-foreground">
          {goal.title}
        </span>
      </button>
    </section>
  );
}

/** One company goal written or changed: its title, how it's measured, who owns it. */
function GoalComposer({
  goal,
  yearName,
  people,
  startDate,
  endDate,
  isNew,
  onSave,
  onClose,
}: {
  goal: GoalRow;
  yearName: string;
  people: YearSetupCandidateDto[];
  startDate: string;
  endDate: string;
  isNew: boolean;
  onSave: (goal: GoalRow) => void;
  onClose: () => void;
}) {
  const t = useTranslations("year.YearSetup");
  const m = goal.measurement;
  const [title, setTitle] = useState(goal.title);
  const [owner, setOwner] = useState(goal.ownerEmployeeId);
  const [method, setMethod] = useState<MeasurementMethod | null>(
    m?.method ?? "NumericTarget"
  );
  const [baseline, setBaseline] = useState(
    m?.baseline != null ? String(m.baseline) : ""
  );
  const [target, setTarget] = useState(
    m?.target != null ? String(m.target) : ""
  );
  const [unit, setUnit] = useState(m?.unit ?? "");
  const [milestones, setMilestones] = useState<MilestoneRow[]>(() =>
    m?.milestones?.length
      ? m.milestones.map((x) => ({
          id: crypto.randomUUID(),
          title: x.title,
          weight: String(x.weight),
          dueDate: x.dueDate ?? "",
        }))
      : [emptyMilestone()]
  );
  const base = parseNumeric(baseline);
  const tgt = parseNumeric(target);
  const numericInvalid = base.invalid || tgt.invalid;
  const sameValue =
    base.num !== null && tgt.num !== null && base.num === tgt.num;
  const weights = milestoneWeightSum(milestones);
  const measured =
    method === "NumericTarget"
      ? base.num !== null && tgt.num !== null && !numericInvalid && !sameValue
      : method === "WeightedMilestones"
        ? weights === 100 && milestones.every((row) => row.title.trim())
        : method !== null;
  const ready = title.trim() !== "" && owner !== "" && measured;

  const measurement = (): MeasurementInput =>
    method === "NumericTarget"
      ? {
          method,
          baseline: base.num ?? 0,
          target: tgt.num ?? 0,
          unit: unit.trim(),
        }
      : method === "WeightedMilestones"
        ? { method, milestones: toMilestoneInputs(milestones) }
        : { method: "ManualPercentage" };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[92vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <div className="px-7 pb-2 pt-6 pe-14">
          <DialogTitle className="type-page-title">
            {t("goalFor", { name: yearName })}
          </DialogTitle>
        </div>
        <div className="grid flex-1 gap-6 overflow-y-auto px-7 py-4">
          <div className="grid gap-2">
            <Label htmlFor="company-goal-title">{t("theGoal")}</Label>
            <Textarea
              id="company-goal-title"
              value={title}
              rows={2}
              maxLength={300}
              autoFocus
              placeholder={t("goalTitle")}
              onChange={(e) => setTitle(e.target.value)}
              className="resize-none type-narrative [field-sizing:content]"
            />
          </div>
          <MeasurementEditor
            method={method}
            onMethodChange={setMethod}
            baseline={baseline}
            target={target}
            unit={unit}
            numericInvalid={numericInvalid}
            numericSameValue={sameValue}
            onBaseline={setBaseline}
            onTarget={setTarget}
            onUnit={setUnit}
            milestones={milestones}
            milestoneWeightSum={weights}
            onMilestonesChange={setMilestones}
            minDate={startDate}
            maxDate={endDate}
          />
          <div className="grid gap-2">
            <Label>{t("owner")}</Label>
            <OwnerPicker
              people={people}
              ownerId={owner}
              disabled={false}
              warn={false}
              onPick={setOwner}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 px-7 pb-6 pt-3">
          <Button variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button
            disabled={!ready}
            onClick={() =>
              onSave({
                ...goal,
                title: title.trim(),
                ownerEmployeeId: owner,
                measurement: measurement(),
              })
            }
          >
            {isNew ? t("addTo", { name: yearName }) : t("saveGoal")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function OwnerPicker({
  people,
  ownerId,
  disabled,
  warn,
  onPick,
}: {
  people: YearSetupCandidateDto[];
  ownerId: string;
  disabled: boolean;
  warn: boolean;
  onPick: (id: string) => void;
}) {
  const t = useTranslations("year.YearSetup");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const owner = people.find((p) => p.employeeId === ownerId) ?? null;
  const options = useMemo(() => {
    const q = search.trim().toLowerCase();
    return people
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .slice(0, 30)
      .map((p) => ({
        id: p.employeeId,
        title: p.name,
        description: p.jobTitle ?? undefined,
        media: <PersonAvatar name={p.name} size="xs" />,
      }));
  }, [people, search]);
  return (
    <EntityPicker
      selection={
        owner
          ? {
              title: owner.name,
              media: <PersonAvatar name={owner.name} size="xs" />,
            }
          : null
      }
      selectedId={owner?.employeeId ?? null}
      options={options}
      open={open}
      onOpenChange={setOpen}
      search={search}
      onSearchChange={setSearch}
      onSelect={(id) => {
        onPick(id);
        setOpen(false);
        setSearch("");
      }}
      disabled={disabled}
      label={owner ? t("ownerIs", { name: owner.name }) : t("chooseOwner")}
      placeholder={t("chooseOwner")}
      searchPlaceholder={t("find")}
      emptyLabel={t("noOwner")}
      triggerClassName={cn(
        "h-10 w-full max-w-[320px] rounded-control-sm",
        warn && "ring-1 ring-warning"
      )}
    />
  );
}
