"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useFusionUpcoming, useFusionWork, useGuidance, useTenantSummary } from "@repo/api/query";
import { AROUND_SPOTS, AROUND_TOUR, Tours, resolveFusionAttentionModules, useAuth, useCompanySetup, type Tour } from "@repo/auth";

/**
 * Around Fusion (B-583): the one tour that starts by itself, on a person's first Home visit. Four stops over the frame,
 * shaped by who they are: whoever runs the company's setup ends on its guide ("Start here"); everyone else starts from
 * their Home's band. A joiner gets it the moment they arrive, over their welcome (user 2026-12-20: "so she knows what she's
 * going to do"). Help › Learn Fusion has it after that.
 */
export function AroundFusion() {
  const t = useTranslations("home.tour");
  const { user } = useAuth();
  const setup = useCompanySetup();
  const company = useTenantSummary().data?.name;
  const { guidance, pending } = useGuidance({ enabled: Boolean(user?.tenantId) });
  // Home's own queries (shared, not fetched twice): the tour starts on a settled Home, not over its skeleton.
  const modules = resolveFusionAttentionModules(user);
  const work = useFusionWork(modules, { enabled: Boolean(user?.tenantId) });
  const upcoming = useFusionUpcoming(modules, { enabled: Boolean(user?.tenantId) });
  const loading = work.modules.some((module) => module.status === "loading") || upcoming.isLoading;
  const settled = useSettledHome(!loading);
  const waits = pending || !settled || setup.guide.pending || setup.finished;

  const tour = useMemo<Tour>(() => {
    const frame = [
      { anchor: AROUND_SPOTS.modules, title: t("modulesTitle"), body: t("modulesBody") },
      { anchor: AROUND_SPOTS.search, title: t("searchTitle"), body: t("searchBody") },
      { anchor: AROUND_SPOTS.ask, title: t("askTitle"), body: t("askBody"), round: true },
    ];
    return {
      id: AROUND_TOUR,
      finished: t("finished"),
      // Only its own start waits: from Help it runs at once.
      auto: !waits,
      path: /^\/$/,
      steps: setup.show
        ? [...frame, { anchor: AROUND_SPOTS.setup, title: t("setupTitle"), body: t("setupBody", { company: company ?? "" }) }]
        : [{ anchor: AROUND_SPOTS.today, title: t("todayTitle"), body: t("todayBody") }, ...frame],
    };
  }, [t, setup.show, company, waits]);

  return <Tours tours={[tour]} />;
}

const SETTLE_POLL_MS = 200;
const SETTLE_AT_MOST_MS = 8000;

/** True once Home's data are in and its last skeletons (the band's corner, the year) are gone, or after 8 seconds. */
function useSettledHome(loaded: boolean) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!loaded || settled) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const busy = document.querySelector("main [data-slot='skeleton']");
      if (!busy || Date.now() - started > SETTLE_AT_MOST_MS) {
        window.clearInterval(timer);
        setSettled(true);
      }
    }, SETTLE_POLL_MS);
    return () => window.clearInterval(timer);
  }, [loaded, settled]);
  return settled;
}
