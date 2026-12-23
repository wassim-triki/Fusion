"use client";

import type { CSSProperties, ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  Activity, ArrowLeftRight, Briefcase, Building2, CalendarDays, ChevronDown, ChevronUp, ClipboardList, Clock, GripVertical, Joins, Landmark,
  LogOut, MapPin, Monitor, RotateCw, Route, Scale, TreePalm, TrendingUp, Users, UsersRound, Wrench,
} from "@repo/ds/icons";
import type { OrgChartPersonDto } from "@repo/api";
import { usePhoto } from "@repo/api/query";
import { Spinner, cn } from "@repo/ds";
import { useFormat } from "@repo/ds/lib/use-format";
import {
  divisionHue, isPlaceholder, openRolesOf, parentOf, sizeOf,
  type Layout, type LayoutNode, type LensValue, type OrgTree,
} from "../model/org-chart-model";

export interface CardContext {
  tree: OrgTree;
  /** The colour under Colour, as a ring on each face; none by default. */
  lensOf?: (id: string) => LensValue | null;
  /** Leaders whose team is closed. */
  folded: Set<string>;
  /** Leaders whose team is loading, and those whose team didn't load (a windowed chart). */
  loading?: Set<string>;
  failed?: Set<string>;
  /** The team the person in hand would join if dropped now. */
  landing?: string | null;
  /** Whether the viewer may drag this person to another team. */
  movable?: (employeeKey: string) => boolean;
  /** Absent on a still chart: teams don't open. */
  onToggleFold?: (id: string) => void;
}

const px = (size: number) => ({ "--z": `${size}px` }) as CSSProperties;

/** `person` stands in for someone not loaded on a windowed chart (a search hit). */
export function OrgAvatar({ id, size, ctx, person: shown }: { id: string; size: number; ctx: Pick<CardContext, "tree" | "lensOf">; person?: OrgChartPersonDto }) {
  const person = ctx.tree.people.get(id) ?? shown;
  const color = ctx.lensOf?.(id)?.color;
  return (
    <span aria-hidden className={cn("oc-av", color && "oc-hue")} style={{ ...px(size), ...(color ? { "--h": color } : {}) } as CSSProperties}>
      {person?.photoUrl ? <OrgPhoto photoUrl={person.photoUrl} initials={person.initials} /> : person?.initials}
    </span>
  );
}

/** Initials until the photo has loaded; only people with a photo touch the photo cache. */
function OrgPhoto({ photoUrl, initials }: { photoUrl: string; initials: string }) {
  const photo = usePhoto(photoUrl);
  // An object URL from the API client: nothing for next/image to optimise.
  // eslint-disable-next-line @next/next/no-img-element
  return photo ? <img src={photo} alt="" decoding="async" draggable={false} /> : <>{initials}</>;
}

/** What a division does, read from its name (English or French); a building when the name doesn't say. */
const DIVISION_ICONS: [RegExp, typeof Building2][] = [
  [/energ|énerg|power|industr|electric|électr/i, Activity],
  [/infrastr|transport|road|route|logisti|supply/i, Route],
  [/financ|account|compta|treasur/i, Landmark],
  [/people|human|humain|talent|\bhr\b|\brh\b/i, UsersRound],
  [/legal|juridi|risk|risque|compliance|audit/i, Scale],
  [/tech|software|digital|numéri|data|\bit\b|informati/i, Monitor],
  [/sales|commerc|market|growth|vente/i, TrendingUp],
  [/project|projet|deliver|operation|opération/i, ClipboardList],
  [/engineer|ingén|mainten|production|manufact/i, Wrench],
  [/corporate|service|support|admin/i, Briefcase],
];
const divisionIcon = (name: string | null | undefined) => DIVISION_ICONS.find(([words]) => words.test(name ?? ""))?.[1] ?? Building2;

/** A division's badge: its colour and what it does. People above the divisions carry the company's colour. */
export function DivisionMark({ tree, person, size, className }: { tree: OrgTree; person: OrgChartPersonDto; size: number; className?: string }) {
  const hue = divisionHue(tree, person.unit?.divisionId);
  const Icon = hue ? divisionIcon(person.unit?.divisionName) : Users;
  return (
    <span aria-hidden className={cn("oc-mark", className)} style={{ ...px(size), ...(hue ? { "--h": hue } : {}) } as CSSProperties}><Icon /></span>
  );
}

