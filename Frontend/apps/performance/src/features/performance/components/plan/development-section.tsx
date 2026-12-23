"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "@repo/ds/toast";
import { MoreHorizontal, Pencil, Plus, Trash2, X } from "@repo/ds/icons";
import type { DevelopmentGoalDto, DevelopmentGoalInput, DevelopmentGoalStatus, DevelopmentPlanDto } from "@repo/api";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/ds/components/ui/alert-dialog";
import { Segmented } from "@repo/ds/choice";
import { Button } from "@repo/ds/components/ui/button";
import { DatePicker } from "@repo/ds/components/ui/date-picker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@repo/ds/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ds/components/ui/dropdown-menu";
import { Input } from "@repo/ds/components/ui/input";
import { Label } from "@repo/ds/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@repo/ds/components/ui/native-select";
import { EmptyPart, AsyncButton } from "@repo/ds/shell";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { cn } from "@repo/ds/lib/utils";
import { usePerformanceWords } from "@repo/performance-ui";
import { reportPerformanceFailure } from "@/features/performance/api/performance-failure";
import { useDevelopmentMutations, useDevelopmentPlan } from "../../api/use-performance";

import { GROWTH_HUES, GrowthPlant } from "./growth-plant";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";
import { PageFailure } from "@repo/auth";

const STATUSES: DevelopmentGoalStatus[] = ["NotStarted", "InProgress", "Done"];
const MAX_ACTIONS = 5;

/**
 * The plan's second section (D-34, S-08): up to five growth goals the employee and their reviewer keep
 * together, with no approval. Each goal reads like an objective card — title, competency, status, aimed-for
 * date, actions — and changes save at once. Open goals from the previous cycle are offered once here.
 */
export function DevelopmentSection({ cycleId, employeeId }: { cycleId: string; employeeId: string }) {
  const t = useTranslations("plan.DevelopmentSection");
  const query = useDevelopmentPlan(cycleId, employeeId);
  const plan = query.data;
  // A goal keeps its colour and its plant when the list reorders.
  const looks = (plan?.goals ?? []).map((goal) => goal.id).sort();
  const [composer, setComposer] = useState<{ goal?: DevelopmentGoalDto } | null>(null);
  // A notification's #development lands here once the section has loaded; the browser looked for it too early.
  const root = useRef<HTMLDivElement>(null);
  const ready = Boolean(plan);
  useEffect(() => {
    if (ready && window.location.hash === "#development") root.current?.scrollIntoView({ block: "start" });
  }, [ready]);

  return (
    <div id="development" ref={root} className="scroll-mt-6">
      <section aria-labelledby="development-title" className="grid gap-4 rounded-surface bg-card p-surface">
        <div className="flex min-h-control-sm items-center gap-3">
          <h2 id="development-title" className="type-page-title text-foreground">{t("development")}</h2>
          {/* The empty state carries the first Add itself; with an offer to bring goals over, Add sits here instead. */}
          {plan?.canEdit && plan.room > 0 && (plan.goals.length > 0 || plan.carryOver) ? (
            <Button writes size="sm" variant="ghost" className="ms-auto" onClick={() => setComposer({})}>
              <Plus className="size-4" data-icon="inline-start" /> {t("addGoal")}
            </Button>
          ) : null}
        </div>
        {query.isLoading ? (
          <Skeleton className="h-28 w-full rounded-inset" aria-label={t("loadingDevelopment")} />
        ) : query.error || !plan ? (
          <PageFailure error={query.error} onRetry={query.refetch} size="card" title={t("developmentUnavailable")} />
        ) : (
          <div className="grid gap-2">
            {plan.carryOver ? <CarryOverOffer plan={plan} cycleId={cycleId} employeeId={employeeId} /> : null}
            {plan.goals.length === 0 && plan.carryOver ? null : plan.goals.length === 0 ? (
              <EmptyPart
                title={t("noDevelopmentGoalsYet")}
                action={plan.canEdit ? (
                  <Button writes size="sm" onClick={() => setComposer({})}>
                    <Plus className="size-4" data-icon="inline-start" /> {t("addAGoal")}
                  </Button>
                ) : undefined}
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(320px,1fr))]">
                {plan.goals.map((goal) => (
                  <GoalCard key={goal.id} goal={goal} index={looks.indexOf(goal.id)} plan={plan} cycleId={cycleId} employeeId={employeeId} onEdit={() => setComposer({ goal })} />
                ))}
              </div>
            )}
          </div>
        )}
      </section>
      {composer && plan ? (
        <GoalComposer plan={plan} cycleId={cycleId} employeeId={employeeId} goal={composer.goal} onClose={() => setComposer(null)} />
      ) : null}
    </div>
  );
}

