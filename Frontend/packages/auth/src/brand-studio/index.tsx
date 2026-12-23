"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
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
  type FusionTenantSummaryDto,
} from "@repo/api";
import { useApiQueryClient, useTenantSummary, useWelcomeMessage } from "@repo/api/query";
import { countChanges, useLeaveGuard } from "@repo/api/react";
import { Button, cn } from "@repo/ds";
import { applyCompanyColor } from "@repo/ds/brand";
import { LOGO_TYPES, LogoDialog, storedLogoColors, type LogoSource } from "@repo/ds/image";
import { useAuth } from "../auth-context";
import {
  InsightsPreview,
  InvitationEmailPreview,
  SignInPreview,
  WelcomePreview,
  type BrandDraftView,
  type BrandPart,
  type BrandToken,
  type PartEditor,
} from "../brand-previews";
import { CoverMenu, HeaderMenu, SidebarMenu, coverChoice } from "./part-menus";

export const BRAND_LANGUAGES: { value: CompanyLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "ar", label: "العربية" },
];

/** The studio's draft: what one save sends. `logo` is the saved address, a new PNG data URL, or null (none). */
export interface BrandDraft {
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

/** The screens a brand is seen on; Sign-in also shows the page an invitation opens. */
export type BrandScreen = "insights" | "signin" | "email" | "welcome";

type TextPart = "headline" | "join" | "welcome" | "message" | "sender" | "subject" | "heading" | "intro" | "button" | "footer";

/**
 * Every text typed on a screen (B-591), where the draft keeps it, and Identity's or Core HR's limits. The names a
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
const SCREEN_PARTS: Record<BrandScreen | "join", BrandPart[]> = {
  insights: ["sidebar"],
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
 * The brand's edit: unlike the settings that save as you go (B-697), it waits for Save, since saving repaints the
 * whole company. Leaving with an unsaved edit asks first. `submit(true)` saves an unchanged brand too: on Home, a
 * company that likes Fusion's look still says so (B-779).
 */
function useBrandEdit(saved: BrandDraft | undefined, save: (draft: BrandDraft, force: boolean) => Promise<unknown>, leaveMessage: string) {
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
  const submit = async (force = false) => {
    const next = edit ?? saved;
    if (!next || (!dirty && !force)) return;
    setSaving(true);
    setError(null);
    try {
      await save(next, force);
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

export interface BrandStudioOptions {
  editable: boolean;
  /** The setup tour's steps (B-514): a colour picked, a logo placed, the brand saved. */
  onColor?: () => void;
  onLogo?: () => void;
  onSaved?: () => void;
}

/**
 * The company's brand being made (B-176, B-591, B-780): one draft of everything that shows (logo, colour, name,
 * language, every screen's look and words), the screens drawn from it with their parts editable where they show, and
 * one save. Settings › Brand and the first-day Home both make the brand with it.
 */
export function useBrandStudio({ editable, onColor, onLogo, onSaved }: BrandStudioOptions) {
  const t = useTranslations("auth.brandStudio");
  const queryClient = useApiQueryClient();
  const { user } = useAuth();
  const summary = useTenantSummary();
  const welcome = useWelcomeMessage();
  // Without its message the rest of the brand still works; the message just can't be written until it loads.
  const messageRead = welcome.data !== undefined;
  const saved = useMemo(
    () => (summary.data && (messageRead || welcome.error) ? toDraft(summary.data, welcome.data?.text ?? "") : undefined),
    [summary.data, messageRead, welcome.data, welcome.error],
  );
  const api = useMemo(() => createCompanyBrandApi(createPlatformApiClient()), []);
  const homeApi = useMemo(() => createCompanyHomeApi(createPlatformApiClient()), []);

  const staged = useBrandEdit(
    saved,
    async (draft, force) => {
      const logoChanged = draft.logo !== saved?.logo;
      const photoChanged = draft.look.cover === "photo" && draft.coverPhoto !== saved?.coverPhoto;
      if (force || !saved || brandOf(draft) !== brandOf(saved)) {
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
      onSaved?.();
    },
    t("leave"),
  );
  const draft = staged.draft;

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

  const set = (change: Partial<BrandDraft>) => staged.update((current) => ({ ...current, ...change }));
  const setLook = (change: Partial<LookDraft>) => staged.update((current) => ({ ...current, look: { ...current.look, ...change } }));
  const pickColor = (color: string | null) => {
    set({ color });
    onColor?.();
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
        modules: user?.moduleEntitlements ?? [],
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

  /** The editor for one screen: its parts outlined, a text typed where it shows, a style picked in a menu beside it. */
  const editorFor = (screen: BrandScreen, joining = false): PartEditor | undefined => {
    if (!editable || !draft) return undefined;
    const shown = SCREEN_PARTS[screen === "signin" && joining ? "join" : screen].filter((part) => part !== "message" || messageRead);
    return {
      labels: Object.fromEntries(shown.map((part) => [part, labels[part]])),
      active,
      onPick: setActive,
      texts: Object.fromEntries(Object.entries(TEXTS).map(([part, text]) => [part, { ...text, placeholder: placeholders[part as TextPart] }])),
      onText: (part, value) => {
        const key = TEXTS[part as TextPart]?.key;
        if (key === "welcomeLine" || key === "message") set({ [key]: value });
        else if (key) setLook({ [key]: value });
      },
      menu,
      bar: { first: t("tokenFirst"), company: t("tokenCompany"), reset: t("resetWording") },
    };
  };

  const screenName: Record<BrandScreen, string> = {
    insights: t("previewInsights"),
    signin: t("previewSignIn"),
    email: t("previewEmail"),
    welcome: t("previewWelcome"),
  };
  const draw = (screen: BrandScreen, options: { editors?: PartEditor; joining?: boolean } = {}): ReactNode =>
    !view ? null
    : screen === "insights" ? <InsightsPreview draft={view} label={screenName.insights} editors={options.editors} />
    : screen === "welcome" ? <WelcomePreview draft={view} label={screenName.welcome} editors={options.editors} />
    : screen === "signin" ? <SignInPreview draft={view} label={screenName.signin} editors={options.editors} join={options.joining ?? false} />
    : <InvitationEmailPreview draft={view} label={screenName.email} editors={options.editors} />;

  /** The file pickers and the logo's placing dialog, rendered once wherever the studio is. */
  const files = (
    <>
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
          onLogo?.();
        }}
      />
    </>
  );

  return {
    summary,
    saved,
    draft,
    view,
    editable,
    set,
    pickColor,
    logoColors: draft?.logo ? logoColors : [],
    active,
    setActive,
    editorFor,
    draw,
    screenName,
    files,
    nameValid,
    photoMissing,
    dirty: staged.dirty,
    saving: staged.saving,
    error: staged.error,
    discard: () => {
      setActive(null);
      staged.discard();
    },
    submit: (force = false) => {
      setActive(null);
      return staged.submit(force);
    },
    logo: {
      upload: () => fileInput.current?.click(),
      place: () => draft?.logo && setPlacing({ src: draft.logo }),
      remove: () => set({ logo: null }),
    },
  };
}

export type BrandStudio = ReturnType<typeof useBrandStudio>;

/** The logo as it shows, a click away from a new one, with placing and removing beside it once there is one. */
/** In `lg`, `children` (the company's name on Home) sits beside the logo, above its actions. */
export function BrandLogoControl({ studio, size = "md", tour, children }: { studio: BrandStudio; size?: "md" | "lg"; tour?: string; children?: ReactNode }) {
  const t = useTranslations("auth.brandStudio");
  const logo = studio.draft?.logo ?? null;
  const disabled = !studio.editable || studio.saving;
  return (
    <div data-tour={tour} className={cn("flex items-center", size === "lg" ? "gap-5" : "gap-3")}>
      <button
        type="button"
        aria-label={logo ? t("replace") : t("upload")}
        disabled={disabled}
        onClick={studio.logo.upload}
        className={cn(
          "group/logo relative grid shrink-0 place-items-center overflow-hidden rounded-control bg-inlay outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none",
          size === "lg" ? "size-[88px]" : "size-14",
        )}
      >
        {logo ? (
          <>
            <Image src={logo} alt="" width={88} height={88} unoptimized className="size-full bg-card object-contain" />
            <span aria-hidden className="absolute inset-0 grid place-items-center bg-black/55 text-white opacity-0 transition-opacity group-hover/logo:opacity-100 group-focus-visible/logo:opacity-100">
              <Upload className="size-5" />
            </span>
          </>
        ) : (
          <Upload className="size-5 text-muted-foreground" />
        )}
      </button>
      {size === "lg" ? (
        <div className="grid min-w-0 flex-1 gap-1.5">
          {children}
          <div className="-ms-2.5 flex flex-wrap items-center">
            <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={studio.logo.upload}>
              <Upload />
              {logo ? t("replace") : t("upload")}
            </Button>
            {logo ? (
              <>
                <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={studio.logo.place}>
                  <Crosshair />
                  {t("placeIt")}
                </Button>
                <Button type="button" variant="ghost" size="sm" className="hover:text-destructive" disabled={disabled} onClick={studio.logo.remove}>
                  <Trash2 />
                  {t("remove")}
                </Button>
              </>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {logo ? null : (
            <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={studio.logo.upload}>
              {t("upload")}
            </Button>
          )}
          {logo ? (
            <>
              <Button type="button" variant="ghost" size="icon-sm" className="ms-auto text-muted-foreground" aria-label={t("placeIt")} title={t("placeIt")} disabled={disabled} onClick={studio.logo.place}>
                <Crosshair />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" aria-label={t("remove")} title={t("remove")} disabled={disabled} onClick={studio.logo.remove}>
                <Trash2 />
              </Button>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
