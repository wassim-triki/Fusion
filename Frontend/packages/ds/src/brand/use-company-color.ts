"use client";

import { useEffect } from "react";
import { BRAND_COOKIE, BRAND_STYLE_ID, brandCookieValue, brandFromCookie } from "./brand-style";
import { brandCss, isBrandColor, type SidebarStyle } from "./palette";

function cookieSidebar(): SidebarStyle {
  const value = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${BRAND_COOKIE}=`))
    ?.slice(BRAND_COOKIE.length + 1);
  return brandFromCookie(value).sidebar;
}

/**
 * Puts the colour and sidebar style on the page now and in the cookie the next page renders from. Sign-in knows only
 * the colour: without a style the one the cookie has stays.
 */
export function applyCompanyColor(color: string | null, sidebar?: SidebarStyle): void {
  const brand = { color: isBrandColor(color) ? color.toLowerCase() : null, sidebar: sidebar ?? cookieSidebar() };
  let style = document.getElementById(BRAND_STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = BRAND_STYLE_ID;
    document.body.appendChild(style);
  }
  const css = brandCss(brand.color, undefined, brand.sidebar);
  if (style.textContent !== css) style.textContent = css;
  const value = brandCookieValue(brand);
  document.cookie = value
    ? `${BRAND_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`
    : `${BRAND_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

/**
 * Keeps the page in the company's colour and sidebar style once they are known (`undefined` while they load leaves
 * the page as the server rendered it, from the cookie).
 */
export function useCompanyColor(color: string | null | undefined, sidebar?: SidebarStyle): void {
  useEffect(() => {
    if (color === undefined) return;
    applyCompanyColor(color, sidebar);
  }, [color, sidebar]);
}
