"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Crosshair, Trash2, Upload } from "@repo/ds/icons";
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
import { countChanges, useLeaveGuard } from "@repo/api/react";
import { Button, Input } from "@repo/ds";
import { OptionCards, Segmented } from "@repo/ds/choice";
import { BrandColorPicker, applyCompanyColor } from "@repo/ds/brand";
import { SettingsPage, useSettingsSectionName } from "@repo/ds/shell";
import {
  HomePreview,
  InvitationEmailPreview,
  SignInPreview,
  WelcomePreview,
  type BrandDraftView,
  type BrandPart,
  type BrandToken,
  type PartEditor,
} from "@repo/auth/brand-previews";
import { CoverMenu, HeaderMenu, SidebarMenu, coverChoice } from "../brand/part-menus";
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

type TextKey =
  | "signInHeadline"
  | "joinHeading"
  | "emailSender"
  | "invitationSubject"
  | "invitationHeading"
  | "invitationIntro"
  | "invitationButton"
  | "emailFooter";

interface LookDraft extends Record<TextKey, string> {
  sidebarStyle: CompanySidebarStyle;
  cover: CompanyCoverKind;
  /** Remembered while another cover is picked; sent only with the pattern cover. */
  coverPattern: CompanyCoverPattern;
  coverLayout: CompanyCoverLayout;
  emailHeader: CompanyEmailHeader;
}

/** The screens the preview shows; Sign-in also shows the page an invitation opens. */
type Screen = "home" | "signin" | "email" | "welcome";
const SCREENS: Screen[] = ["home", "signin", "email", "welcome"];

type TextPart = "headline" | "join" | "welcome" | "message" | "sender" | "subject" | "heading" | "intro" | "button" | "footer";

/**
 * Every text typed on the page (B-591), where the draft keeps it, and Identity's or Core HR's limits. The names a
 * text may carry are the ones the server fills: the invitation's words take the first name too.
 */
const TEXTS: Record<TextPart, { key: TextKey | "welcomeLine" | "message"; max: number; tokens: BrandToken[]; multiline?: boolean }> = {
  headline: { key: "signInHeadline", max: 60, tokens: ["company"] },
  join: { key: "joinHeading", max: 80, tokens: ["company"] },
  welcome: { key: "welcomeLine", max: 160, tokens: [] },
  message: { key: "message", max: 600, tokens: [], multiline: true },
  sender: { key: "emailSender", max: 60, tokens: ["company"] },
  subject: { key: "invitationSubject", max: 120, tokens: ["first", "company"] },
  heading: { key: "invitationHeading", max: 80, tokens: ["first", "company"] },
  intro: { key: "invitationIntro", max: 600, tokens: ["first", "company"], multiline: true },
  button: { key: "invitationButton", max: 30, tokens: ["first", "company"] },
  footer: { key: "emailFooter", max: 300, tokens: ["company"], multiline: true },
};

