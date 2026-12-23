"use client";

import "@/app/(pages)/organization/org-chart.css";
import "./import-chart.css";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { OrgChartDto } from "@repo/api";
import { StillCards, type CardContext } from "@/features/org-chart/components/org-chart-cards";
import { boundsOf, buildTree, layoutChart } from "@/features/org-chart/model/org-chart-model";
import { useOrgChart } from "@/features/org-chart/api/use-org-chart";

const NOBODY: OrgChartDto = { asOf: "", unitLevel: "Division", scope: "Tenant", viewerKey: null, people: [], folded: [], openRoles: [], window: null };

/**
 * The proof once it's in (B-602): the top of the company on the org chart's own cards, the same ones the review
 * showed before it came in, now read from Fusion itself. Still, fitted to its frame; the full chart is one click away.
 */
export function LandedChart({ enter }: { enter?: boolean }) {
  const t = useTranslations("companyImport.bring");
  const chart = useOrgChart().data;
  const tree = useMemo(() => buildTree(chart ?? NOBODY), [chart]);
  const folded = useMemo(() => new Set([...tree.kids.keys()].filter((key) => !tree.roots.includes(key))), [tree]);
  const layout = useMemo(() => layoutChart(tree, { view: "cards", focus: null, folded, unfolded: new Set() }), [tree, folded]);
  const ctx: CardContext = { tree, folded: layout.folded };

  const frame = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ s: number; x: number; y: number } | null>(null);
  const b = boundsOf(layout);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      const s = Math.min(1, (width - 24) / (b.x1 - b.x0), (height - 24) / (b.y1 - b.y0));
      setFit({ s, x: (width - (b.x1 - b.x0) * s) / 2 - b.x0 * s, y: (height - (b.y1 - b.y0) * s) / 2 - b.y0 * s });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [b.x0, b.x1, b.y0, b.y1, chart]);

  return (
    <section aria-label={t("chart")} ref={frame} className="relative min-h-[22rem] overflow-hidden">
      {fit && chart ? (
        <div className="oc-world pointer-events-none" style={{ transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.s})` }} aria-hidden>
          <StillCards layout={layout} ctx={ctx} cardProps={(_, index) => (enter
            ? { className: "animate-in fade-in-0 fill-mode-both duration-500", style: { animationDelay: `${400 + index * 90}ms` } } : {})} />
        </div>
      ) : null}
    </section>
  );
}
