import type { ApiClient } from "./types";
import type { FusionTenantSummaryDto } from "./fusion-navigation";

/** The languages a company can speak by default. */
export type CompanyLanguage = "en" | "fr" | "ar";

/** What the save does with the logo: keep the current one, replace it with `logoPng`, or remove it. */
export type LogoChange = "keep" | "replace" | "remove";

/** The brand studio's one save (B-176); nothing changes for anyone until it succeeds. */
export interface SaveCompanyBrandRequest {
  name: string;
  /** `#rrggbb`, or null for Fusion's own colour. */
  color: string | null;
  language: CompanyLanguage;
  logo: LogoChange;
  /** A PNG as base64 (a data URL is fine), read only when `logo` is "replace". */
  logoPng?: string | null;
  /** The sign-in page's optional sentence (B-210); empty clears it. */
  welcomeLine: string | null;
  /** The rest of the brand (B-585), sent whole on every save. */
  look: CompanyBrandLookRequest;
  /** What the save does with the cover photo; any cover but a photo lets the stored one go. */
  coverPhoto: LogoChange;
  /** A JPEG or PNG as base64 (a data URL is fine), read only when `coverPhoto` is "replace". */
  coverPhotoData?: string | null;
}

/** The look as the brand panel sends it; a null text is Fusion's wording, a pattern only goes with a pattern cover. */
export interface CompanyBrandLookRequest {
  sidebarStyle: CompanySidebarStyle;
  cover: CompanyCoverKind;
  coverPattern: CompanyCoverPattern | null;
  coverLayout: CompanyCoverLayout;
  signInHeadline: string | null;
  joinHeading: string | null;
  emailSender: string | null;
  emailHeader: CompanyEmailHeader;
  invitationSubject: string | null;
  invitationHeading: string | null;
  invitationIntro: string | null;
  invitationButton: string | null;
  emailFooter: string | null;
}

export interface BrandEmailPreviewRequest {
  name: string;
  color: string | null;
  language: CompanyLanguage;
  hasLogo: boolean;
  /** The draft look; one that wouldn't save renders in Fusion's words. */
  look?: CompanyBrandLookRequest;
}

/** The real invitation email in the draft brand; the logo shows as `cid:<logoContentId>`. */
export interface BrandEmailPreviewDto {
  subject: string;
  html: string;
  logoContentId: string;
  /** Who the inbox says it's from. */
  sender: string | null;
}

/** How the app's sidebar wears the company (B-585). */
export type CompanySidebarStyle = "graphite" | "tinted" | "filled";
/** Sign-in's cover: none keeps Fusion's drawing in the company colour. */
export type CompanyCoverKind = "none" | "band" | "pattern" | "photo";
export type CompanyCoverPattern = "dots" | "lines" | "waves";
/** Beside the sign-in card, or behind the whole page. */
export type CompanyCoverLayout = "beside" | "behind";
export type CompanyEmailHeader = "left" | "center" | "band";

/**
 * Everything else a company makes its own (B-585); a null text is Fusion's wording. Sign-in and join texts take
 * `{company}`; the invitation's take `{first}` and `{company}`.
 */
export interface CompanyBrandLookDto {
  sidebarStyle: CompanySidebarStyle;
  cover: CompanyCoverKind;
  coverPattern: CompanyCoverPattern | null;
  coverLayout: CompanyCoverLayout;
  /** API-relative photo address with its version; null without a photo cover. */
  coverPhotoUrl: string | null;
  signInHeadline: string | null;
  joinHeading: string | null;
  emailSender: string | null;
  emailHeader: CompanyEmailHeader;
  invitationSubject: string | null;
  invitationHeading: string | null;
  invitationIntro: string | null;
  invitationButton: string | null;
  emailFooter: string | null;
}

/** Sign-in's cover as anyone may see it. */
export interface PublicCompanyCoverDto {
  kind: CompanyCoverKind;
  pattern: CompanyCoverPattern | null;
  layout: CompanyCoverLayout;
  photoUrl: string | null;
}

/** A company's brand as its sign-in page shows it, before anyone signs in. */
export interface PublicCompanyBrandDto {
  name: string;
  slug: string;
  color: string | null;
  logoUrl: string | null;
  language: CompanyLanguage;
  /** One sentence the company wrote for its sign-in page; null shows none. */
  welcomeLine: string | null;
  /** Sign-in's heading in place of Fusion's, with `{company}` still to fill; null keeps Fusion's. */
  signInHeadline: string | null;
  /** The invitation page's heading, with `{company}` still to fill; null keeps Fusion's. */
  joinHeading: string | null;
  cover: PublicCompanyCoverDto;
}

export const companyBrandPaths = {
  save: () => "/identity/brand",
  emailPreview: () => "/identity/brand/email-preview",
  company: (slug: string) => `/identity/brand/companies/${encodeURIComponent(slug)}`,
} as const;

export const companyBrandQueryKeys = {
  company: (slug: string) => ["company-brand", "public", slug] as const,
  emailPreview: (request: BrandEmailPreviewRequest) => ["company-brand", "email-preview", request] as const,
};

export function createCompanyBrandApi(client: ApiClient) {
  return {
    save: (request: SaveCompanyBrandRequest) => client.put<FusionTenantSummaryDto>(companyBrandPaths.save(), request),
    emailPreview: (request: BrandEmailPreviewRequest, signal?: AbortSignal) =>
      client.post<BrandEmailPreviewDto>(companyBrandPaths.emailPreview(), request, { signal }),
    company: (slug: string, signal?: AbortSignal) =>
      client.get<PublicCompanyBrandDto>(companyBrandPaths.company(slug), { signal }),
  };
}

export type CompanyBrandApi = ReturnType<typeof createCompanyBrandApi>;
