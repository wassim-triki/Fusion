"use client";

import { useEffect, useState } from "react";
import {
  createCompanyBrandApi,
  createPlatformApiClient,
  persistLanguageCookie,
  readLanguageCookie,
  type PublicCompanyBrandDto,
} from "@repo/api";
import { applyCompanyColor } from "@repo/ds/brand";

/**
 * The company sign-in wears (B-176, B-542): the one the address names, read by the page's server from the host, else
 * none (Fusion's own). Pending from the first render when there is one, so Fusion's side never flashes first. Its
 * colour goes on the page; when this browser has no language yet, the page switches to the company's.
 */
export function useSignInBrand(
  company: string | null,
  locale: string,
): { value: PublicCompanyBrandDto | null; pending: boolean } {
  const [state, setState] = useState<{ value: PublicCompanyBrandDto | null; pending: boolean }>({
    value: null,
    pending: Boolean(company),
  });

  useEffect(() => {
    if (!company) {
      setState({ value: null, pending: false });
      return;
    }
    setState((current) => ({ ...current, pending: true }));
    const controller = new AbortController();
    createCompanyBrandApi(createPlatformApiClient())
      .company(company, controller.signal)
      .then((brand) => {
        applyCompanyColor(brand.color);
        setState({ value: brand, pending: false });
        if (!readLanguageCookie() && brand.language !== locale) {
          persistLanguageCookie(brand.language);
          // Only when the cookie took: a browser that refuses cookies would otherwise reload forever.
          if (readLanguageCookie() === brand.language) window.location.reload();
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        applyCompanyColor(null);
        setState({ value: null, pending: false });
      });
    return () => controller.abort();
  }, [company, locale]);

  return state;
}
