"use client";

import { useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PageFailure } from "@repo/auth";
import { useSettingsConflictSaver, useSettingsSections } from "@repo/api/query";
import { useStagedSettings } from "@repo/api/react";
import type { FusionSettingsSection } from "@repo/api";
import { cn, Switch } from "@repo/ds";
import { AskFusionMark, Award, Lightbulb, PencilLine, Sparkles, Target, type IconComponent } from "@repo/ds/icons";
import { SettingsPage, SettingsSaveStatus, SettingsValue, useSettingsSectionName } from "@repo/ds/shell";
import { useOrganizationSettings, useUpdateOrganizationSettings } from "../api/use-tenant-settings";
import { usePerformanceAiSettings, useSavePerformanceAi, type PerformanceAiSwitches } from "../api/use-performance-ai";
import { useSaveFailure } from "../say";
import { AiSkeleton } from "../section-skeletons";

type AskDraft = { workingDays: number[]; country: string; assistantAnswers: boolean };

/** A titled card, as the other settings pages draw them. */
function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1 rounded-surface bg-card px-2 pb-2 pt-5">
      <h2 className="px-3 pb-3 type-section-title text-foreground">{title}</h2>
      <div className="px-3 pb-2">{children}</div>
    </section>
  );
}

function Toggle({ id, label, checked, editable, onChange }: {
  id: string;
  label: string;
  checked: boolean;
  editable: boolean;
  onChange: (value: boolean) => void;
}) {
  const t = useTranslations("settings.ai");
  return editable
    ? <Switch id={id} aria-label={label} checked={checked} onCheckedChange={onChange} />
    : <SettingsValue>{checked ? t("on") : t("off")}</SettingsValue>;
}

/** One AI feature in a tile: a small picture of it at work, its name and its switch; faded while off. */
function Feature({ id, name, icon: Icon, on, editable, onChange, children }: {
  id: string;
  name: string;
  icon: IconComponent;
  on: boolean;
  editable: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-inset bg-inlay p-4">
      <div aria-hidden className={cn("flex min-h-24 flex-col justify-center gap-2 rounded-nested bg-card p-3 transition-opacity", !on && "opacity-40")}>
        {children}
      </div>
      <div className="flex items-center gap-2.5">
        <Icon aria-hidden className={cn("size-[1.125rem] shrink-0 transition-colors", on ? "text-primary" : "text-muted-foreground")} />
        <label htmlFor={editable ? id : undefined} className="min-w-0 flex-1 type-label text-foreground">{name}</label>
        <Toggle id={id} label={name} checked={on} editable={editable} onChange={onChange} />
      </div>
    </div>
  );
}

/**
 * Settings › AI: everything AI does in Fusion, one switch each. Ask Fusion is Core HR's; the Performance features are
 * Performance's, read and saved through its own settings, and shown only to someone who can open them.
 */
