import { useLocale } from "next-intl";
import { ApiError } from "@repo/api";
import { useSay, type Say } from "@repo/ds/lib/say";

/** The catalogue in the person's language. */
export function useSettingsSay(): Say {
  return useSay("settings");
}

/**
 * A failed save in one line. The service words its refusals in English, so they read as sent in English and as the
 * section's own line in other languages.
 */
export function useSaveFailure(): (error: unknown, fallback: string) => string | null {
  const locale = useLocale();
  return (error, fallback) => {
    if (!error) return null;
    return locale === "en" && error instanceof ApiError && error.status < 500 && error.errors[0] ? error.errors[0] : fallback;
  };
}
