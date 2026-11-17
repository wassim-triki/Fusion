"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Crosshair, Mail, Lock, Home, Palette, Pencil, ScrollText, Upload } from "@repo/ds/icons";
import {
  createCompanyBrandApi,
  createCompanyHomeApi,
  createPlatformApiClient,
  fusionNavigationQueryKeys,
  type CompanyLanguage,
  type FusionSettingsSection,
  type FusionTenantSummaryDto,
} from "@repo/api";
import { useTenantSummary, useWelcomeMessage } from "@repo/api/query";
import { useStagedSettings } from "@repo/api/react";
import { Button, Input, Textarea } from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { FUSION_COLORS, applyCompanyColor, isBrandColor, readableText } from "@repo/ds/brand";
import { cn } from "@repo/ds/lib/utils";
import { SettingsPage, useSettingsSectionName } from "@repo/ds/shell";
import { EmailPreview, HomePreview, SignInPreview, WelcomePreview, type BrandDraftView, type PartEditors } from "../brand/brand-previews";
import { LOGO_TYPES, LogoDialog, type LogoSource } from "../brand/logo-dialog";
import { storedLogoColors } from "../brand/prepare-logo";
import { useSaveFailure } from "../say";
import { PageFailure, tourStepDone, useAuth } from "@repo/auth";
import { SETUP_SPOTS } from "@/features/guide/setup-tours";
import { BrandStudioSkeleton } from "../section-skeletons";

export const LANGUAGES: { value: CompanyLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "ar", label: "العربية" },
];

/** The studio's draft: what one save sends. `logo` is the saved address, a new PNG data URL, or null (none). */
interface BrandDraft {
  name: string;
  color: string | null;
  language: CompanyLanguage;
  logo: string | null;
  welcomeLine: string;
  /** The welcome message every joiner opens on (B-516); Core HR keeps it. */
  message: string;
}

type PreviewKind = "home" | "welcome" | "signin" | "email";

/** As long as the welcome message may be (Core HR's limit). */
const MESSAGE_MAX = 600;

function toDraft(summary: FusionTenantSummaryDto, message: string): BrandDraft {
  const language = summary.language === "fr" || summary.language === "ar" ? summary.language : "en";
  return {
    name: summary.name,
    color: summary.brandColor ?? null,
    language,
    logo: summary.logoUrl ?? null,
    welcomeLine: summary.welcomeLine ?? "",
    message,
  };
}

function Swatch({
  color,
  label,
  selected,
  disabled,
  onSelect,
}: {
  color: string;
  label: string;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      // eslint-disable-next-line no-restricted-syntax -- Brand swatches carry their own colour meaning (DESIGN.md choices exception).
      aria-pressed={selected}
      title={label}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "grid size-9 place-items-center rounded-full outline-none ring-offset-2 ring-offset-background transition-shadow focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
        selected && "ring-2 ring-foreground",
      )}
      style={{ background: color, color: readableText(color).text }}
    >
      {selected ? <Check aria-hidden className="size-4" /> : null}
    </button>
  );
}

/**
 * Settings › Brand (B-176, D-02; redrawn by D-143): the preview is the page. Home, sign-in or the invitation email
 * fills the page with sample content in the company's brand; you click the logo, the name, the welcome line or the
 * colour where it shows and change it there. Welcome shows the welcome every joiner opens on, with the message HR
 * writes (B-516). Nothing changes for anyone until the save: the brand goes to Identity and the message to Core HR,
 * each checking the same permission the section shows.
 */
