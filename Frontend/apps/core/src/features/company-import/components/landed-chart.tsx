"use client";

import "@/app/(pages)/organization/org-chart.css";
import "./import-chart.css";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import type { OrgChartDto } from "@repo/api";
import { cn } from "@repo/ds";
import { LeadCard, PersonCard, type CardContext } from "@/features/org-chart/components/org-chart-cards";
import { boundsOf, buildTree, createLens, edgePath, isLead, layoutChart, type LensWords } from "@/features/org-chart/model/org-chart-model";
import { useOrgChart } from "@/features/org-chart/api/use-org-chart";

const NOBODY: OrgChartDto = { asOf: "", unitLevel: "Division", scope: "Tenant", viewerKey: null, people: [], folded: [], openRoles: [], window: null };

/**
 * The proof once it's in (B-602): the top of the company on the org chart's own cards, the same ones the review
 * showed before it came in, now read from Fusion itself. Still, fitted to its frame; the full chart is one click away.
 */
export function LandedChart({ enter }: { enter?: boolean }) {
  const t = useTranslations("companyImport.bring");
  const tOrg = useTranslations("orgChart");
  const chart = useOrgChart().data;
  const tree = useMemo(() => buildTree(chart ?? NOBODY), [chart]);
  const folded = useMemo(() => new Set([...tree.kids.keys()].filter((key) => !tree.roots.includes(key))), [tree]);
  const layout = useMemo(() => layoutChart(tree, { view: "company", focus: null, folded, unfolded: new Set() }), [tree, folded]);
  const lensWords = useMemo<LensWords>(() => ({
    leadership: tOrg("lens.leadership"),
    tenure: [tOrg("lens.tenure0"), tOrg("lens.tenure1"), tOrg("lens.tenure2"), tOrg("lens.tenure3")],
    span: [tOrg("lens.span0"), tOrg("lens.span1"), tOrg("lens.span2")],
    review: [tOrg("lens.review0"), tOrg("lens.review1"), tOrg("lens.review2"), tOrg("lens.review3"), tOrg("lens.review4"), tOrg("lens.review5")],
  }), [tOrg]);
  const lensOf = useMemo(() => createLens(tree, "division", lensWords, new Date().toISOString().slice(0, 10)), [tree, lensWords]);
  const ctx: CardContext = { tree, lensKey: "division", lensOf, folded, loading: new Set(), onCopyEmail: () => undefined, movable: false, onToggleFold: () => undefined };

  const frame = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ s: number; x: number; y: number } | null>(null);
  const b = boundsOf(layout.nodes);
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
          <svg className="oc-edges" width={Math.max(1, b.x1 + 80)} height={Math.max(1, b.y1 + 80)}>
            {layout.edges.map((edge) => <path key={`${edge.from}>${edge.to}`} d={edgePath(edge, layout.nodes.get(edge.to)!)} />)}
          </svg>
          {[...layout.nodes].map(([id, node], i) => {
            const lens = lensOf(id);
            return (
              <div key={id}
                className={cn("oc-node bg-card", node.kind === "lead" ? cn("oc-lead rounded-surface", node.top && "oc-top") : "oc-pc rounded-surface", id === tree.viewerKey && "oc-you",
                  enter && "animate-in fade-in-0 fill-mode-both duration-500")}
                style={{ transform: `translate(${node.x}px, ${node.y}px)`, width: node.w, height: node.h, animationDelay: enter ? `${400 + i * 90}ms` : undefined, ...(lens?.color ? ({ "--lc": lens.color } as CSSProperties) : {}) }}>
                {isLead(tree, id) ? <LeadCard id={id} ctx={ctx} /> : <PersonCard id={id} ctx={ctx} />}
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
