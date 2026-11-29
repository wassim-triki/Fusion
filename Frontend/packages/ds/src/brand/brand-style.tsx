import { brandCss, isBrandColor, isSidebarStyle, type SidebarStyle } from "./palette";

/**
 * The cookie that carries the company's colour and sidebar style to the server, so a page renders in them from the
 * first paint: `rrggbb`, then `.tinted` or `.filled` when the sidebar isn't graphite (`.filled` alone for Fusion's colour).
 */
export const BRAND_COOKIE = "fusion-brand";

/** The id of the global brand stylesheet, which `useCompanyColor` updates in place. */
export const BRAND_STYLE_ID = "fusion-brand";

export interface CookieBrand {
  color: string | null;
  sidebar: SidebarStyle;
}

/** What a {@link BRAND_COOKIE} value names; anything that isn't a colour or a style reads as Fusion's. */
export function brandFromCookie(value: string | null | undefined): CookieBrand {
  const [hex = "", style] = (value ?? "").split(".");
  const color = `#${hex}`;
  return { color: isBrandColor(color) ? color.toLowerCase() : null, sidebar: isSidebarStyle(style) ? style : "graphite" };
}

/** The {@link BRAND_COOKIE} value for a brand; empty for Fusion's own. */
export function brandCookieValue({ color, sidebar }: CookieBrand): string {
  const hex = isBrandColor(color) ? color.slice(1).toLowerCase() : "";
  return sidebar === "graphite" ? hex : `${hex}.${sidebar}`;
}

/**
 * The company's brand as a stylesheet. Rendered by each app's root layout from {@link BRAND_COOKIE}; renders nothing
 * for Fusion's own (the cookie is client-written, so it is checked here).
 */
export function BrandStyle({ cookie }: { cookie: string | null | undefined }) {
  const { color, sidebar } = brandFromCookie(cookie);
  return <style id={BRAND_STYLE_ID} dangerouslySetInnerHTML={{ __html: brandCss(color, undefined, sidebar) }} />;
}