/** What each screen lets you change where it shows. */
const SCREEN_PARTS: Record<Screen | "join", BrandPart[]> = {
  home: ["sidebar"],
  welcome: ["sidebar", "message"],
  signin: ["cover", "welcome", "headline"],
  join: ["cover", "welcome", "join"],
  email: ["sender", "subject", "header", "heading", "intro", "button", "footer"],
};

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
 * Settings › Brand (B-176, D-02; the preview became the editor in B-591): a short panel keeps what shows everywhere
 * (logo, colour, name, language) and the four screens; the screen picked fills the page, and every part of it the
 * company can make its own is outlined there. A style opens a small menu beside its part; words are typed where they
 * show. Nothing changes for anyone until the save: the brand goes to Identity and the welcome message to Core HR,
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

  const staged = useBrandEdit(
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
    t("leave"),
  );
  const draft = staged.draft;

  const [screen, setScreen] = useState<Screen>("home");
  const [joining, setJoining] = useState(false);
  const [active, setActive] = useState<BrandPart | null>(null);
  const [logoColors, setLogoColors] = useState<string[]>([]);
  const [placing, setPlacing] = useState<LogoSource | null>(null);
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
  const show = (next: Screen) => {
    setActive(null);
    setScreen(next);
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
          signInHeadline: draft.look.signInHeadline || null,
          joinHeading: draft.look.joinHeading || null,
          emailHeader: draft.look.emailHeader,
          emailSender: draft.look.emailSender || null,
          invitationSubject: draft.look.invitationSubject || null,
          invitationHeading: draft.look.invitationHeading || null,
          invitationIntro: draft.look.invitationIntro || null,
          invitationButton: draft.look.invitationButton || null,
          emailFooter: draft.look.emailFooter || null,
        },
      }
    : null;
  const photoMissing = draft?.look.cover === "photo" && !draft.coverPhoto;
  const nameValid = (draft?.name.trim().length ?? 0) >= 2;

  const labels: Record<BrandPart, string> = {
    sidebar: t("sidebar"),
    cover: t("cover"),
    headline: t("signInHeadline"),
    join: t("joinHeading"),
    welcome: t("welcomeLine"),
    message: t("message"),
    sender: t("sender"),
    subject: t("invitationSubject"),
    header: t("emailHeader"),
    heading: t("invitationHeading"),
    intro: t("invitationIntro"),
    button: t("invitationButton"),
    footer: t("footer"),
  };
  const placeholders: Partial<Record<TextPart, string>> = {
    welcome: t("welcomeLinePlaceholder"),
    message: t("messagePlaceholder"),
    footer: t("footerPlaceholder"),
  };
  const shown = SCREEN_PARTS[screen === "signin" && joining ? "join" : screen].filter((part) => part !== "message" || messageRead);
  const done = { done: t("done"), onDone: () => setActive(null) };
  const menu =
    !draft ? undefined
    : active === "sidebar" ? (
      <SidebarMenu
        {...done}
        title={labels.sidebar}
        value={draft.look.sidebarStyle}
        onChange={(sidebarStyle) => setLook({ sidebarStyle })}
        labels={{ graphite: t("sidebarGraphite"), tinted: t("sidebarTinted"), filled: t("sidebarFilled") }}
      />
    ) : active === "cover" ? (
      <CoverMenu
        {...done}
        title={labels.cover}
        value={coverChoice(draft.look.cover, draft.look.coverPattern)}
        onChange={(choice) =>
          setLook(choice === "dots" || choice === "lines" || choice === "waves" ? { cover: "pattern", coverPattern: choice } : { cover: choice })
        }
        layout={draft.look.coverLayout}
        onLayout={(coverLayout) => setLook({ coverLayout })}
        photo={draft.coverPhoto}
        photoState={
          coverUnread ? { text: t("coverNotRead"), wrong: true }
          : photoMissing ? { text: t("coverNeeded"), wrong: true }
          : { text: t("coverHint"), wrong: false }
        }
        onUpload={() => coverInput.current?.click()}
        labels={{
          none: t("coverNone"),
          band: t("coverBand"),
          dots: t("patternDots"),
          lines: t("patternLines"),
          waves: t("patternWaves"),
          photo: t("coverPhoto"),
          form: t("coverForm"),
          beside: t("layoutBeside"),
          behind: t("layoutBehind"),
          upload: t("coverUpload"),
          replace: t("coverReplace"),
        }}
      />
    ) : active === "header" ? (
      <HeaderMenu
        {...done}
        title={labels.header}
        value={draft.look.emailHeader}
        onChange={(emailHeader) => setLook({ emailHeader })}
        labels={{ left: t("headerLeft"), center: t("headerCenter"), band: t("headerBand") }}
      />
    ) : undefined;
  const editor: PartEditor | undefined =
    editable && draft
      ? {
          labels: Object.fromEntries(shown.map((part) => [part, labels[part]])),
          active,
          onPick: setActive,
          texts: Object.fromEntries(
            Object.entries(TEXTS).map(([part, text]) => [part, { ...text, placeholder: placeholders[part as TextPart] }]),
          ),
          onText: (part, value) => {
            const key = TEXTS[part as TextPart]?.key;
            if (key === "welcomeLine" || key === "message") set({ [key]: value });
            else if (key) setLook({ [key]: value });
          },
          menu,
          bar: { first: t("tokenFirst"), company: t("tokenCompany"), reset: t("resetWording") },
        }
      : undefined;

  const screenName: Record<Screen, string> = {
    home: t("previewHome"),
    signin: t("previewSignIn"),
    email: t("previewEmail"),
    welcome: t("previewWelcome"),
  };
  const draw = (kind: Screen, parts?: PartEditor) =>
    !view ? null
    : kind === "home" ? <HomePreview draft={view} label={screenName.home} editors={parts} />
    : kind === "welcome" ? <WelcomePreview draft={view} label={screenName.welcome} editors={parts} />
    : kind === "signin" ? <SignInPreview draft={view} label={screenName.signin} editors={parts} join={parts ? joining : false} />
    : <InvitationEmailPreview draft={view} label={screenName.email} editors={parts} />;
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
            {staged.dirty ? <span className="type-meta text-muted-foreground">{t("unsaved")}</span> : null}
            <Button
              type="button"
              variant="ghost"
              disabled={!staged.dirty || staged.saving}
              onClick={() => {
                setActive(null);
                staged.discard();
              }}
            >
              {t("discard")}
            </Button>
            <Button writes
              type="button"
              data-tour={SETUP_SPOTS.brandSave}
              disabled={!staged.dirty || staged.saving || !nameValid || photoMissing}
              onClick={() => {
                setActive(null);
                void staged.submit();
              }}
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
          <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            <aside aria-label={t("customize")} className="grid gap-5 rounded-surface bg-card p-surface lg:sticky lg:top-bar-6">
              <div data-tour={SETUP_SPOTS.brandLogo} className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label={draft.logo ? t("replace") : t("upload")}
                  disabled={!editable}
                  onClick={() => fileInput.current?.click()}
                  className="group/logo relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-control bg-inlay outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none"
                >
                  {draft.logo ? (
                    <>
                      <Image src={draft.logo} alt="" width={56} height={56} unoptimized className="size-full bg-card object-contain" />
                      <span aria-hidden className="absolute inset-0 grid place-items-center bg-black/55 text-white opacity-0 transition-opacity group-hover/logo:opacity-100 group-focus-visible/logo:opacity-100">
                        <Upload className="size-5" />
                      </span>
                    </>
                  ) : (
                    <Upload className="size-5 text-muted-foreground" />
                  )}
                </button>
                <div className="flex min-w-0 flex-1 items-center gap-1">
                  {draft.logo ? null : (
                    <Button type="button" variant="outline" size="sm" disabled={!editable} onClick={() => fileInput.current?.click()}>
                      {t("upload")}
                    </Button>
                  )}
                  {draft.logo ? (
                    <>
                      <Button type="button" variant="ghost" size="icon-sm" className="ms-auto text-muted-foreground" aria-label={t("placeIt")} title={t("placeIt")} disabled={!editable} onClick={() => setPlacing({ src: draft.logo! })}>
                        <Crosshair />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" aria-label={t("remove")} title={t("remove")} disabled={!editable} onClick={() => set({ logo: null })}>
                        <Trash2 />
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
              <div data-tour={SETUP_SPOTS.brandColor} className="grid gap-2">
                <p className={eyebrow}>{t("color")}</p>
                <BrandColorPicker value={draft.color} logoColors={draft.logo ? logoColors : []} onPick={pick} disabled={!editable} />
              </div>
              <label className="grid gap-2">
                <span className={eyebrow}>{t("name")}</span>
                <Input value={draft.name} maxLength={100} disabled={!editable} aria-invalid={!nameValid} onChange={(event) => set({ name: event.target.value })} />
                {nameValid ? null : <span className="type-meta text-destructive">{t("nameTooShort")}</span>}
              </label>
              <div className="grid gap-2">
                <p className={eyebrow}>{t("language")}</p>
                <Segmented
                  variant="field"
                  label={t("language")}
                  value={draft.language}
                  disabled={!editable}
                  fill
                  onChange={(language) => set({ language })}
                  options={LANGUAGES.map((language) => ({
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
                    label: screenName[kind],
                    preview: (
                      <span aria-hidden className="pointer-events-none block">
                        {draw(kind)}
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
                  label={screenName.signin}
                  value={joining ? "join" : "signin"}
                  onChange={(next) => {
                    setActive(null);
                    setJoining(next === "join");
                  }}
                  options={[
                    { value: "signin", label: t("signInPage") },
                    { value: "join", label: t("joinPage") },
                  ]}
                />
              ) : null}
              {draw(screen, editor)}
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

/**
 * The brand studio's edit: unlike the settings that save as you go (B-697), it waits for Save, since saving repaints
 * the whole company and the setup tour ends on that button. Leaving with an unsaved edit asks first.
 */
function useBrandEdit(saved: BrandDraft | undefined, save: (draft: BrandDraft) => Promise<unknown>, leaveMessage: string) {
  const [edit, setEdit] = useState<BrandDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const draft = edit ?? saved;
  const dirty = edit !== null && saved !== undefined && countChanges(saved, edit) > 0;
  const update = useCallback(
    (change: (current: BrandDraft) => BrandDraft) => {
      setError(null);
      setEdit((current) => {
        const base = current ?? saved;
        return base === undefined ? current : change(base);
      });
    },
    [saved],
  );
  const discard = useCallback(() => {
    setEdit(null);
    setError(null);
  }, []);
  const submit = async () => {
    if (!edit || !dirty) return;
    setSaving(true);
    setError(null);
    try {
      await save(edit);
      setEdit(null);
    } catch (failure) {
      setError(failure);
    } finally {
      setSaving(false);
    }
  };
  useLeaveGuard(dirty, leaveMessage);
  return { draft, update, dirty, discard, submit, saving, error };
}
