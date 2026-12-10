"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { newReviewRoundHref } from "@/lib/performance-routes";
import { PageSkeleton } from "@repo/ds/shell";
import { SettingsSectionSkeleton } from "@/features/settings/section-skeletons";
import {
  OneOnOnesSkeleton,
  SeriesSkeleton,
} from "@/features/performance/components/one-on-ones/one-on-one-skeletons";
import {
  FeedbackPageSkeleton,
  RequestSkeleton,
  TeamWorkspaceSkeleton,
  WorkspaceSkeleton,
} from "./workspace-skeletons";

/** Static pending UI only; importing this cannot start a workspace query. */
export function PerformanceRouteSkeleton({ label }: { label?: string }) {
  const pathname = usePathname();
  const path = pathname.replace(/^\/performance(?=\/|$)/, "") || "/";
  const t = useTranslations("common.PagesLoading");
  let skeleton;
  const settingsSection = /^\/settings\/([^/]+)$/.exec(path)?.[1];
  if (settingsSection) skeleton = <SettingsSectionSkeleton id={settingsSection} />;
  else if (path === "/one-on-ones") skeleton = <OneOnOnesSkeleton />;
  else if (path.startsWith("/one-on-ones/")) skeleton = <SeriesSkeleton />;
  // A plan opened directly lies over Team (D-109).
  else if (path === "/team" || /^\/cycles\/[^/]+\/plans\//.test(path)) skeleton = <TeamWorkspaceSkeleton />;
  else if (path === "/feedback") skeleton = <FeedbackPageSkeleton />;
  else if (path === "/year/setup") skeleton = <PageSkeleton rows={5} width="wide" />;
  else if (path === "/reviews") skeleton = <WorkspaceSkeleton />;
  else if (path.startsWith("/feedback/requests/"))
    skeleton = <RequestSkeleton />;
  else if (path.startsWith("/reviews/peer-requests/"))
    skeleton = <PageSkeleton rows={5} />;
  else if (path === newReviewRoundHref())
    skeleton = <PageSkeleton rows={5} width="wide" />;
  else if (path.startsWith("/reviews/"))
    skeleton = <PageSkeleton rows={7} width="wide" />;
  else skeleton = <PageSkeleton rows={4} label={t("loading")} />;
  return (
    <div aria-busy aria-label={label}>
      {skeleton}
    </div>
  );
}
