"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Building, Crosshair, Globe, FileImage as ImageIcon, ImageUp, Inbox, LayoutDashboard, Mail, Lock, Home, Palette, Quote, RotateCcw, ScrollText, Send, Type, Upload } from "@repo/ds/icons";
import {
  createCompanyBrandApi,
  createCompanyHomeApi,
  createPlatformApiClient,
  fusionNavigationQueryKeys,
  type CompanyBrandLookDto,
  type CompanyBrandLookRequest,
  type CompanyCoverKind,
  type CompanyCoverLayout,
  type CompanyCoverPattern,
  type CompanyEmailHeader,
  type CompanyLanguage,
  type CompanySidebarStyle,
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
  /** Everything else the company makes its own (B-585); an empty text is Fusion's wording. */
  look: LookDraft;
  /** The cover photo: the saved address, a new JPEG data URL, or null. Kept while another cover is tried. */
  coverPhoto: string | null;
}

/** Every text a company may write in place of Fusion's, with Identity's limits. */
const TEXT_LIMITS = {
  signInHeadline: 60,
  joinHeading: 80,
  emailSender: 60,
  invitationSubject: 120,
  invitationHeading: 80,
  invitationIntro: 600,
  invitationButton: 30,
  emailFooter: 300,
} as const;
type TextKey = keyof typeof TEXT_LIMITS;

interface LookDraft extends Record<TextKey, string> {
  sidebarStyle: CompanySidebarStyle;
  cover: CompanyCoverKind;
  /** Remembered while another cover is picked; sent only with the pattern cover. */
  coverPattern: CompanyCoverPattern;
  coverLayout: CompanyCoverLayout;
  emailHeader: CompanyEmailHeader;
}

type PreviewKind = "home" | "welcome" | "signin" | "email";
/** The panel's groups, by where their parts show; each but Everywhere brings up its own screen. */
type Group = "everywhere" | "signin" | "email" | "welcome";
const GROUP_SCREEN: Record<Group, PreviewKind | null> = { everywhere: null, signin: "signin", email: "email", welcome: "welcome" };

/** As long as the welcome message may be (Core HR's limit). */
const MESSAGE_MAX = 600;
const COVER_TYPES = ["image/jpeg", "image/png"];
/** The longest side a cover photo keeps: sharp on a large screen, far under Identity's 5 MB. */
const COVER_EDGE = 2400;

function lookOf(look: CompanyBrandLookDto | undefined): LookDraft {
  return {
    sidebarStyle: look?.sidebarStyle ?? "graphite",
    cover: look?.cover ?? "none",
    coverPattern: look?.coverPattern ?? "dots",
    coverLayout: look?.coverLayout ?? "beside",
    emailHeader: look?.emailHeader ?? "left",
    signInHeadline: look?.signInHeadline ?? "",
    joinHeading: look?.joinHeading ?? "",
    emailSender: look?.emailSender ?? "",
    invitationSubject: look?.invitationSubject ?? "",
    invitationHeading: look?.invitationHeading ?? "",
    invitationIntro: look?.invitationIntro ?? "",
    invitationButton: look?.invitationButton ?? "",
    emailFooter: look?.emailFooter ?? "",
  };
}

/** The look as Identity takes it: texts trimmed, empty ones back to Fusion's, the pattern only with its cover. */
function lookRequest(look: LookDraft): CompanyBrandLookRequest {
  const text = (key: TextKey) => look[key].trim() || null;
  return {
    sidebarStyle: look.sidebarStyle,
    cover: look.cover,
    coverPattern: look.cover === "pattern" ? look.coverPattern : null,
    coverLayout: look.coverLayout,
    emailHeader: look.emailHeader,
    signInHeadline: text("signInHeadline"),
    joinHeading: text("joinHeading"),
    emailSender: text("emailSender"),
    invitationSubject: text("invitationSubject"),
    invitationHeading: text("invitationHeading"),
    invitationIntro: text("invitationIntro"),
    invitationButton: text("invitationButton"),
    emailFooter: text("emailFooter"),
  };
}

function toDraft(summary: FusionTenantSummaryDto, message: string): BrandDraft {
  const language = summary.language === "fr" || summary.language === "ar" ? summary.language : "en";
  return {
    name: summary.name,
    color: summary.brandColor ?? null,
    language,
    logo: summary.logoUrl ?? null,
    welcomeLine: summary.welcomeLine ?? "",
    message,
    look: lookOf(summary.look),
    coverPhoto: summary.look?.coverPhotoUrl ?? null,
  };
}

