"use client";

import "@/app/(pages)/organization/org-chart.css";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { OrgChartDto, OrgChartPersonDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Users } from "@repo/ds/icons";
import { useOrgChart } from "../api/use-org-chart";
import { LeadCard, PersonCard, RoleCard, type CardContext } from "./org-chart-cards";
import { boundsOf, buildTree, createLens, edgePath, isLead, isMore, isRole, layoutChart, type LensWords } from "../model/org-chart-model";

export interface TeamPreviewPerson { key: string; name: string; title: string | null }

const NEWCOMER = "newcomer";
/** Cards under the manager, the new person and open roles included: three rows of two, the last one "N more", so a big
 *  team never makes the card taller than the page around it. */
const SLOTS = 6;
/** What the top card holds that a preview doesn't (px). */
const LEAD_TRIM = 44;

const person = (who: TeamPreviewPerson, managerKey: string | null, extra?: Partial<OrgChartPersonDto>): OrgChartPersonDto => ({
  employeeKey: who.key, displayName: who.name, initials: who.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase(),
  jobTitle: who.title, unit: null, workLocation: null, workEmail: null, startYear: null, startDate: null, isNew: false,
  managerKey, dottedLineManagerKeys: [], directCount: 0, totalCount: 0, photoUrl: null, ...extra,
});

/**
 * A manager's team on the org chart's own cards and layout (B-615), still and fitted to its width. The people come
 * from the org chart itself when the viewer may read it, so each card is as rich as there (photo, place, start year,
 * the division's colour); otherwise from the names Add people already has. The person being added sits first, dashed
 * and marked New, in their unit and place.
 */
