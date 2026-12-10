"use client";

import { useCallback, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FusionSettingsSection, RatingScaleLevelDto } from "@repo/api";
import { useSettingsConflictSaver } from "@repo/api/query";
import { useStagedSettings } from "@repo/api/react";
import { cn } from "@repo/ds";
import { X } from "@repo/ds/icons";
import { formatDate } from "@repo/ds/lib/dates";
import { SettingsBlock, SettingsPage, SettingsSaveBar, StatusBadge, useSettingsSectionName } from "@repo/ds/shell";
import { PageFailure } from "@repo/auth";
import { useRatingScale } from "@/features/performance/api/use-performance";
import { Scale } from "@/features/performance/components/reviews/review-form";
import { useSaveRatingScale } from "../api";
import { useSaveFailure } from "../say";

/** Levels on screen; descriptions are kept as text, empty meaning none. */
type Levels = RatingScaleLevelDto[];

const MIN_LEVELS = 3;
const MAX_LEVELS = 7;

/** Levels are numbered by their place, from 1 (the server's rule). */
const renumber = (levels: Levels): Levels => levels.map((level, index) => ({ ...level, value: index + 1 }));

/**
 * Settings › Rating scale (B-691, explorer D): the levels as the words of the verdict, each one's meaning typed in
 * place, 3 to 7 of them; under them the pills a manager rates with and the result a person reads. Saving makes the
 * next version; reviews already started keep the version they began with.
 */