function LeadFace({ id, size, mark, ctx }: { id: string; size: number; mark: number; ctx: CardContext }) {
  return (
    <span className="relative flex-none">
      <OrgAvatar id={id} size={size} ctx={ctx} />
      <DivisionMark tree={ctx.tree} person={ctx.tree.people.get(id)!} size={mark} className="oc-on-face" />
    </span>
  );
}

const Pill = ({ tone, icon, children }: { tone?: string; icon: ReactNode; children: ReactNode }) => (
  <span className="oc-pill" style={tone ? ({ "--k": tone } as CSSProperties) : undefined}>{icon}<span>{children}</span></span>
);

/** The one thing happening to someone: a move waiting or coming, a join, a last day, or leave they are on. */
export function Happening({ person, tree }: { person: OrgChartPersonDto; tree: OrgTree }) {
  const t = useTranslations("orgChart.card");
  const format = useFormat();
  const flag = tree.flags.get(person.employeeKey);
  if (flag) {
    const date = flag.seat ? format.parts(flag.date, { month: "short", year: "numeric" }) : format.date(flag.date);
    if (flag.waiting) return <Pill tone="var(--identity-4)" icon={<Clock />}>{flag.waiting.by ? t("waitingFor", { name: flag.waiting.by.split(" ")[0]! }) : t("waiting")}</Pill>;
    if (flag.kind === "move") return <Pill tone="var(--identity-4)" icon={<ArrowLeftRight />}>{t("move", { date })}</Pill>;
    if (flag.kind === "leave") return <Pill tone="var(--destructive)" icon={<LogOut />}>{t("leave", { date })}</Pill>;
    return <Pill icon={<Joins />}>{t("join", { date })}</Pill>;
  }
  if (person.leave?.now) {
    return <Pill tone="var(--identity-2)" icon={<TreePalm />}>{person.leave.back ? t("onLeave", { date: format.date(person.leave.back) }) : t("onLeaveOpen")}</Pill>;
  }
  return null;
}

/** Whether anything is happening to someone, for what a card shows in its place. */
const isBusy = (person: OrgChartPersonDto, tree: OrgTree) => tree.flags.has(person.employeeKey) || !!person.leave?.now;

function Name({ person, ctx }: { person: OrgChartPersonDto; ctx: CardContext }) {
  const t = useTranslations("orgChart.card");
  const tag = person.employeeKey === ctx.tree.viewerKey ? t("you") : person.isNew && !ctx.tree.ghosts.has(person.employeeKey) ? t("new") : null;
  return <span className="oc-nm"><b>{person.displayName}</b>{tag ? <em>{tag}</em> : null}</span>;
}

function Grip({ id, ctx }: { id: string; ctx: CardContext }) {
  const t = useTranslations("orgChart.card");
  if (!ctx.movable?.(id)) return null;
  // Not a button: a press here starts the card's drag (the stage drags from anything but a button).
  return <span className="oc-grip" title={t("drag")} aria-hidden><GripVertical /></span>;
}

/** A leader: face, name and job, with their team's strip along the bottom to open or close it. */
function LeadCard({ id, focus, ctx }: { id: string; focus: boolean; ctx: CardContext }) {
  const person = ctx.tree.people.get(id)!;
  return (
    <>
      <span className="oc-id">
        <LeadFace id={id} size={focus ? 78 : 62} mark={focus ? 30 : 26} ctx={ctx} />
        <span className="oc-t">
          <Name person={person} ctx={ctx} />
          {person.jobTitle ? <span className="oc-job">{person.jobTitle}</span> : null}
          <Happening person={person} tree={ctx.tree} />
        </span>
      </span>
      <Grip id={id} ctx={ctx} />
      <TeamStrip id={id} ctx={ctx} />
    </>
  );
}