/** What Identity keeps of a draft, to tell whether the brand needs saving. */
const brandOf = (draft: BrandDraft) =>
  JSON.stringify([
    draft.name, draft.color, draft.language, draft.logo, draft.welcomeLine.trim(), lookRequest(draft.look),
    draft.look.cover === "photo" ? draft.coverPhoto : null,
  ]);

/** A JPEG or PNG made ready for the cover: at most COVER_EDGE on its longest side, as a JPEG data URL. */
async function prepareCover(file: File): Promise<string> {
  if (!COVER_TYPES.includes(file.type)) throw new Error("Not a JPEG or PNG");
  const address = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = address;
    await image.decode();
    const scale = Math.min(1, COVER_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(address);
  }
}

/**
 * Settings › Brand (B-176, D-02; redrawn by D-143): the preview is the page. Home, sign-in or the invitation email
 * fills the page with sample content in the company's brand; you click a part where it shows and change it beside.
 * The panel groups its parts by where they show (B-585): Everywhere, Sign-in, Emails, Welcome; working on a part brings
 * up its screen. Welcome shows the welcome every joiner opens on, with the message HR writes (B-516). Nothing changes
 * for anyone until the save: the brand goes to Identity and the message to Core HR, each checking the same permission
 * the section shows.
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
      const photoChanged = draft.look.cover === "photo" && draft.coverPhoto !== saved?.coverPhoto;
      if (!saved || brandOf(draft) !== brandOf(saved)) {
        const result = await api.save({
          name: draft.name.trim(),
          color: draft.color,
          language: draft.language,
          logo: !logoChanged ? "keep" : draft.logo ? "replace" : "remove",
          logoPng: logoChanged ? draft.logo : null,
          welcomeLine: draft.welcomeLine.trim() || null,
          look: lookRequest(draft.look),
          coverPhoto: photoChanged ? "replace" : "keep",
          coverPhotoData: photoChanged ? draft.coverPhoto : null,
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
  // A part of the panel being worked on; the preview's own parts are a few of these.
  const [active, setActive] = useState<string | null>(null);
  const [coverUnread, setCoverUnread] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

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
  const setLook = (change: Partial<LookDraft>) => staged.update((current) => ({ ...current, look: { ...current.look, ...change } }));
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
        look: {
          sidebarStyle: draft.look.sidebarStyle,
          cover: {
            kind: draft.look.cover,
            pattern: draft.look.cover === "pattern" ? draft.look.coverPattern : null,
            layout: draft.look.coverLayout,
            photoUrl: draft.look.cover === "photo" ? draft.coverPhoto : null,
          },
          signInHeadline: draft.look.signInHeadline.trim() || null,
        },
      }
    : null;
  const photoMissing = draft?.look.cover === "photo" && !draft.coverPhoto;
  const languageName = LANGUAGES.find((language) => language.value === draft?.language)?.label ?? "";
  const nameValid = (draft?.name.trim().length ?? 0) >= 2;
  const picker: PartPicker | undefined = editable
    ? {
        labels: {
          logo: t("logo"),
          name: t("name"),
          welcome: t("welcomeLine"),
          color: t("color"),
          sidebar: t("sidebar"),
          cover: t("cover"),
          headline: t("headings"),
          ...(messageRead ? { message: t("message") } : {}),
        },
        active: active as BrandPart | null,
        onPick: (part) => {
          setActive(part);
          const section = document.getElementById(`brand-part-${part}`);
          section?.scrollIntoView({ block: "nearest", behavior: "smooth" });
          section?.querySelector<HTMLElement>("input:not([type=file]), textarea, button")?.focus({ preventScroll: true });
        },
      }
    : undefined;
  // Working on a part the current screen does not show brings up the screen that does. The sidebar shows on Home and
  // Welcome; the rest of Everywhere shows on every screen.
  const focusPart = (key: string, group: Group) => {
    setActive(key);
    const screen = key === "sidebar" ? (preview === "home" || preview === "welcome" ? null : "home") : GROUP_SCREEN[group];
    if (screen && screen !== preview) setPreview(screen);
  };
  const group = (title: string, parts: ReactNode) => (
    <section aria-label={title} className="grid rounded-surface bg-card">
      <h3 className="px-5 pt-4 type-eyebrow text-muted-foreground">{title}</h3>
      {parts}
    </section>
  );
  const part = (key: string, inGroup: Group, icon: ReactNode, title: string, body: ReactNode, tour?: string) => (
    <div
      id={`brand-part-${key}`}
      data-tour={tour}
      onFocusCapture={() => focusPart(key, inGroup)}
      className={cn(
        "grid gap-3 border-t border-border px-5 py-5 transition-colors last:rounded-b-surface [h3+&]:border-t-0",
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

  // A text in place of Fusion's: its own label above it, or the part's title as its only label.
  const textField = (key: TextKey, label: string, options: { bare?: boolean; rows?: number } = {}) => {
    if (!draft) return null;
    const shared = {
      id: `brand-${key}`,
      "aria-label": label,
      value: draft.look[key],
      maxLength: TEXT_LIMITS[key],
      disabled: !editable,
      placeholder: t("fusionWording"),
    };
    const control = options.rows ? (
      <Textarea {...shared} rows={options.rows} onChange={(event) => setLook({ [key]: event.target.value })} />
    ) : (
      <Input {...shared} onChange={(event) => setLook({ [key]: event.target.value.replace(/[\r\n]/g, " ") })} />
    );
    return options.bare ? control : (
      <label className="grid gap-1.5">
        <span className="type-label">{label}</span>
        {control}
      </label>
    );
  };
  // Which names a text may carry, and the way back to Fusion's words once any of them is written.
  const wording = (keys: TextKey[], tokens: "company" | "both") => (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p className="type-meta text-muted-foreground">
        {tokens === "both" ? t("tokensBoth", { first: "{first}", company: "{company}" }) : t("tokensCompany", { company: "{company}" })}
      </p>
      {editable && keys.some((key) => draft?.look[key]) ? (
        <Button type="button" variant="ghost" size="sm" onClick={() => setLook(Object.fromEntries(keys.map((key) => [key, ""])))}>
          <RotateCcw />
          {t("resetWording")}
        </Button>
      ) : null}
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
              disabled={!staged.dirty || staged.saving || !nameValid || photoMissing}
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
            <aside
              aria-label={t("customize")}
              className="grid gap-4 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:overscroll-contain"
            >
              {group(
                t("groupEverywhere"),
                <>
                  {part(
                    "logo",
                    "everywhere",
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
                    "everywhere",
                    <Palette />,
                    t("color"),
                    <BrandColorPicker value={draft.color} logoColors={draft.logo ? logoColors : []} onPick={pick} disabled={!editable} />,
                    SETUP_SPOTS.brandColor
                  )}
                  {part(
                    "name",
                    "everywhere",
                    <Building />,
                    t("name"),
                    <>
                      <Input id="brand-name" aria-label={t("name")} value={draft.name} maxLength={100} disabled={!editable} aria-invalid={!nameValid} onChange={(event) => set({ name: event.target.value })} />
                      {nameValid ? null : <p className="type-meta text-destructive">{t("nameTooShort")}</p>}
                    </>
                  )}
                  {part(
                    "sidebar",
                    "everywhere",
                    <LayoutDashboard />,
                    t("sidebar"),
                    <Segmented
                      label={t("sidebar")}
                      value={draft.look.sidebarStyle}
                      disabled={!editable}
                      fill
                      onChange={(sidebarStyle) => setLook({ sidebarStyle })}
                      options={[
                        { value: "graphite", label: t("sidebarGraphite") },
                        { value: "tinted", label: t("sidebarTinted") },
                        { value: "filled", label: t("sidebarFilled") },
                      ]}
                    />
                  )}
                  {part(
                    "language",
                    "everywhere",
                    <Globe />,
                    t("language"),
                    <>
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
                    </>
                  )}
                </>
              )}
              {group(
                t("groupSignIn"),
                <>
                  {part(
                    "cover",
                    "signin",
                    <ImageUp />,
                    t("cover"),
                    <>
                      <Segmented
                        label={t("cover")}
                        value={draft.look.cover}
                        disabled={!editable}
                        fill
                        onChange={(cover) => setLook({ cover })}
                        options={[
                          { value: "none", label: t("coverNone") },
                          { value: "band", label: t("coverBand") },
                          { value: "pattern", label: t("coverPattern") },
                          { value: "photo", label: t("coverPhoto") },
                        ]}
                      />
                      {draft.look.cover === "pattern" ? (
                        <Segmented
                          label={t("coverPattern")}
                          value={draft.look.coverPattern}
                          disabled={!editable}
                          fill
                          onChange={(coverPattern) => setLook({ coverPattern })}
                          options={[
                            { value: "dots", label: t("patternDots") },
                            { value: "lines", label: t("patternLines") },
                            { value: "waves", label: t("patternWaves") },
                          ]}
                        />
                      ) : null}
                      {draft.look.cover === "photo" ? (
                        <div className="flex items-center gap-3">
                          {draft.coverPhoto ? (
                            // eslint-disable-next-line @next/next/no-img-element -- a data URL or the API's own address
                            <img src={draft.coverPhoto} alt="" className="h-12 w-20 shrink-0 rounded-detail bg-inlay object-cover" />
                          ) : null}
                          <div className="grid gap-1">
                            <Button type="button" variant="outline" size="sm" className="justify-self-start" disabled={!editable} onClick={() => coverInput.current?.click()}>
                              <Upload />
                              {draft.coverPhoto ? t("coverReplace") : t("coverUpload")}
                            </Button>
                            <p className={cn("type-meta", photoMissing || coverUnread ? "text-destructive" : "text-muted-foreground")}>
                              {coverUnread ? t("coverNotRead") : photoMissing ? t("coverNeeded") : t("coverHint")}
                            </p>
                          </div>
                        </div>
                      ) : null}
                      <Segmented
                        label={t("coverLayout")}
                        value={draft.look.coverLayout}
                        disabled={!editable}
                        fill
                        onChange={(coverLayout) => setLook({ coverLayout })}
                        options={[
                          { value: "beside", label: t("layoutBeside") },
                          { value: "behind", label: t("layoutBehind") },
                        ]}
                      />
                    </>
                  )}
                  {part(
                    "headline",
                    "signin",
                    <Type />,
                    t("headings"),
                    <>
                      {textField("signInHeadline", t("signInHeadline"))}
                      {textField("joinHeading", t("joinHeading"))}
                      {wording(["signInHeadline", "joinHeading"], "company")}
                    </>
                  )}
                  {part(
                    "welcome",
                    "signin",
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
                </>
              )}
              {group(
                t("groupEmails"),
                <>
                  {part(
                    "sender",
                    "email",
                    <Send />,
                    t("sender"),
                    <>
                      {textField("emailSender", t("sender"), { bare: true })}
                      {wording(["emailSender"], "company")}
                    </>
                  )}
                  {part(
                    "header",
                    "email",
                    <Mail />,
                    t("emailHeader"),
                    <Segmented
                      label={t("emailHeader")}
                      value={draft.look.emailHeader}
                      disabled={!editable}
                      fill
                      onChange={(emailHeader) => setLook({ emailHeader })}
                      options={[
                        { value: "left", label: t("headerLeft") },
                        { value: "center", label: t("headerCenter") },
                        { value: "band", label: t("headerBand") },
                      ]}
                    />
                  )}
                  {part(
                    "invitation",
                    "email",
                    <Inbox />,
                    t("invitation"),
                    <>
                      {textField("invitationSubject", t("invitationSubject"))}
                      {textField("invitationHeading", t("invitationHeading"))}
                      {textField("invitationIntro", t("invitationIntro"), { rows: 4 })}
                      {textField("invitationButton", t("invitationButton"))}
                      {wording(["invitationSubject", "invitationHeading", "invitationIntro", "invitationButton"], "both")}
                    </>
                  )}
                  {part(
                    "footer",
                    "email",
                    <Quote />,
                    t("footer"),
                    <>
                      {textField("emailFooter", t("footer"), { bare: true, rows: 3 })}
                      {wording(["emailFooter"], "company")}
                    </>
                  )}
                </>
              )}
              {messageRead
                ? group(
                    t("groupWelcome"),
                    part(
                      "message",
                      "welcome",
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
                  )
                : null}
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
                <EmailPreview draft={view} look={lookRequest(draft.look)} label={t("previewEmail")} failedLabel={t("emailDidNotLoad")} />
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
          <input
            ref={coverInput}
            type="file"
            accept={COVER_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              prepareCover(file).then(
                (coverPhoto) => {
                  setCoverUnread(false);
                  set({ coverPhoto });
                },
                () => setCoverUnread(true),
              );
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
