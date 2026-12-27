import { ar } from "./ar";
import { en } from "./en";
import { fr } from "./fr";
import type { Content, Lang } from "./types";

export { LANGS, type Content, type Lang } from "./types";

const CONTENT: Record<Lang, Content> = { en, fr, ar };

export function contentFor(lang: Lang): Content {
  return CONTENT[lang];
}

export const dirOf = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr");

export type Page = "" | "privacy" | "terms";

/** English sits at the root, French and Arabic under `/fr` and `/ar` (D-153). */
export function pathFor(lang: Lang, page: Page = ""): string {
  const base = lang === "en" ? "" : `/${lang}`;
  return page ? `${base}/${page}` : base || "/";
}

/** Where Fusion lives: `app.<domain>` once hosted (D-153). */
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
export const SIGN_IN_URL = `${APP_URL}/auth/company`;

/** Where a demo request is written to; none until the site is hosted, and the form says nothing was sent. */
export const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "";

export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}