function TeamStrip({ id, ctx }: { id: string; ctx: CardContext }) {
  const t = useTranslations("orgChart.card");
  const { tree, folded, onToggleFold } = ctx;
  if (ctx.landing === id) return <span className="oc-foot oc-here"><span>{t("moveHere")}</span></span>;
  const closed = folded.has(id);
  const team = (tree.kids.get(id) ?? []).filter((kid) => !isPlaceholder(kid) && !tree.ghosts.has(kid));
  const faces = closed ? [...team].sort((a, b) => Number(!tree.people.get(a)?.photoUrl) - Number(!tree.people.get(b)?.photoUrl)).slice(0, 3) : [];
  const count = sizeOf(tree, id);
  const failed = ctx.failed?.has(id);
  const inside = (
    <>
      {faces.length ? <span className="oc-faces">{faces.map((kid) => <OrgAvatar key={kid} id={kid} size={26} ctx={{ tree }} />)}</span> : null}
      <span>{failed ? t("teamFailed") : count ? t("people", { count }) : t("openRoles", { count: openRolesOf(tree, id).length })}</span>
      {onToggleFold ? (
        <span className="oc-end">
          {ctx.loading?.has(id) ? <Spinner className="size-4" aria-label={t("loadingTeam")} /> : failed ? <RotateCw /> : closed ? <ChevronDown /> : <ChevronUp />}
        </span>
      ) : null}
    </>
  );
  if (!onToggleFold) return <span className="oc-foot">{inside}</span>;
  return (
    <button type="button" className="oc-foot" aria-expanded={!closed} title={failed ? undefined : closed ? t("showTeam") : t("foldTeam")}
      onClick={(event) => { event.stopPropagation(); onToggleFold(id); }}>
      {inside}
    </button>
  );
}

/** Someone who leads no one: what is happening to them, or their place and start year. */
function PersonCard({ id, ctx }: { id: string; ctx: CardContext }) {
  const t = useTranslations("orgChart.card");
  const person = ctx.tree.people.get(id)!;
  return (
    <>
      <OrgAvatar id={id} size={54} ctx={ctx} />
      <span className="oc-t">
        <Name person={person} ctx={ctx} />
        {person.jobTitle ? <span className="oc-job">{person.jobTitle}</span> : null}
        {isBusy(person, ctx.tree) ? <Happening person={person} tree={ctx.tree} /> : person.workLocation || person.startYear ? (
          <span className="oc-facts">
            {person.workLocation ? <span><MapPin /><i>{person.workLocation}</i></span> : null}
            {person.startYear ? <span className="flex-none"><CalendarDays /><i>{t("since", { year: String(person.startYear) })}</i></span> : null}
          </span>
        ) : null}
      </span>
      <Grip id={id} ctx={ctx} />
    </>
  );
}

/** A manager above the focus. */
function ChainCard({ id, ctx }: { id: string; ctx: CardContext }) {
  const person = ctx.tree.people.get(id)!;
  return (
    <>
      <LeadFace id={id} size={54} mark={24} ctx={ctx} />
      <span className="oc-t">
        <Name person={person} ctx={ctx} />
        {person.jobTitle ? <span className="oc-job">{person.jobTitle}</span> : null}
      </span>
    </>
  );
}

/** An open role: a dashed place in the team it is for. */
function RoleCard({ id, ctx }: { id: string; ctx: CardContext }) {
  const t = useTranslations("orgChart.role");
  const format = useFormat();
  const role = ctx.tree.roles.get(id)!;
  return (
    <>
      <span className="oc-well" style={px(54)}><Briefcase /></span>
      <span className="oc-t">
        <span className="oc-nm"><b>{role.jobTitle}</b></span>
        <Pill icon={role.status === "OnHold" ? <Clock /> : <CalendarDays />}>
          {role.status === "OnHold" ? t("onHold")
            : role.targetStartDate ? t("openFrom", { date: format.parts(role.targetStartDate, { month: "long" }) }) : t("kind")}
        </Pill>
      </span>
    </>
  );
}

/** People outside the viewer's slice of the chart, as a count; on a windowed chart, the rest of a team to load. */
function MoreCard({ id, ctx }: { id: string; ctx: CardContext }) {
  const t = useTranslations("orgChart.card");
  const parent = parentOf(ctx.tree, id)!;
  const count = ctx.tree.folds.get(parent) ?? 0;
  return (
    <>
      <span className="oc-well" style={px(54)}>{ctx.loading?.has(parent) ? <Spinner className="size-5" aria-label={t("loadingTeam")} /> : <Users />}</span>
      <span className="oc-t">
        <span className="oc-nm"><b>{t("more", { count })}</b></span>
        {ctx.tree.loadable.has(parent) ? <span className="oc-job">{t("moreLoad")}</span> : null}
      </span>
    </>
  );
}