export function TeamPreview({ manager, members, more, moreLabel, roles, newcomer, focus, maxScale = 1 }: {
  manager: TeamPreviewPerson & { unit: string | null };
  members: TeamPreviewPerson[];
  /** Reports beyond `members`, and how to say it. */
  more: number;
  moreLabel: (count: number) => string;
  roles: { id: string; title: string }[];
  /** Add people's person-to-be, dashed and marked New; none on a profile. */
  newcomer?: { name: string; title: string | null; joining: boolean; place: string | null; startYear: number | null };
  /** A profile's person (B-632): drawn selected, and first among the team when they are in it. */
  focus?: string;
  /** The largest the cards are drawn (1 = the org chart's own size); a profile keeps them smaller. */
  maxScale?: number;
}) {
  const tOrg = useTranslations("orgChart");
  const chart = useOrgChart().data;
  const { tree, rest } = useMemo(() => {
    const real = chart?.people.find((item) => item.employeeKey === manager.key) ?? null;
    const reports = real ? chart!.people.filter((item) => item.managerKey === real.employeeKey) : [];
    const room = Math.max(0, SLOTS - (newcomer ? 1 : 0) - roles.length);
    const everyone = real ? reports.map((item) => ({ ...item, directCount: 0, totalCount: 0 })) : members.map((member) => person(member, manager.key));
    const pool = [...everyone.filter((item) => item.employeeKey === focus), ...everyone.filter((item) => item.employeeKey !== focus)];
    const all = real ? reports.length : members.length + more;
    // Leave the last slot to "N more" when not everyone fits.
    const shown = pool.slice(0, all > room ? Math.max(0, room - 1) : room);
    const rest = all - shown.length;
    const head = real
      ? { ...real, managerKey: null, directCount: real.directCount + (newcomer ? 1 : 0), totalCount: real.totalCount + (newcomer ? 1 : 0) }
      : person(manager, null, { directCount: members.length + more + (newcomer ? 1 : 0), totalCount: members.length + more + (newcomer ? 1 : 0),
          unit: manager.unit ? { id: "unit", name: manager.unit, divisionId: null, divisionName: null } : null });
    const dto: OrgChartDto = {
      asOf: "", unitLevel: "Division", scope: "Tenant", viewerKey: null, window: null,
      people: [
        head,
        ...(newcomer ? [person({ key: NEWCOMER, name: newcomer.name, title: newcomer.title }, manager.key, {
          isNew: newcomer.joining, unit: head.unit, workLocation: newcomer.place, startYear: newcomer.startYear,
        })] : []),
        ...shown,
      ],
      folded: rest > 0 ? [{ parentKey: manager.key, count: rest, loadable: false }] : [],
      openRoles: roles.map((role) => ({ id: role.id, jobTitle: role.title, managerKey: manager.key, unit: null, targetStartDate: null, status: "Open" as const })),
    };
    const built = buildTree(dto);
    // The newcomer (or the profile's person) first, where the eye lands: buildTree sorts by name.
    const lead = newcomer ? NEWCOMER : focus;
    const kids = built.kids.get(manager.key) ?? [];
    if (lead && kids.includes(lead)) built.kids.set(manager.key, [lead, ...kids.filter((id) => id !== lead)]);
    return { tree: built, rest };
  }, [chart, manager, members, more, roles, newcomer, focus]);
  const layout = useMemo(() => {
    const laid = layoutChart(tree, { view: "company", focus: null, folded: new Set(), unfolded: new Set() });
    // The manager sits as the chart's top card, sized for more than a preview holds: trimmed from the top, so its
    // bottom edge and the lines to the team stay where they are.
    for (const node of laid.nodes.values()) if (node.kind === "lead" && node.top) { node.y += LEAD_TRIM; node.h -= LEAD_TRIM; }
    return laid;
  }, [tree]);
  const lensWords = useMemo<LensWords>(() => ({
    leadership: tOrg("lens.leadership"),
    tenure: [tOrg("lens.tenure0"), tOrg("lens.tenure1"), tOrg("lens.tenure2"), tOrg("lens.tenure3")],
    span: [tOrg("lens.span0"), tOrg("lens.span1"), tOrg("lens.span2")],
    review: [tOrg("lens.review0"), tOrg("lens.review1"), tOrg("lens.review2"), tOrg("lens.review3"), tOrg("lens.review4"), tOrg("lens.review5")],
  }), [tOrg]);
  const division = useMemo(() => createLens(tree, "division", lensWords, ""), [tree, lensWords]);
  const ctx: CardContext = {
    // The division's colour on every ring, as the chart draws it; a team without one (names only) in the first hue.
    tree, lensKey: "division", lensOf: (id) => division(id) ?? { key: "team", label: "", color: "var(--identity-1)" }, folded: new Set(), loading: new Set(),
    onCopyEmail: () => undefined, movable: false, onToggleFold: () => undefined,
  };

  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setWidth(el.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const b = boundsOf(layout.nodes);
  const s = width ? Math.min(maxScale, width / (b.x1 - b.x0 + 16)) : 0;

  return (
    <div aria-hidden className="org-stage-frame rounded-inset bg-section p-4">
      <div ref={frame} className="oc-stage oc-preview-team cursor-default" style={{ height: s ? (b.y1 - b.y0) * s : 240 }}>
        {s ? (
          <div className="oc-world pointer-events-none" style={{ transform: `translate(${(width - (b.x1 - b.x0) * s) / 2 - b.x0 * s}px, ${-b.y0 * s}px) scale(${s})` }}>
            <svg className="oc-edges" width={Math.max(1, b.x1 + 80)} height={Math.max(1, b.y1 + 80)}>
              {layout.edges.map((edge) => <path key={`${edge.from}>${edge.to}`} d={edgePath(edge, layout.nodes.get(edge.to)!)} />)}
            </svg>
            {[...layout.nodes].map(([id, node]) => {
              const lens = ctx.lensOf(id);
              return (
                <div key={id}
                  className={cn("oc-node bg-card", node.kind === "lead" ? cn("oc-lead rounded-surface", node.top && "oc-top") : "oc-pc rounded-surface",
                    node.kind === "more" && "oc-more", node.kind === "role" && "oc-role", id === NEWCOMER && "oc-ghost oc-sel", id === focus && "oc-sel")}
                  style={{ transform: `translate(${node.x}px, ${node.y}px)`, width: node.w, height: node.h, ...(lens?.color ? { ["--lc" as string]: lens.color } : {}) }}>
                  {isLead(tree, id) ? <LeadCard id={id} ctx={ctx} />
                    : isMore(id) ? <><span className="oc-well rounded-control"><Users /></span><span className="oc-t"><b>{moreLabel(rest)}</b></span></>
                    : isRole(id) ? <RoleCard id={id} ctx={ctx} />
                    : <PersonCard id={id} ctx={ctx} />}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