export function AiSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("settings.ai");
  const title = useSettingsSectionName()(section);
  const failure = useSaveFailure();
  const editable = section.access === "manage";

  // Ask Fusion, saved with the company details.
  const org = useOrganizationSettings();
  const updateOrg = useUpdateOrganizationSettings();
  const askSaved = useMemo<AskDraft | undefined>(
    () => org.data ? { workingDays: org.data.workingDays, country: org.data.country, assistantAnswers: org.data.assistantAnswers } : undefined,
    [org.data]);
  const ask = useStagedSettings(askSaved,
    (next) => updateOrg.mutateAsync({ expectedVersion: org.data?.version ?? null, ...next }),
    { onReload: () => void org.refetch() });
  const saver = useSettingsConflictSaver("core", [section.id], ask.conflict);

  // Performance's features, when the person can open Performance settings.
  const performanceSections = useSettingsSections("performance");
  const performanceAccess = performanceSections.data?.find((item) => item.id === "planning")?.access;
  const perf = usePerformanceAiSettings(performanceAccess !== undefined);
  const savePerf = useSavePerformanceAi();
  const perfSaved = useMemo<PerformanceAiSwitches | undefined>(
    () => perf.data ? {
      aiGoalSuggestionsEnabled: perf.data.aiGoalSuggestionsEnabled,
      aiGoalCoachEnabled: perf.data.aiGoalCoachEnabled,
      aiReviewDraftsEnabled: perf.data.aiReviewDraftsEnabled,
      aiCompetencyDraftsEnabled: perf.data.aiCompetencyDraftsEnabled,
    } : undefined,
    [perf.data]);
  const performance = useStagedSettings(perfSaved,
    (switches) => perf.data ? savePerf.mutateAsync({ current: perf.data, switches }) : Promise.resolve(),
    { onReload: () => void perf.refetch() });
  const perfEditable = performanceAccess === "manage";

  if (org.error && !org.data) {
    return (
      <SettingsPage title={title}>
        <PageFailure error={org.error} onRetry={() => void org.refetch()} headingLevel={2} />
      </SettingsPage>
    );
  }

  const answers = ask.draft?.assistantAnswers;
  const p = performance.draft;
  const setPerf = (field: keyof PerformanceAiSwitches) => (value: boolean) => performance.update((d) => ({ ...d, [field]: value }));
  const showPerformance = performanceAccess !== undefined && !(perf.error && !perf.data);

  return (
    <SettingsPage title={title} lastChange={section.lastChange} viewOnly={!editable && !perfEditable}
      loading={answers === undefined || performanceSections.isLoading || (showPerformance && !p)} skeleton={<AiSkeleton />}>
      <div className="flex flex-col gap-4">
        {answers !== undefined ? (
          <Card title={t("askFusion")}>
            <div className={cn("flex min-h-16 items-center gap-3 rounded-inset px-4 transition-colors", answers ? "bg-primary/10" : "bg-inlay")}
              {...ask.saveOn}>
              <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity",
                !answers && "opacity-40")}>
                <AskFusionMark className="size-5" />
              </span>
              <label htmlFor={editable ? "ask-fusion" : undefined} className="min-w-0 flex-1 type-body text-foreground">
                {t(answers ? "askOn" : "askOff")}
              </label>
              <Toggle id="ask-fusion" label={t("askFusion")} checked={answers} editable={editable}
                onChange={(value) => ask.update((d) => ({ ...d, assistantAnswers: value }))} />
            </div>
          </Card>
        ) : null}

        {showPerformance && p ? (
          <Card title={t("performance")}>
            <div className="grid grid-cols-2 gap-2.5" {...performance.saveOn}>
              <Feature id="ai-goal-suggestions" name={t("starters")} icon={Target} on={p.aiGoalSuggestionsEnabled} editable={perfEditable}
                onChange={setPerf("aiGoalSuggestionsEnabled")}>
                {[t("starterOne"), t("starterTwo")].map((goal) => (
                  <span key={goal} className="flex items-center gap-2 rounded-control bg-inlay px-2.5 py-1.5 type-label text-foreground">
                    <Sparkles className="size-3.5 shrink-0 text-primary" />
                    <span className="truncate">{goal}</span>
                  </span>
                ))}
              </Feature>
              <Feature id="ai-goal-coach" name={t("coach")} icon={Lightbulb} on={p.aiGoalCoachEnabled} editable={perfEditable}
                onChange={setPerf("aiGoalCoachEnabled")}>
                <span className="type-label text-foreground line-through decoration-foreground/40">{t("coachBefore")}</span>
                <span className="flex items-center gap-2 type-label text-foreground">
                  <Sparkles className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate">{t("coachAfter")}</span>
                </span>
              </Feature>
              <Feature id="ai-review-drafts" name={t("drafts")} icon={PencilLine} on={p.aiReviewDraftsEnabled} editable={perfEditable}
                onChange={setPerf("aiReviewDraftsEnabled")}>
                {["w-full", "w-11/12", "w-3/5"].map((width) => (
                  <span key={width} className={cn("h-2 rounded-full bg-primary/25", width)} />
                ))}
              </Feature>
              <Feature id="ai-competency-drafts" name={t("expectations")} icon={Award} on={p.aiCompetencyDraftsEnabled} editable={perfEditable}
                onChange={setPerf("aiCompetencyDraftsEnabled")}>
                {[t("expectationOne"), t("expectationTwo")].map((line) => (
                  <span key={line} className="flex items-center gap-2 type-label text-foreground">
                    <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                    <span className="truncate">{line}</span>
                  </span>
                ))}
              </Feature>
            </div>
          </Card>
        ) : null}
      </div>

      {editable || perfEditable ? (
        <SettingsSaveStatus saving={ask.saving || performance.saving} savedCount={ask.savedCount + performance.savedCount}
          error={failure(ask.error ?? performance.error, t("notSaved"))} conflict={saver} conflictPending={ask.conflict && !saver}
          onRetry={ask.error ? ask.retry : performance.retry} onReload={ask.conflict ? ask.reload : performance.reload} />
      ) : null}
    </SettingsPage>
  );
}
