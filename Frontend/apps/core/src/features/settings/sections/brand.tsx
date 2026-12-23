"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { FusionSettingsSection } from "@repo/api";
import { Button, Input } from "@repo/ds";
import { OptionCards, Segmented } from "@repo/ds/choice";
import { BrandColorPicker } from "@repo/ds/brand";
import { SettingsPage, useSettingsSectionName } from "@repo/ds/shell";
import { BRAND_LANGUAGES, BrandLogoControl, useBrandStudio, type BrandScreen } from "@repo/auth/brand-studio";
import { useSaveFailure } from "../say";
import { PageFailure, tourStepDone } from "@repo/auth";
import { SETUP_SPOTS } from "@/features/guide/setup-tours";
import { BrandStudioSkeleton } from "../section-skeletons";

const SCREENS: BrandScreen[] = ["insights", "signin", "email", "welcome"];

/**
 * Settings › Brand (B-176, D-02; the preview became the editor in B-591): a short panel keeps what shows everywhere
 * (logo, colour, name, language) and the four screens; the screen picked fills the page, and every part of it the
 * company can make its own is outlined there. The brand itself is made in `useBrandStudio`, shared with the first-day
 * Home (B-780). Nothing changes for anyone until the save.
 */
export function BrandSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("auth.brandStudio");
  const failure = useSaveFailure();
  const title = useSettingsSectionName()(section);
  const editable = section.access === "manage";
  const studio = useBrandStudio({
    editable,
    onColor: () => tourStepDone(SETUP_SPOTS.brandColor),
    onLogo: () => tourStepDone(SETUP_SPOTS.brandLogo),
    onSaved: () => tourStepDone(SETUP_SPOTS.brandSave),
  });
  const { draft, view } = studio;
  const [screen, setScreen] = useState<BrandScreen>("insights");
  const [joining, setJoining] = useState(false);

  if (studio.summary.error && !studio.summary.data) {
    return (
      <SettingsPage title={title}>
        <PageFailure error={studio.summary.error} onRetry={() => void studio.summary.refetch()} headingLevel={2} />
      </SettingsPage>
    );
  }

  const show = (next: BrandScreen) => {
    studio.setActive(null);
    setScreen(next);
  };
  const eyebrow = "type-eyebrow text-muted-foreground";

  return (
    <SettingsPage
      title={title}
      lastChange={null}
      viewOnly={!editable}
      loading={!draft}
      skeleton={<BrandStudioSkeleton />}
      studio
      aside={
        editable && draft ? (
          <div className="flex items-center gap-3">
            {studio.dirty ? <span className="type-meta text-muted-foreground">{t("unsaved")}</span> : null}
            <Button type="button" variant="ghost" disabled={!studio.dirty || studio.saving} onClick={studio.discard}>
              {t("discard")}
            </Button>
            <Button pending={studio.saving} writes
              type="button"
              data-tour={SETUP_SPOTS.brandSave}
              disabled={!studio.dirty || studio.saving || !studio.nameValid || studio.photoMissing}
              onClick={() => void studio.submit()}
            >
              {studio.saving ? t("saving") : t("save")}
            </Button>
          </div>
        ) : null
      }
    >
      {draft && view ? (
        <>
          {studio.error ? (
            <p role="alert" className="-mt-4 type-body text-destructive">{failure(studio.error, t("notSaved"))}</p>
          ) : null}
          <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            <aside aria-label={t("customize")} className="grid gap-5 rounded-surface bg-card p-surface lg:sticky lg:top-bar-6">
              <BrandLogoControl studio={studio} tour={SETUP_SPOTS.brandLogo} />
              <div data-tour={SETUP_SPOTS.brandColor} className="grid gap-2">
                <p className={eyebrow}>{t("color")}</p>
                <BrandColorPicker value={draft.color} logoColors={studio.logoColors} onPick={studio.pickColor} disabled={!editable} />
              </div>
              <label className="grid gap-2">
                <span className={eyebrow}>{t("name")}</span>
                <Input value={draft.name} maxLength={100} disabled={!editable} aria-invalid={!studio.nameValid} onChange={(event) => studio.set({ name: event.target.value })} />
                {studio.nameValid ? null : <span className="type-meta text-destructive">{t("nameTooShort")}</span>}
              </label>
              <div className="grid gap-2">
                <p className={eyebrow}>{t("language")}</p>
                <Segmented
                  variant="field"
                  label={t("language")}
                  value={draft.language}
                  disabled={!editable}
                  fill
                  onChange={(language) => studio.set({ language })}
                  options={BRAND_LANGUAGES.map((language) => ({
                    value: language.value,
                    label: <span lang={language.value}>{language.label}</span>,
                  }))}
                />
              </div>
              <div className="grid gap-2.5">
                <p className={eyebrow}>{t("screens")}</p>
                <OptionCards
                  indicator={false}
                  label={t("screens")}
                  value={screen}
                  onChange={show}
                  columns={2}
                  className="grid-cols-2 gap-2"
                  options={SCREENS.map((kind) => ({
                    value: kind,
                    label: studio.screenName[kind],
                    preview: (
                      <span aria-hidden className="pointer-events-none block">
                        {studio.draw(kind)}
                      </span>
                    ),
                  }))}
                />
              </div>
            </aside>
            <section className="grid gap-3 rounded-surface bg-card p-3.5">
              {screen === "signin" ? (
                <Segmented
                  variant="field"
                  label={studio.screenName.signin}
                  value={joining ? "join" : "signin"}
                  onChange={(next) => {
                    studio.setActive(null);
                    setJoining(next === "join");
                  }}
                  options={[
                    { value: "signin", label: t("signInPage") },
                    { value: "join", label: t("joinPage") },
                  ]}
                />
              ) : null}
              {studio.draw(screen, { editors: studio.editorFor(screen, joining), joining })}
            </section>
          </div>
          {studio.files}
        </>
      ) : null}
    </SettingsPage>
  );
}