export function RatingScaleSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("settings.ratingScale");
  const locale = useLocale();
  const failure = useSaveFailure();
  const title = useSettingsSectionName()(section);
  const editable = section.access === "manage";
  const query = useRatingScale();
  const save = useSaveRatingScale();
  const saved = query.data?.levels;
  const version = query.data?.version ?? 0;
  const scaleVersion = query.data?.scaleVersion ?? 1;
  const versions = query.data?.versions ?? [];
  const { mutateAsync } = save;
  const persist = useCallback(
    (levels: Levels) =>
      mutateAsync({
        expectedVersion: version,
        levels: levels.map((level) => ({ ...level, label: level.label.trim(), description: level.description?.trim() || null })),
      }),
    [mutateAsync, version]
  );
  const staged = useStagedSettings(saved, persist, {
    onReload: () => void query.refetch(),
    leaveMessage: t("leave"),
  });
  const saver = useSettingsConflictSaver("performance", [section.id], staged.conflict);
  const levels = staged.draft;
  const [picked, setPicked] = useState<number | null>(null);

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
  const add = () => {
    staged.update((all) => renumber([...all, { value: all.length + 1, label: "", description: null }]));
    setPicked(count);
  };
  const remove = (index: number) => {
    staged.update((all) => renumber(all.filter((_, i) => i !== index)));
    setPicked(Math.max(0, Math.min(current, count - 2)));
  };

  const firstUse = versions.find((item) => item.number === scaleVersion)?.usedBy ?? [];
  const fusionDefault = scaleVersion === 1 && !section.lastChange;
  const note = fusionDefault ? (firstUse.length ? t("fusionDefaultUsed", { rounds: firstUse.join(", ") }) : t("fusionDefault")) : undefined;
  const level = levels?.[current];

  return (
    <SettingsPage title={title} lastChange={section.lastChange} note={note} viewOnly={!editable} loading={!levels} wide>
      {levels ? (
        <>
          <section aria-label={t("levels")} className="flex flex-col">
            <p className="mb-6 type-page-title italic text-muted-foreground">{t("opening")}</p>
            <ol className="flex flex-col">
              {levels.map((item, index) => {
                const on = index === current;
                return (
                  <li
                    key={index}
                    onClick={() => setPicked(index)}
                    onFocus={() => setPicked(index)}
                    className={cn(
                      "group/level flex cursor-pointer items-start border-b border-border pt-2.5 pb-3.5 transition-opacity",
                      on ? "opacity-100" : "opacity-50 hover:opacity-75"
                    )}
                  >
                    <span className="w-14 shrink-0 pt-4 type-label tabular-nums text-muted-foreground">
                      {String(item.value).padStart(2, "0")}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      {editable ? (
                        <>
                          <input
                            aria-label={t("levelName", { value: item.value })}
                            placeholder={t("namePlaceholder")}
                            value={item.label}
                            onChange={(event) => setLevel(index, { label: event.target.value })}
                            className={cn(
                              "w-full bg-transparent text-foreground outline-none placeholder:text-muted-foreground/60",
                              on ? "type-moment" : "type-display"
                            )}
                          />
                          <input
                            aria-label={t("levelDescription", { value: item.value })}
                            placeholder={t("meaningPlaceholder")}
                            value={item.description ?? ""}
                            onChange={(event) => setLevel(index, { description: event.target.value })}
                            className="w-full bg-transparent type-narrative italic text-muted-foreground outline-none placeholder:text-muted-foreground/60"
                          />
                        </>
                      ) : (
                        <>
                          <span className={cn("text-foreground", on ? "type-moment" : "type-display")}>{item.label}</span>
                          {item.description ? (
                            <span className="type-narrative italic text-muted-foreground">{item.description}</span>
                          ) : null}
                        </>
                      )}
                    </span>
                    {editable && count > MIN_LEVELS ? (
                      <button
                        type="button"
                        aria-label={t("remove", { label: item.label || item.value })}
                        onClick={(event) => {
                          event.stopPropagation();
                          remove(index);
                        }}
                        className="mt-2.5 grid size-11 shrink-0 place-items-center rounded-control text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover/level:opacity-100"
                      >
                        <X className="size-4.5" aria-hidden />
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ol>
            {editable && count < MAX_LEVELS ? (
              <button
                type="button"
                onClick={add}
                className="ms-14 mt-5 self-start rounded-control-sm type-page-title italic text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("add")}
              </button>
            ) : null}
          </section>

          <section aria-label={t("inReview")} className="flex flex-wrap items-start gap-14 border-t border-border pt-7">
            <div className="flex min-w-80 flex-[2] flex-col gap-3">
              <span className="type-eyebrow text-muted-foreground">{t("managerRating")}</span>
              <Scale levels={levels.map((item) => ({ ...item, label: item.label || t("unnamed") }))} value={level?.value ?? null}
                onPick={(value) => setPicked(value - 1)} label={t("managerRating")} />
            </div>
            <div className="flex min-w-80 flex-1 flex-col gap-2.5">
              <span className="type-eyebrow text-muted-foreground">{t("personReading")}</span>
              <span className="type-display text-foreground">{level?.label || t("unnamed")}</span>
            </div>
          </section>

          {versions.length > 1 ? (
            <SettingsBlock title={t("versions")} meta={versions.length}>
              <ul className="divide-y divide-border -mx-5 -mb-5 overflow-hidden border-t border-border">
                {versions.map((item) => (
                  <li key={item.number} className="flex flex-col gap-0.5 px-5 py-4">
                    <span className="flex items-center gap-2 type-subsection-title text-foreground">
                      {t("version", { version: item.number })}
                      {item.number === scaleVersion ? (
                        <StatusBadge tone="success" dot>
                          {t("current")}
                        </StatusBadge>
                      ) : null}
                    </span>
                    <span className="type-meta text-muted-foreground">
                      {t("since", { date: formatDate(item.createdAt, { year: "always", locale }) })}
                      {" · "}
                      {item.usedBy.length ? t("usedBy", { rounds: item.usedBy.join(", ") }) : t("notUsed")}
                    </span>
                  </li>
                ))}
              </ul>
            </SettingsBlock>
          ) : null}

          {editable && saved ? (
            <SettingsSaveBar
              changes={staged.changes}
              consequence={t("consequence", { version: scaleVersion + 1 })}
              saveLabel={t("save")}
              saving={staged.saving}
              error={failure(staged.error, t("notSaved"))}
              conflict={saver}
              conflictPending={staged.conflict && !saver}
              onDiscard={staged.discard}
              onSave={() => void staged.submit()}
              onReload={staged.reload}
            />
          ) : null}
        </>
      ) : null}
    </SettingsPage>
  );
}