/** Whole company: a manager with how many they lead; their people's faces are drawn over the card's grid. */
function OverviewCard({ id, ctx }: { id: string; ctx: CardContext }) {
  const t = useTranslations("orgChart.card");
  const person = ctx.tree.people.get(id)!;
  const parent = parentOf(ctx.tree, id);
  const director = !parent || !parentOf(ctx.tree, parent);
  return (
    <span className="oc-id">
      {director ? <LeadFace id={id} size={50} mark={26} ctx={ctx} /> : <OrgAvatar id={id} size={50} ctx={ctx} />}
      <span className="oc-t">
        <Name person={person} ctx={ctx} />
        {person.jobTitle ? <span className="oc-job">{person.jobTitle}</span> : null}
      </span>
      {ctx.landing === id ? <span className="oc-here">{t("moveHere")}</span>
        : ctx.loading?.has(id) ? <Spinner className="size-5" aria-label={t("loadingTeam")} />
        : <span className="oc-count" title={t("people", { count: sizeOf(ctx.tree, id) })}>{sizeOf(ctx.tree, id)}</span>}
    </span>
  );
}

/** Whole company: one person's face, an open role, or how many more a card stands for. */
export function FaceDot({ id, rest, ctx }: { id: string; rest?: number; ctx: CardContext }) {
  if (rest) return <span className="oc-av oc-rest" style={px(40)}>+{rest}</span>;
  if (ctx.tree.roles.has(id)) return <span className="oc-well" style={px(40)}><Briefcase /></span>;
  return <OrgAvatar id={id} size={40} ctx={ctx} />;
}

/** What a card of each kind holds. */
export function CardBody({ id, node, ctx }: { id: string; node: LayoutNode; ctx: CardContext }) {
  switch (node.kind) {
    case "focus": return <LeadCard id={id} focus ctx={ctx} />;
    case "lead": return <LeadCard id={id} focus={false} ctx={ctx} />;
    case "chain": return <ChainCard id={id} ctx={ctx} />;
    case "role": return <RoleCard id={id} ctx={ctx} />;
    case "more": return <MoreCard id={id} ctx={ctx} />;
    case "ov": return <OverviewCard id={id} ctx={ctx} />;
    case "pc": return <PersonCard id={id} ctx={ctx} />;
  }
}

/** A card's frame on the canvas; states (`oc-sel`, `oc-dim`…) are the chart's own. */
export const cardClass = (node: LayoutNode, id: string, tree: OrgTree) =>
  cn("oc-node oc-card rounded-surface bg-card", `oc-${node.kind}`, tree.ghosts.has(id) && "oc-ghost");
export const placed = (box: { x: number; y: number; w: number; h: number }): CSSProperties =>
  ({ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h });

/** Teams' surfaces, under the cards. */
export function Trays({ layout, dimmed }: { layout: Layout; dimmed?: (ids: string[]) => boolean }) {
  return layout.trays.map((tray) => (
    <div key={`tray:${tray.id}`} aria-hidden data-oc-tray={tray.id ?? undefined}
      className={cn("oc-node oc-tray", dimmed?.(tray.ids) && "oc-dim")} style={placed(tray)} />
  ));
}

/** A still chart: every card and line, nothing to press. */
export function StillCards({ layout, ctx, cardProps, body }: {
  layout: Layout;
  ctx: CardContext;
  cardProps?: (id: string, index: number) => { className?: string; style?: CSSProperties };
  /** Draws a card's inside in place of the chart's own; undefined keeps it. */
  body?: (id: string) => ReactNode | undefined;
}) {
  return (
    <>
      <svg className="oc-edges" width="1" height="1" aria-hidden>
        {layout.edges.map((edge) => <path key={edge.key} d={edge.d} />)}
      </svg>
      <Trays layout={layout} />
      {[...layout.nodes].map(([id, node], index) => {
        const own = cardProps?.(id, index);
        return (
          <div key={id} className={cn(cardClass(node, id, ctx.tree), own?.className)} style={{ ...placed(node), ...own?.style }}>
            {body?.(id) ?? <CardBody id={id} node={node} ctx={ctx} />}
          </div>
        );
      })}
    </>
  );
}
