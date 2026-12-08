import type { ReactElement } from "react";
import type { RenderOptions, RenderResult } from "@testing-library/react";
import { renderWithIntl as renderWithDsIntl } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import authEn from "@repo/auth/messages/en.json";
import performanceUiEn from "@repo/performance-ui/messages/en.json";
import en from "../../messages/en.json";

/** The shell's English catalogue as the app serves it: @repo/ds's, @repo/auth's and @repo/performance-ui's merged with its own. */
export const shellMessages = { en: { ...dsEn, ...authEn, ...performanceUiEn, ...en } };

/** `render` with the shell's English catalogue. */
export function renderWithIntl(ui: ReactElement, options: RenderOptions = {}): RenderResult {
  return renderWithDsIntl(ui, { locale: "en", messages: shellMessages.en, ...options });
}