function toInput(goal: DevelopmentGoalDto, version: number, overrides: Partial<DevelopmentGoalInput> = {}): DevelopmentGoalInput {
  return {
    expectedVersion: version,
    title: goal.title,
    competencyId: goal.competencyId,
    actions: goal.actions,
    targetDate: goal.targetDate,
    status: goal.status,
    ...overrides,
  };
}

function GoalCard({ goal, index, plan, cycleId, employeeId, onEdit }: {
  goal: DevelopmentGoalDto;
  /** Which colour and which plant it wears. */
  index: number;
  plan: DevelopmentPlanDto;
  cycleId: string;
  employeeId: string;
  onEdit: () => void;
}) {
  const format = useFormat();
  const t = useTranslations("plan.GoalCard");
  const words = usePerformanceWords();
  const mutations = useDevelopmentMutations(cycleId, employeeId);
  const [removing, setRemoving] = useState(false);
  const editable = plan.canEdit && !goal.carriedToCycleName;
  const hue = GROWTH_HUES[index % GROWTH_HUES.length]!;
  const when = goal.carriedToCycleName ? t("carriedTo", { carriedToCycleName: goal.carriedToCycleName })
    : goal.targetDate && goal.status !== "Done" ? t("by", { targetDate: format.date(goal.targetDate) })
      : goal.carriedFromEarlierCycle ? t("fromLastCycle") : null;

  const setStatus = async (status: DevelopmentGoalStatus) => {
    try {
      await mutations.update.mutateAsync({ goalId: goal.id, input: toInput(goal, plan.version, { status }) });
    } catch (error) {
      reportPerformanceFailure(error, t("couldNotChangeTheGoals"));
    }
  };

  return (
    <div className={cn("grid grid-cols-[7.5rem_minmax(0,1fr)] overflow-hidden rounded-inset bg-inlay lg:grid-cols-[9rem_minmax(0,1fr)]", goal.carriedToCycleName && "opacity-75")}>
      <div className="relative min-h-52" style={{ background: `color-mix(in oklab, ${hue} 20%, var(--inlay))` }}>
        <GrowthPlant status={goal.status} kind={index} hue={hue} />
      </div>
      <div className="flex min-w-0 flex-col p-5">
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 type-section-title text-foreground">{goal.title}</p>
        {editable ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={t("moreFor", { title: goal.title })}>
                <MoreHorizontal className="size-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil className="size-4" aria-hidden /> {t("edit")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuRadioGroup value={goal.status} onValueChange={(value) => void setStatus(value as DevelopmentGoalStatus)}>
                {STATUSES.map((status) => (
                  <DropdownMenuRadioItem key={status} value={status}>{words.developmentStatus(status)}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(true)}>
                <Trash2 className="size-4" aria-hidden /> {t("remove")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
      {goal.competencyName || when ? (
        <p className="mt-1 type-body text-foreground/80">
          {goal.competencyName ? t.rich("builds", { name: goal.competencyName, b: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong> }) : null}
          {goal.competencyName && when ? ", " : null}
          {when && goal.competencyName && !goal.carriedToCycleName ? when.charAt(0).toLocaleLowerCase(format.locale) + when.slice(1) : when}
        </p>
      ) : null}
      {goal.actions.length > 0 ? (
        <ul className="my-4 grid gap-2 type-body text-foreground">
          {goal.actions.map((action, step) => (
            <li key={step} className="flex gap-2.5">
              <span aria-hidden className="mt-[0.45em] size-2 shrink-0 rounded-full" style={{ background: hue }} />
              <span className="min-w-0">{action}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-auto flex min-h-control-sm items-center justify-between gap-4 pt-2">
        <span className="type-control-strong text-foreground">{words.developmentStatus(goal.status)}</span>
        {editable && goal.status !== "Done" ? (
          <Button writes size="sm" variant="outline" pending={mutations.update.isLoading} onClick={() => void setStatus(goal.status === "NotStarted" ? "InProgress" : "Done")}>
            {goal.status === "NotStarted" ? t("start") : t("markDone")}
          </Button>
        ) : null}
      </div>

      </div>
      <AlertDialog open={removing} onOpenChange={(open) => { if (!mutations.remove.isLoading) setRemoving(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("removeThisGoal")}</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">{goal.title}</span> {t("leavesTheDevelopmentPlan")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutations.remove.isLoading}>{t("keepIt")}</AlertDialogCancel>
            <AsyncButton
              variant="destructive"
              pending={mutations.remove.isLoading}
              onClick={async () => {
                try {
                  await mutations.remove.mutateAsync({ goalId: goal.id, expectedVersion: plan.version });
                  setRemoving(false);
                } catch (error) {
                  reportPerformanceFailure(error, t("couldNotRemoveTheGoal"));
                }
              }}
            >
              {t("removeGoal")}
            </AsyncButton>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Open goals from the previous cycle, offered once: choose which to bring over, or dismiss the offer. */
function CarryOverOffer({ plan, cycleId, employeeId }: { plan: DevelopmentPlanDto; cycleId: string; employeeId: string }) {
  const t = useTranslations("plan.CarryOverOffer");
  const words = usePerformanceWords();
  const offer = plan.carryOver!;
  const mutations = useDevelopmentMutations(cycleId, employeeId);
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState<string[]>(offer.goals.slice(0, plan.room).map((g) => g.id));
  const count = offer.goals.length;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-inset bg-inlay px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="type-label text-foreground">{t("openGoal", { count })}{count === 1 ? "" : t("s")} {t("from", { fromCycleName: offer.fromCycleName })}</p>
        <p className="truncate type-meta text-muted-foreground">{offer.goals.map((goal) => goal.title).join(", ")}</p>
      </div>
      <Button writes
        variant="ghost"
        size="sm"
        disabled={mutations.dismiss.isLoading}
        onClick={async () => {
          try {
            await mutations.dismiss.mutateAsync(plan.version);
          } catch (error) {
            reportPerformanceFailure(error, t("couldNotDismissTheOffer"));
          }
        }}
      >
        {t("dismiss")}
      </Button>
      <Button size="sm" onClick={() => setChoosing(true)}>{t("bringOver")}</Button>

      <Dialog open={choosing} onOpenChange={(open) => { if (!mutations.carryOver.isLoading) setChoosing(open); }}>
        <DialogContent className="w-[min(32rem,calc(100vw-2rem))] max-w-none">
          <DialogHeader>
            <DialogTitle>{t("bringGoalsOverFrom", { fromCycleName: offer.fromCycleName })}</DialogTitle>
            <DialogDescription>{t("roomForMore", { room: plan.room })}</DialogDescription>
          </DialogHeader>
          <ul className="space-y-1.5">
            {offer.goals.map((goal) => {
              const on = chosen.includes(goal.id);
              const full = !on && chosen.length >= plan.room;
              return (
                <li key={goal.id}>
                  <label className={cn("flex items-center gap-3 rounded-control border px-3 py-2.5 type-body", on ? "border-primary" : "border-border", full && "opacity-50")}>
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={on}
                      disabled={full}
                      onChange={() => setChosen((ids) => (on ? ids.filter((id) => id !== goal.id) : [...ids, goal.id]))}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-foreground">{goal.title}</span>
                      <span className="block type-meta text-muted-foreground">{words.developmentStatus(goal.status)}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChoosing(false)} disabled={mutations.carryOver.isLoading}>{t("cancel")}</Button>
            <AsyncButton
              pending={mutations.carryOver.isLoading}
              disabled={chosen.length === 0}
              onClick={async () => {
                try {
                  await mutations.carryOver.mutateAsync({ goalIds: chosen, expectedVersion: plan.version });
                  toast.success(t("broughtOver", { count: chosen.length }));
                  setChoosing(false);
                } catch (error) {
                  reportPerformanceFailure(error, t("couldNotBringTheGoals"));
                }
              }}
            >
              {t("bringOver2", { length: chosen.length })}
            </AsyncButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Add or edit one goal: title, competency, actions, aimed-for date and status. */
function GoalComposer({ plan, cycleId, employeeId, goal, onClose }: {
  plan: DevelopmentPlanDto;
  cycleId: string;
  employeeId: string;
  goal?: DevelopmentGoalDto;
  onClose: () => void;
}) {
  const t = useTranslations("plan.GoalComposer");
  const words = usePerformanceWords();
  const mutations = useDevelopmentMutations(cycleId, employeeId);
  const [title, setTitle] = useState(goal?.title ?? "");
  const [competencyId, setCompetencyId] = useState(goal?.competencyId ?? "");
  const [actions, setActions] = useState<string[]>(goal?.actions.length ? goal.actions : [""]);
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? "");
  const [status, setStatus] = useState<DevelopmentGoalStatus>(goal?.status ?? "NotStarted");
  const saving = mutations.add.isLoading || mutations.update.isLoading;

  const save = async () => {
    const input: DevelopmentGoalInput = {
      expectedVersion: plan.version,
      title: title.trim(),
      competencyId: competencyId || null,
      actions: actions.map((a) => a.trim()).filter(Boolean),
      targetDate: targetDate || null,
      status,
    };
    try {
      if (goal) await mutations.update.mutateAsync({ goalId: goal.id, input });
      else await mutations.add.mutateAsync(input);
      onClose();
    } catch (error) {
      reportPerformanceFailure(error, t("couldNotSaveTheGoal"));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="w-[min(36rem,calc(100vw-2rem))] max-w-none">
        <DialogHeader>
          <DialogTitle>{goal ? t("editGoal") : t("addADevelopmentGoal")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="dg-title">{t("goal")}</Label>
            <Input id="dg-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} autoFocus />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dg-competency">{t("competency")} <span className="font-normal text-muted-foreground">{t("optional")}</span></Label>
              <NativeSelect id="dg-competency" value={competencyId} onChange={(e) => setCompetencyId(e.target.value)} className="w-full">
                <NativeSelectOption value="">{t("none")}</NativeSelectOption>
                {plan.competencyOptions.map((option) => (
                  <NativeSelectOption key={option.id} value={option.id}>{option.name}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dg-target">{t("by")} <span className="font-normal text-muted-foreground">{t("optional")}</span></Label>
              <DatePicker id="dg-target" value={targetDate} onChange={setTargetDate} />
            </div>
          </div>
          <fieldset className="space-y-1.5">
            <legend className="type-label text-foreground">{t("status")}</legend>
            <Segmented
              variant="field"
              fill
              label={t("status")}
              value={status}
              onChange={setStatus}
              options={STATUSES.map((value) => ({ value, label: words.developmentStatus(value) }))}
            />
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="type-label text-foreground">{t("actions")} <span className="font-normal text-muted-foreground">{t("optional")}</span></legend>
            {actions.map((action, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  aria-label={t("action", { value: index + 1 })}
                  value={action}
                  maxLength={200}
                  onChange={(e) => setActions((all) => all.map((a, i) => (i === index ? e.target.value : a)))}
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("removeAction", { value: index + 1 })}
                  onClick={() => setActions((all) => (all.length === 1 ? [""] : all.filter((_, i) => i !== index)))}
                >
                  <X className="size-4" aria-hidden />
                </Button>
              </div>
            ))}
            {actions.length < MAX_ACTIONS ? (
              <Button variant="ghost" size="sm" className="-ms-2" onClick={() => setActions((all) => [...all, ""])}>
                <Plus className="size-4" data-icon="inline-start" /> {t("addAnAction")}
              </Button>
            ) : null}
          </fieldset>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>{t("cancel")}</Button>
          <AsyncButton pending={saving} disabled={title.trim() === ""} onClick={save}>
            {goal ? t("saveGoal") : t("addGoal")}
          </AsyncButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
