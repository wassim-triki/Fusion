import { useSettingsSectionName } from "@repo/ds/shell";

/** Performance's sections in Fusion Settings, in order (the server decides which a person sees). */
export const PERFORMANCE_SETTINGS_SECTIONS = [
  { id: "rating-scale", label: "Rating scale" },
  { id: "competencies", label: "Competencies" },
  { id: "reviews", label: "Reviews" },
  { id: "planning", label: "Planning" },
] as const;

/** The sections that share one settings record: saving one changes the version of both (B-071 D7). */
export const CYCLE_SETTINGS_SECTIONS = ["reviews", "planning"] as const;

/** A Performance section's name in the person's language, before the server's list arrives. */
export function usePerformanceSettingsLabel(): (id: string) => string {
  const name = useSettingsSectionName();
  return (id) => name({ id, label: PERFORMANCE_SETTINGS_SECTIONS.find((section) => section.id === id)?.label ?? "Settings" });
}