export function BrandSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("settings.brand");
  const failure = useSaveFailure();
  const title = useSettingsSectionName()(section);
  const editable = section.access === "manage";
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const summary = useTenantSummary();
  const welcome = useWelcomeMessage();
  // Without its message the rest of Brand still works; the message just can't be written until it loads.
  const messageRead = welcome.data !== undefined;
  const saved = useMemo(
    () => (summary.data && (messageRead || welcome.error) ? toDraft(summary.data, welcome.data?.text ?? "") : undefined),
    [summary.data, messageRead, welcome.data, welcome.error],
  );
  const api = useMemo(() => createCompanyBrandApi(createPlatformApiClient()), []);
  const homeApi = useMemo(() => createCompanyHomeApi(createPlatformApiClient()), []);

  const staged = useStagedSettings<BrandDraft>(
    saved,
    async (draft) => {
      const logoChanged = draft.logo !== saved?.logo;
      const brandChanged = logoChanged || draft.name !== saved?.name || draft.color !== saved?.color
        || draft.language !== saved?.language || draft.welcomeLine !== saved?.welcomeLine;
      if (brandChanged) {
        const result = await api.save({
          name: draft.name.trim(),
          color: draft.color,
          language: draft.language,
          logo: !logoChanged ? "keep" : draft.logo ? "replace" : "remove",
          logoPng: logoChanged ? draft.logo : null,
          welcomeLine: draft.welcomeLine.trim() || null,
        });
        queryClient.setQueryData(fusionNavigationQueryKeys.tenant(result.tenantId), result);
        await queryClient.invalidateQueries({ queryKey: fusionNavigationQueryKeys.tenant(result.tenantId) });
        applyCompanyColor(result.brandColor ?? null);
      }
      if (draft.message.trim() !== (saved?.message ?? "")) {
        await homeApi.saveWelcomeMessage(draft.message.trim());
        await welcome.refetch();
      }
      tourStepDone(SETUP_SPOTS.brandSave);
    },
    { leaveMessage: t("leave"), onReload: () => void summary.refetch() },
  );
  const draft = staged.draft;

  const [preview, setPreview] = useState<PreviewKind>("home");
  const [logoColors, setLogoColors] = useState<string[]>([]);
  const [placing, setPlacing] = useState<LogoSource | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // The saved logo's colours, so "From your logo" is there before anything is uploaded.
  const savedLogo = saved?.logo ?? null;
  useEffect(() => {
    if (!savedLogo) return;
    let current = true;
    void storedLogoColors(savedLogo).then((colors) => current && setLogoColors(colors));
    return () => {
      current = false;
    };
  }, [savedLogo]);

  if (summary.error && !summary.data) {
    return (
      <SettingsPage title={title}>
        <PageFailure error={summary.error} onRetry={() => void summary.refetch()} headingLevel={2} />
      </SettingsPage>
    );
  }

  const set = (change: Partial<BrandDraft>) => staged.update((current) => ({ ...current, ...change }));
  // A colour picked is the setup tour's colour step done (B-514).
  const pick = (color: string | null) => {
    set({ color });
    tourStepDone(SETUP_SPOTS.brandColor);
  };

  // The message is from whoever saved it; once changed, from whoever will save it.
  const messageAuthor = draft && draft.message.trim() === saved?.message && welcome.data?.authorName ? welcome.data.authorName : user?.fullName ?? "";
  const view: BrandDraftView | null = draft
    ? {
        name: draft.name,
        color: draft.color,
        language: draft.language,
        logoSrc: draft.logo,
        welcomeLine: draft.welcomeLine.trim() || null,
        message: draft.message,
        messageAuthor,
      }
    : null;
  const languageName = LANGUAGES.find((language) => language.value === draft?.language)?.label ?? "";
  const nameValid = (draft?.name.trim().length ?? 0) >= 2;
  const anyColor = draft?.color && !FUSION_COLORS.includes(draft.color as never) && !logoColors.includes(draft.color)
    ? draft.color
    : null;
  const swatches = draft ? (
    <div className="grid gap-3">
      {logoColors.length > 0 && draft.logo ? (
        <div className="grid gap-2">
          <p className="type-meta text-primary-ink">{t("fromLogo")}</p>
          <div className="flex flex-wrap gap-2">
            {logoColors.map((color) => (
              <Swatch key={color} color={color} label={color} selected={draft.color === color} disabled={!editable} onSelect={() => pick(color)} />
            ))}
          </div>
        </div>
      ) : null}
      <div className="grid gap-2">
        <p className="type-meta text-muted-foreground">{t("fusion")}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Swatch color="#f4c414" label={t("fusionAmber")} selected={draft.color === null} disabled={!editable} onSelect={() => pick(null)} />
          {FUSION_COLORS.map((color) => (
            <Swatch key={color} color={color} label={color} selected={draft.color === color} disabled={!editable} onSelect={() => pick(color)} />
          ))}
          <label
            title={t("anyColor")}
            className={cn(
              "relative grid size-9 cursor-pointer place-items-center rounded-full bg-[conic-gradient(from_0deg,#e5484d,#f5b800,#46a758,#0ea5a5,#3e63dd,#8e4ec6,#e5484d)] ring-offset-2 ring-offset-background focus-within:ring-2 focus-within:ring-ring",
              anyColor && "ring-2 ring-foreground",
            )}
          >
            <Palette aria-hidden className="size-4 text-white" />
            <input
              type="color"
              aria-label={t("anyColor")}
              value={draft.color ?? "#7c4dcc"}
              onChange={(event) => isBrandColor(event.target.value) && pick(event.target.value.toLowerCase())}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </div>
      </div>
    </div>
  ) : null;
  const nameField = draft ? (
    <div className="grid gap-2">
      <label htmlFor="brand-name" className="type-label">{t("name")}</label>
      <Input id="brand-name" value={draft.name} maxLength={100} aria-invalid={!nameValid} onChange={(event) => set({ name: event.target.value })} />
      {nameValid ? null : <p className="type-meta text-destructive">{t("nameTooShort")}</p>}
    </div>
  ) : null;
  const welcomeField = draft ? (
    <div className="grid gap-2">
      <label htmlFor="brand-welcome" className="type-label">{t("welcomeLine")}</label>
      <Input
        id="brand-welcome"
        value={draft.welcomeLine}
        maxLength={160}
        placeholder={t("welcomeLinePlaceholder")}
        onChange={(event) => set({ welcomeLine: event.target.value })}
      />
      <p className="type-meta text-muted-foreground">{t("welcomeLineHint")}</p>
    </div>
  ) : null;
  const editors: PartEditors | undefined =
    editable && draft
      ? {
          logo: {
            label: t("logo"),
            content: (
              <div className="grid gap-3">
                <p className="type-label">{t("logo")}</p>
                <div className="flex flex-wrap gap-2">
                  {draft.logo ? (
                    <Button type="button" variant="outline" size="sm" onClick={() => setPlacing({ src: draft.logo! })}>
                      <Crosshair />
                      {t("placeIt")}
                    </Button>
                  ) : null}
                  <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                    <Upload />
                    {draft.logo ? t("replace") : t("upload")}
                  </Button>
                  {draft.logo ? (
                    <Button type="button" variant="ghost" size="sm" onClick={() => set({ logo: null })}>
                      {t("remove")}
                    </Button>
                  ) : null}
                </div>
                <p className="type-meta text-muted-foreground">{t("logoHint")}</p>
              </div>
            ),
          },
          name: { label: t("name"), content: <>{nameField}{welcomeField}</> },
          welcome: { label: t("welcomeLine"), content: welcomeField },
          color: { label: t("color"), content: swatches },
          ...(messageRead
            ? {
                message: {
                  label: t("message"),
                  content: (
                    <div className="grid w-[26rem] max-w-full gap-2">
                      <label htmlFor="brand-message" className="type-label">{t("message")}</label>
                      <Textarea
                        id="brand-message"
                        value={draft.message}
                        maxLength={MESSAGE_MAX}
                        rows={6}
                        autoFocus
                        placeholder={t("messagePlaceholder")}
                        onChange={(event) => set({ message: event.target.value })}
                      />
                      <p className="type-meta tabular-nums text-muted-foreground">
                        {t("messageCount", { count: draft.message.length, max: MESSAGE_MAX, language: languageName })}
                      </p>
                    </div>
                  ),
                },
              }
            : {}),
        }
      : undefined;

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
            {staged.dirty ? <span className="type-meta text-muted-foreground">{t("unsaved")}</span> : null}
            <Button
              type="button"
              variant="ghost"
              disabled={!staged.dirty || staged.saving}
              onClick={() => staged.discard()}
            >
              {t("discard")}
            </Button>
            <Button writes
              type="button"
              data-tour={SETUP_SPOTS.brandSave}
              disabled={!staged.dirty || staged.saving || !nameValid}
              onClick={() => void staged.submit()}
            >
              {staged.saving ? t("saving") : t("save")}
            </Button>
          </div>
        ) : null
      }
    >
      {draft && view ? (
        <>
          {staged.error ? (
            <p role="alert" className="-mt-4 type-body text-destructive">{failure(staged.error, t("notSaved"))}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label={t("preview")}
              value={preview}
              onChange={setPreview}
              options={[
                { value: "home", label: t("previewHome"), icon: <Home /> },
                { value: "signin", label: t("previewSignIn"), icon: <Lock /> },
                { value: "email", label: t("previewEmail"), icon: <Mail /> },
                { value: "welcome", label: t("previewWelcome"), icon: <ScrollText /> },
              ]}
            />
            <div className="ms-auto flex items-center gap-3">
              <span className="type-label text-muted-foreground">{t("language")}</span>
              <Segmented
                label={t("language")}
                value={draft.language}
                disabled={!editable}
                onChange={(language) => set({ language })}
                options={LANGUAGES.map((language) => ({
                  value: language.value,
                  label: <span lang={language.value}>{language.label}</span>,
                }))}
              />
            </div>
          </div>
          <section className="relative grid gap-3 rounded-surface bg-card p-3.5">
            {editable && preview !== "email" ? (
              <p className="flex items-center gap-2 px-1 type-meta text-muted-foreground">
                <Pencil aria-hidden className="size-4 text-primary-ink" />
                {t("clickToChange")}
              </p>
            ) : null}
            {preview === "home" ? (
              <HomePreview draft={view} label={t("previewHome")} editors={editors} />
            ) : preview === "welcome" ? (
              <WelcomePreview draft={view} label={t("previewWelcome")} editors={editors} />
            ) : preview === "signin" ? (
              <SignInPreview draft={view} label={t("previewSignIn")} editors={editors} />
            ) : (
              <EmailPreview draft={view} label={t("previewEmail")} failedLabel={t("emailDidNotLoad")} />
            )}
          </section>
          <input
            ref={fileInput}
            type="file"
            accept={LOGO_TYPES}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) setPlacing({ file });
              event.target.value = "";
            }}
          />
          <LogoDialog
            source={placing}
            onClose={() => setPlacing(null)}
            onUse={(logo) => {
              setLogoColors(logo.colors);
              set({ logo: logo.dataUrl });
              tourStepDone(SETUP_SPOTS.brandLogo);
            }}
          />
        </>
      ) : null}
    </SettingsPage>
  );
}
