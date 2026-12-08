"use client";

import { useEffect, type ReactNode } from "react";
import type { FusionSettingsSection } from "@repo/api";
import { useSettingsSections } from "@repo/api/query";
import { SettingsHistory, SettingsPage } from "@repo/ds/shell";
import { useCoreSettingsLabel } from "./core-settings";
import { PageFailure } from "@repo/auth";
import { sectionShape, type SectionShape } from "./section-skeletons";

const HISTORY_ID = "change-history";

/**
 * Opens one Core HR section once the server says the person may see it. A section they can't view, or an unknown
 * address, sends them to their first allowed section (Preferences when there is none).
 */
export function CoreSettingsSectionHost({
  id,
  render,
  shape: given,
}: {
  id: string;
  render: (section: FusionSettingsSection) => ReactNode;
  /** The page's own loading shape when it isn't the section's (a role's page, Administrators). */
  shape?: SectionShape;
}) {
  const shape = given ?? sectionShape(id);
  const coreSettingsLabel = useCoreSettingsLabel();
  const sections = useSettingsSections("core");
  const section = sections.data?.find((candidate) => candidate.id === id);
  const history = sections.data?.find((candidate) => candidate.id === HISTORY_ID);
  const historyHref = history && id !== HISTORY_ID ? `${history.path}?section=${encodeURIComponent(id)}` : undefined;
  const fallback = sections.data && !section ? (sections.data[0]?.path ?? "/settings") : null;

  useEffect(() => {
    if (fallback) window.location.replace(fallback);
  }, [fallback]);

  if (sections.isError) {
    return (
      <SettingsPage title={coreSettingsLabel(id)}>
        <PageFailure error={sections.error} onRetry={() => void sections.refetch()} headingLevel={2} />
      </SettingsPage>
    );
  }
  return section ? <SettingsHistory href={historyHref}>{render(section)}</SettingsHistory> : (
    <SettingsPage title={coreSettingsLabel(id)} loading wide={shape.width === "wide"} studio={shape.width === "studio"} skeleton={shape.body} />
  );
}

/** `/core/settings` opens the person's first Core HR section. */
export function CoreSettingsIndex() {
  const sections = useSettingsSections("core");
  const first = sections.data ? (sections.data[0]?.path ?? "/settings") : null;
  useEffect(() => {
    if (first) window.location.replace(first);
  }, [first]);
  return <SettingsPage title="Core HR" loading />;
}
