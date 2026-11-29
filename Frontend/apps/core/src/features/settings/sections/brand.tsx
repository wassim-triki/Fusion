"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Building, Crosshair, Globe, FileImage as ImageIcon, Mail, Lock, Home, Palette, ScrollText, Upload } from "@repo/ds/icons";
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
import { Button, Input, Textarea, cn } from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { BrandColorPicker, applyCompanyColor } from "@repo/ds/brand";
import { SettingsPage, useSettingsSectionName } from "@repo/ds/shell";
import { HomePreview, SignInPreview, WelcomePreview, type BrandDraftView, type BrandPart, type PartPicker } from "@repo/auth/brand-previews";
import { EmailPreview } from "../brand/email-preview";
import { LOGO_TYPES, LogoDialog, storedLogoColors, type LogoSource } from "@repo/ds/image";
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
        applyCompanyColor(result.brandColor ?? null, result.look?.sidebarStyle ?? "graphite");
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
  const [active, setActive] = useState<BrandPart | null>(null);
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
        // The panel's controls for these come in slice 4 (B-590); until then the previews draw what's saved.
        look: summary.data?.look
          ? {
              sidebarStyle: summary.data.look.sidebarStyle,
              cover: {
                kind: summary.data.look.cover,
                pattern: summary.data.look.coverPattern,
                layout: summary.data.look.coverLayout,
                photoUrl: summary.data.look.coverPhotoUrl,
              },
              signInHeadline: summary.data.look.signInHeadline,
            }
          : undefined,
      }
    : null;
  const languageName = LANGUAGES.find((language) => language.value === draft?.language)?.label ?? "";
  const nameValid = (draft?.name.trim().length ?? 0) >= 2;
  const picker: PartPicker | undefined = editable
    ? {
        labels: { logo: t("logo"), name: t("name"), welcome: t("welcomeLine"), color: t("color"), ...(messageRead ? { message: t("message") } : {}) },
        active,
        onPick: (part) => {
          setActive(part);
          const section = document.getElementById(`brand-part-${part}`);
          section?.scrollIntoView({ block: "nearest", behavior: "smooth" });
          section?.querySelector<HTMLElement>("input:not([type=file]), textarea, button")?.focus({ preventScroll: true });
        },
      }
    : undefined;
  // Working on a part the current screen does not show brings up the screen that does.
  const focusPart = (part: BrandPart) => {
    setActive(part);
    if (part === "message" && preview !== "welcome") setPreview("welcome");
    if (part === "welcome" && preview !== "signin") setPreview("signin");
  };
  const part = (key: BrandPart, icon: ReactNode, title: string, body: ReactNode, tour?: string) => (
    <div
      id={`brand-part-${key}`}
      data-tour={tour}
      onFocusCapture={() => focusPart(key)}
      className={cn(
        "grid gap-3 border-t border-border px-5 py-5 transition-colors first:rounded-t-surface first:border-t-0",
        active === key && "bg-inlay"
      )}
    >
      <p className="flex items-center gap-2 type-control-strong">
        <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-primary-ink [&_svg]:size-4">{icon}</span>
        {title}
      </p>
      {body}
    </div>
  );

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
          <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
            <aside aria-label={t("customize")} className="grid rounded-surface bg-card lg:sticky lg:top-6">
              {part(
                "logo",
                <ImageIcon />,
                t("logo"),
                <div className="flex items-center gap-4">
                  <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-control bg-inlay">
                    {draft.logo ? (
                      <Image src={draft.logo} alt="" width={64} height={64} unoptimized className="size-full bg-card object-contain" />
                    ) : (
                      <span className="text-2xl font-bold text-primary-ink">{draft.name.trim().charAt(0).toUpperCase() || "F"}</span>
                    )}
                  </span>
                  <div className="grid gap-2">
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" size="sm" disabled={!editable} onClick={() => fileInput.current?.click()}>
                        <Upload />
                        {draft.logo ? t("replace") : t("upload")}
                      </Button>
                      {draft.logo ? (
                        <Button type="button" variant="ghost" size="sm" disabled={!editable} onClick={() => setPlacing({ src: draft.logo! })}>
                          <Crosshair />
                          {t("placeIt")}
                        </Button>
                      ) : null}
                      {draft.logo ? (
                        <Button type="button" variant="ghost" size="sm" disabled={!editable} onClick={() => set({ logo: null })}>
                          {t("remove")}
                        </Button>
                      ) : null}
                    </div>
                    <p className="type-meta text-muted-foreground">{t("logoHint")}</p>
                  </div>
                </div>,
                SETUP_SPOTS.brandLogo
              )}
              {part(
                "color",
                <Palette />,
                t("color"),
                <BrandColorPicker value={draft.color} logoColors={draft.logo ? logoColors : []} onPick={pick} disabled={!editable} />,
                SETUP_SPOTS.brandColor
              )}
              {part(
                "name",
                <Building />,
                t("name"),
                <>
                  <Input id="brand-name" aria-label={t("name")} value={draft.name} maxLength={100} disabled={!editable} aria-invalid={!nameValid} onChange={(event) => set({ name: event.target.value })} />
                  {nameValid ? null : <p className="type-meta text-destructive">{t("nameTooShort")}</p>}
                </>
              )}
              {part(
                "welcome",
                <Lock />,
                t("welcomeLine"),
                <>
                  <Input
                    id="brand-welcome"
                    aria-label={t("welcomeLine")}
                    value={draft.welcomeLine}
                    maxLength={160}
                    disabled={!editable}
                    placeholder={t("welcomeLinePlaceholder")}
                    onChange={(event) => set({ welcomeLine: event.target.value })}
                  />
                  <p className="type-meta text-muted-foreground">{t("welcomeLineHint")}</p>
                </>
              )}
              {messageRead
                ? part(
                    "message",
                    <ScrollText />,
                    t("message"),
                    <>
                      <Textarea
                        id="brand-message"
                        aria-label={t("message")}
                        value={draft.message}
                        maxLength={MESSAGE_MAX}
                        rows={5}
                        disabled={!editable}
                        placeholder={t("messagePlaceholder")}
                        onChange={(event) => set({ message: event.target.value })}
                      />
                      <p className="type-meta tabular-nums text-muted-foreground">
                        {t("messageCount", { count: draft.message.length, max: MESSAGE_MAX, language: languageName })}
                      </p>
                    </>
                  )
                : null}
              <div className="grid gap-3 border-t border-border px-5 py-5">
                <p className="flex items-center gap-2 type-control-strong">
                  <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-primary-ink [&_svg]:size-4"><Globe /></span>
                  {t("language")}
                </p>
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
                <p className="type-meta text-muted-foreground">{t("languageHint")}</p>
              </div>
            </aside>
            <section className="grid gap-3 rounded-surface bg-card p-3.5">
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
              {preview === "home" ? (
                <HomePreview draft={view} label={t("previewHome")} editors={picker} />
              ) : preview === "welcome" ? (
                <WelcomePreview draft={view} label={t("previewWelcome")} editors={picker} />
              ) : preview === "signin" ? (
                <SignInPreview draft={view} label={t("previewSignIn")} editors={picker} />
              ) : (
                <EmailPreview draft={view} label={t("previewEmail")} failedLabel={t("emailDidNotLoad")} />
              )}
            </section>
          </div>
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
