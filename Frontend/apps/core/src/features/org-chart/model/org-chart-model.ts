import type { OrgChartChangeDto, OrgChartDto, OrgChartOpenRoleDto, OrgChartPersonDto, ReviewProgressPersonDto } from "@repo/api";
import type { DatedChart } from "./org-chart-history";
import { centerOn, elbow, type Bounds, type Camera, type Viewport } from "@repo/ds/chart";

// The people org chart's model, ported from the accepted B-811 drawing (direction B): one card per person, a manager's
// people together on one surface, sub-teams beside it, and the whole company as managers with their people's faces.

/** Around someone, the whole company, or every card (the still charts: previews and the import). */
export type OrgView = "focus" | "company" | "cards";
export type LensKey = "division" | "location" | "tenure" | "span" | "review" | "none";
/** Tenure and Span of control read HR-only facts (the full start date, everyone's team size). */
export const HR_LENSES: LensKey[] = ["tenure", "span"];

/** Placeholder child that stands for people outside the viewer's slice (DirectReports scope). */
const MORE = "more:";
export const moreId = (parentKey: string) => `${MORE}${parentKey}`;
export const isMore = (id: string) => id.startsWith(MORE);

/** An open role: a dashed Hiring card in its manager's line, after the people. */
const ROLE = "role:";
export const roleId = (id: string) => `${ROLE}${id}`;
export const isRole = (id: string) => id.startsWith(ROLE);
/** Cards that stand for no one yet: placeholders and open roles. */
export const isPlaceholder = (id: string) => isMore(id) || isRole(id);

/** What HR sees coming for someone after the chart's date: the first upcoming change only. */
export interface UpcomingFlag {
  kind: "join" | "leave" | "move";
  date: string;
  /** The manager they join or move to. */
  managerKey: string | null;
  /** A manager's seat on a past day, kept until they join (B-654). */
  seat?: boolean;
  /** Asked for, not approved yet; `by` is the approver, when there is only one. */
  waiting?: { by: string | null };
}

/** A move someone asked for that no one has approved yet. */
export interface WaitingMove { employeeKey: string; date: string; managerKey: string; by: string | null }

export interface OrgTree {
  people: Map<string, OrgChartPersonDto>;
  /** People who join later: dashed cards under their manager, outside every count. */
  ghosts: Set<string>;
  flags: Map<string, UpcomingFlag>;
  /** Open roles on the chart, by node id (`role:<id>`). */
  roles: Map<string, OrgChartOpenRoleDto>;
  /** Visible children per person: people, then open roles, the `more:` placeholder last. */
  kids: Map<string, string[]>;
  /** Hidden people counted under a visible person. */
  folds: Map<string, number>;
  /** People whose folded count the viewer may load (a windowed chart). */
  loadable: Set<string>;
  /** Leaders none of whose team is loaded yet: they show folded, and opening them loads the team. */
  unopened: Set<string>;
  roots: string[];
  viewerKey: string | null;
  /** People below each leader, folded ones included; joiners to come and open roles are not counted. */
  sizes: Map<string, number>;
  /** Every division by name, so a division keeps its colour as branches load. */
  divisions: { id: string; name: string }[];
}

const byName = (a: OrgChartPersonDto, b: OrgChartPersonDto) => a.displayName.localeCompare(b.displayName);

const FLAG_KIND = { Join: "join", Leave: "leave", Move: "move" } as const;

/**
 * A windowed chart with the branches loaded since: everyone once, and each fold recounted from the whole-company
 * totals, so a count shrinks as its people load. Every window carries its chains, so everyone keeps theirs.
 */
export function mergeWindows(base: OrgChartDto, branches: OrgChartDto[]): OrgChartDto {
  if (!branches.length) return base;
  const people = new Map(base.people.map((person) => [person.employeeKey, person]));
  for (const branch of branches) {
    for (const person of branch.people) if (!people.has(person.employeeKey)) people.set(person.employeeKey, person);
  }
  const parents = new Set<string>();
  const loadable = new Set<string>();
  for (const part of [base, ...branches]) {
    for (const fold of part.folded) {
      parents.add(fold.parentKey);
      if (fold.loadable) loadable.add(fold.parentKey);
    }
  }
  const loadedBelow = new Map<string, number>();
  for (const person of people.values()) {
    if (person.managerKey) loadedBelow.set(person.managerKey, (loadedBelow.get(person.managerKey) ?? 0) + 1 + person.totalCount);
  }
  const folded = [...parents]
    .filter((key) => people.has(key))
    .map((key) => ({ parentKey: key, count: people.get(key)!.totalCount - (loadedBelow.get(key) ?? 0), loadable: loadable.has(key) }))
    .filter((fold) => fold.count > 0);
  return { ...base, people: [...people.values()], folded };
}

/**
 * The reporting tree as of the chart's date. With `upcoming` (HR's changes after that date), joiners whose manager is
 * on the chart come in as ghosts, and the first change coming for each person is flagged; then moves still waiting.
 */
export function buildTree(chart: OrgChartDto, upcoming: OrgChartChangeDto[] = [], waiting: WaitingMove[] = []): OrgTree {
  const people = new Map(chart.people.map((person) => [person.employeeKey, person]));
  const ghosts = new Set<string>();
  const flags = new Map<string, UpcomingFlag>();
  // Managers still to come on a past day (B-654): dashed seats with their date, outside every count.
  for (const seat of (chart as DatedChart).seats ?? []) {
    people.set(seat.employeeKey, seat);
    ghosts.add(seat.employeeKey);
    flags.set(seat.employeeKey, { kind: "join", date: seat.joins, managerKey: seat.managerKey, seat: true });
  }
  for (const change of [...upcoming].sort((a, b) => a.date.localeCompare(b.date))) {
    if (flags.has(change.employeeKey)) continue;
    if (change.kind === "Join") {
      if (people.has(change.employeeKey) || !change.person || !change.managerKey || !people.has(change.managerKey)) continue;
      people.set(change.employeeKey, { ...change.person, managerKey: change.managerKey, dottedLineManagerKeys: [] });
      ghosts.add(change.employeeKey);
    } else if (!people.has(change.employeeKey)) continue;
    flags.set(change.employeeKey, { kind: FLAG_KIND[change.kind], date: change.date, managerKey: change.managerKey });
  }
  for (const { employeeKey, date, managerKey, by } of waiting) {
    if (people.has(employeeKey) && !flags.has(employeeKey)) flags.set(employeeKey, { kind: "move", date, managerKey, waiting: { by } });
  }
  const kids = new Map<string, string[]>();
  const roots: OrgChartPersonDto[] = [];
  for (const person of [...people.values()].sort(byName)) {
    const manager = person.managerKey && people.has(person.managerKey) ? person.managerKey : null;
    if (!manager) {
      roots.push(person);
      continue;
    }
    kids.set(manager, [...(kids.get(manager) ?? []), person.employeeKey]);
  }
  const roles = new Map<string, OrgChartOpenRoleDto>();
  for (const role of chart.openRoles ?? []) {
    if (!people.has(role.managerKey)) continue;
    roles.set(roleId(role.id), role);
    kids.set(role.managerKey, [...(kids.get(role.managerKey) ?? []), roleId(role.id)]);
  }
  const folds = new Map<string, number>();
  const loadable = new Set<string>();
  const unopened = new Set<string>();
  for (const fold of chart.folded) {
    if (!people.has(fold.parentKey)) continue;
    folds.set(fold.parentKey, fold.count);
    if (fold.loadable) {
      loadable.add(fold.parentKey);
      if (!(kids.get(fold.parentKey) ?? []).some((kid) => !isRole(kid))) {
        unopened.add(fold.parentKey);
        continue;
      }
    }
    kids.set(fold.parentKey, [...(kids.get(fold.parentKey) ?? []), moreId(fold.parentKey)]);
  }
  const sizes = new Map<string, number>();
  const size = (id: string): number => {
    const known = sizes.get(id);
    if (known !== undefined) return known;
    sizes.set(id, 0);
    const total = (kids.get(id) ?? []).filter((kid) => !isPlaceholder(kid))
      .reduce((sum, kid) => sum + size(kid) + (ghosts.has(kid) ? 0 : 1), folds.get(id) ?? 0);
    sizes.set(id, total);
    return total;
  };
  for (const id of [...kids.keys(), ...folds.keys()]) size(id);
  const divisions = new Map((chart.window?.divisions ?? []).map((division) => [division.id, division]));
  if (!chart.window) {
    for (const { unit } of people.values()) {
      if (unit?.divisionId) divisions.set(unit.divisionId, { id: unit.divisionId, name: unit.divisionName ?? "" });
    }
  }
  roots.sort((a, b) => b.totalCount - a.totalCount || byName(a, b));
  return {
    people, ghosts, flags, roles, kids, folds, loadable, unopened, sizes,
    divisions: [...divisions.values()].sort((a, b) => a.name.localeCompare(b.name)),
    roots: roots.map((person) => person.employeeKey), viewerKey: chart.viewerKey,
  };
}

export const isLead = (tree: OrgTree, id: string) =>
  !isPlaceholder(id) && ((tree.kids.get(id)?.length ?? 0) > 0 || tree.unopened.has(id));

/** How many people someone leads, their teams included. */
export const sizeOf = (tree: OrgTree, id: string) => tree.sizes.get(id) ?? 0;

/** The team a card stands for when someone is dropped on it: a leader's own, or the one the person is in. */
export const teamOf = (tree: OrgTree, id: string) => (isLead(tree, id) ? id : parentOf(tree, id));

/** A division's hue, the same on its mark and under Colour. */
export function divisionHue(tree: OrgTree, divisionId: string | null | undefined): string | null {
  const index = tree.divisions.findIndex((division) => division.id === divisionId);
  return index < 0 ? null : `var(--identity-${(index % MAX_HUES) + 1})`;
}

/** A leader's open roles, in their line. */
export const openRolesOf = (tree: OrgTree, id: string) => (tree.kids.get(id) ?? []).filter(isRole);

export function parentOf(tree: OrgTree, id: string): string | null {
  if (isMore(id)) return id.slice(MORE.length);
  if (isRole(id)) return tree.roles.get(id)?.managerKey ?? null;
  const manager = tree.people.get(id)?.managerKey ?? null;
  return manager && tree.people.has(manager) ? manager : null;
}

/** The managers above someone, top of the company first. */
export function chainOf(tree: OrgTree, id: string): string[] {
  const chain: string[] = [];
  const seen = new Set([id]);
  for (let up = parentOf(tree, id); up && !seen.has(up); up = parentOf(tree, up)) {
    seen.add(up);
    chain.unshift(up);
  }
  return chain;
}

/** The person and everyone up to the top: the line search lights. */
export function litLine(tree: OrgTree, id: string | null): Set<string> {
  if (!id || !tree.people.has(id)) return new Set();
  return new Set([...chainOf(tree, id), id]);
}

export function isInBranchOf(tree: OrgTree, id: string, leader: string): boolean {
  return id === leader || chainOf(tree, id).includes(leader);
}

// ── Lenses ──────────────────────────────────────────────────────────────

export interface LensValue {
  key: string;
  label: string;
  /** A CSS colour when the lens colours cards; null when it only labels them. */
  color: string | null;
}

/** Colour only for six or fewer categories (identity hues); with more, cards carry the label and the legend filters. */
const MAX_HUES = 6;

export interface LensWords {
  leadership: string;
  /** Under a year, 1 to 3 years, 3 to 5 years, 5 years or more. */
  tenure: [string, string, string, string];
  /** 1 to 3 direct reports, 4 to 7, 8 or more. */
  span: [string, string, string];
  /** Late, then the review's steps in order: self-assessment, manager review, calibration, ready to release, released. */
  review: [string, string, string, string, string, string];
}

/** An ordered scale: one hue, stronger with each step (the canvas's tenure ramp). */
const ramp = (percent: number) => `color-mix(in oklab, var(--identity-1) ${percent}%, var(--card))`;
const TENURE_STEPS = [30, 55, 80, 100];
const SPAN_STEPS = [40, 70, 100];
/** Steps still under way ramp up; a released review reads as done, a late one as needing attention. */
const REVIEW_COLORS = ["var(--destructive)", ramp(30), ramp(55), ramp(80), ramp(100), "var(--success)"];
const REVIEW_STEP: Partial<Record<ReviewProgressPersonDto["state"], number>> = {
  SelfAssessment: 1, ManagerAssessment: 2, Calibration: 3, ReadyToFinalize: 4, Finalized: 5,
};
const YEAR_MS = 365.25 * 24 * 3600 * 1000;

/** Whole years between two yyyy-mm-dd dates, as a fraction. */
export const yearsBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / YEAR_MS;

/** Ordered lenses list their legend in scale order, categories by name. */
export const isOrderedLens = (lens: LensKey) => lens === "tenure" || lens === "span" || lens === "review";

/** Review progress comes from Performance, keyed by employee; people it doesn't return stay neutral. */
export function createLens(tree: OrgTree, lens: LensKey, words: LensWords, asOf: string,
  review?: ReadonlyMap<string, ReviewProgressPersonDto>): (id: string) => LensValue | null {
  if (lens === "none") return () => null;
  if (lens === "review") {
    return (id) => {
      const progress = tree.ghosts.has(id) ? undefined : review?.get(id);
      const step = progress ? (progress.isOverdue ? 0 : REVIEW_STEP[progress.state]) : undefined;
      return step === undefined ? null : { key: `r${step}`, label: words.review[step]!, color: REVIEW_COLORS[step]! };
    };
  }
  if (lens === "tenure") {
    return (id) => {
      const start = tree.ghosts.has(id) ? null : tree.people.get(id)?.startDate;
      if (!start) return null;
      const years = yearsBetween(start, asOf);
      const step = years < 1 ? 0 : years < 3 ? 1 : years < 5 ? 2 : 3;
      return { key: `t${step}`, label: words.tenure[step], color: ramp(TENURE_STEPS[step]!) };
    };
  }
  if (lens === "span") {
    // Team size is a leader's fact; everyone else stays neutral.
    return (id) => {
      const direct = tree.people.get(id)?.directCount ?? 0;
      if (!direct) return null;
      const step = direct <= 3 ? 0 : direct <= 7 ? 1 : 2;
      return { key: `s${step}`, label: words.span[step], color: ramp(SPAN_STEPS[step]!) };
    };
  }
  if (lens === "location") {
    return (id) => {
      const place = tree.people.get(id)?.workLocation;
      return place ? { key: place, label: place, color: null } : null;
    };
  }
  const colored = tree.divisions.length <= MAX_HUES;
  return (id) => {
    const person = tree.people.get(id);
    if (!person?.unit) return null;
    const division = person.unit.divisionId;
    if (!division) return { key: "lead", label: words.leadership, color: colored ? "var(--primary)" : null };
    return { key: division, label: person.unit.divisionName ?? "", color: colored ? divisionHue(tree, division) : null };
  };
}

// ── Layout ──────────────────────────────────────────────────────────────

/** Card and gap sizes from the drawing (B-811): the focus card, leads, the chain above, people, then the whole-company cards. */
export const G = {
  FW: 348, FH: 168, LW: 292, LH: 148, CW: 264, CH: 86, PW: 250, PH: 86,
  GX: 28, GY: 42, CG: 22, PAD: 10, GAP: 8,
  OW: 310, OH: 78, IN: 26, OG: 26, FACE: 40, STEP: 47, FACES: 6,
};
/** Whole company: a manager's card shows this many faces, then "+N". */
const MAX_FACES = 60;

export type NodeKind = "focus" | "lead" | "pc" | "chain" | "more" | "role" | "ov";
interface Box { x: number; y: number; w: number; h: number }
export interface LayoutNode extends Box { kind: NodeKind }
/** A manager's people who lead no one, together on one surface. `id` is the manager; null for people with none. */
export interface Tray extends Box { id: string | null; ids: string[] }
/** Whole company: someone shown as a face in a manager's card (`of`); `rest` counts the people a "+N" stands for. */
export interface Face extends Box { of: string; rest?: number }
export interface LayoutEdge { key: string; from: string; to: string[]; d: string }
export interface Layout {
  nodes: Map<string, LayoutNode>;
  trays: Tray[];
  faces: Map<string, Face>;
  edges: LayoutEdge[];
  /** Leaders on the chart whose team is closed. */
  folded: Set<string>;
  root: string | null;
}

export interface LayoutState {
  view: OrgView;
  focus: string | null;
  /** Teams the viewer closed. */
  folded: Set<string>;
  /** Around someone: sub-teams the viewer opened. */
  unfolded: Set<string>;
  /** Someone a link opened on: first in their team. */
  first?: string | null;
  /** Whole company: people picked out, never left behind a "+N". */
  raised?: ReadonlySet<string> | null;
}

/** A card with everything under it, placed from its own top left corner; `ax` is the card's centre. */
interface Block {
  w: number;
  h: number;
  ax: number;
  nodes: [string, LayoutNode][];
  trays: Tray[];
  lines: { from: string; to: string[]; x1: number; y1: number; x2: number; y2: number }[];
}

function shift(block: Block, dx: number, dy: number): Block {
  const move = <T extends Box>(box: T): T => ({ ...box, x: box.x + dx, y: box.y + dy });
  return {
    ...block,
    ax: block.ax + dx,
    nodes: block.nodes.map(([id, node]) => [id, move(node)]),
    trays: block.trays.map(move),
    lines: block.lines.map((line) => ({ ...line, x1: line.x1 + dx, y1: line.y1 + dy, x2: line.x2 + dx, y2: line.y2 + dy })),
  };
}

const columnsFor = (count: number) => (count <= 3 ? 1 : count <= 6 ? 2 : count <= 9 ? 3 : count <= 12 ? 4 : count <= 20 ? 5 : 6);
const kindOf = (id: string): NodeKind => (isMore(id) ? "more" : isRole(id) ? "role" : "pc");

function trayBlock(manager: string | null, ids: string[], maxColumns: number): Block {
  const columns = Math.min(columnsFor(ids.length), maxColumns);
  const w = 2 * G.PAD + columns * G.PW + (columns - 1) * G.GAP;
  const h = 2 * G.PAD + Math.ceil(ids.length / columns) * (G.PH + G.GAP) - G.GAP;
  return {
    w, h, ax: w / 2, lines: [], trays: [{ id: manager, ids, x: 0, y: 0, w, h }],
    nodes: ids.map((id, i) => [id, {
      x: G.PAD + (i % columns) * (G.PW + G.GAP), y: G.PAD + Math.floor(i / columns) * (G.PH + G.GAP), w: G.PW, h: G.PH, kind: kindOf(id),
    }]),
  };
}

export function layoutChart(tree: OrgTree, state: LayoutState): Layout {
  return state.view === "company" ? layoutCompany(tree, state.first, state.raised) : layoutCards(tree, state);
}

/** Someone's direct line, with a link's person first in it. */
function lineOf(tree: OrgTree, id: string, first?: string | null): string[] {
  const kids = tree.kids.get(id) ?? [];
  return first && kids.includes(first) ? [first, ...kids.filter((kid) => kid !== first)] : kids;
}

/** Cards: around someone (their team, the managers beside them, the chain above), or every card for the still charts. */
function layoutCards(tree: OrgTree, state: LayoutState): Layout {
  const around = state.view === "focus" && !!state.focus && tree.people.has(state.focus);
  const root = around ? (isLead(tree, state.focus!) ? state.focus! : parentOf(tree, state.focus!) ?? state.focus!) : null;
  const folded = new Set<string>();
  const isOpen = (id: string) => !tree.unopened.has(id)
    && (around && id !== root ? state.unfolded.has(id) : !state.folded.has(id));

  function block(id: string): Block {
    const focus = id === root;
    const w = focus ? G.FW : G.LW;
    const h = focus ? G.FH : G.LH;
    const own: [string, LayoutNode] = [id, { x: 0, y: 0, w, h, kind: focus ? "focus" : "lead" }];
    if (!isOpen(id)) {
      folded.add(id);
      return { w, h, ax: w / 2, nodes: [own], trays: [], lines: [] };
    }
    const kids = lineOf(tree, id, state.first);
    const team = kids.filter((kid) => !isLead(tree, kid));
    const parts = [
      ...(team.length ? [{ to: team, block: trayBlock(id, team, around ? 6 : 2) }] : []),
      ...kids.filter((kid) => isLead(tree, kid)).map((kid) => ({ to: [kid], block: block(kid) })),
    ];
    let x = 0;
    const placed = parts.map((part) => {
      const at = shift(part.block, x, h + G.GY);
      x += part.block.w + G.GX;
      return { to: part.to, block: at };
    });
    const span = x - G.GX;
    const middle = (placed[0]!.block.ax + placed.at(-1)!.block.ax) / 2;
    const left = Math.max(0, w / 2 - middle);
    const ax = middle + left;
    own[1].x = ax - w / 2;
    const below = placed.map((part) => ({ to: part.to, block: shift(part.block, left, 0) }));
    return {
      w: Math.max(span + left, ax + w / 2),
      h: h + G.GY + Math.max(...parts.map((part) => part.block.h)),
      ax,
      nodes: [own, ...below.flatMap((part) => part.block.nodes)],
      trays: below.flatMap((part) => part.block.trays),
      lines: [
        ...below.map((part) => ({ from: id, to: part.to, x1: ax, y1: h, x2: part.block.ax, y2: h + G.GY })),
        ...below.flatMap((part) => part.block.lines),
      ],
    };
  }

  const blocks: Block[] = [];
  const add = (part: Block) => blocks.push(part);
  if (root && isLead(tree, root)) {
    const chain = chainOf(tree, root);
    const top = chain.length ? chain.length * (G.CH + G.CG) - G.CG + G.GY : 0;
    const parent = chain.at(-1);
    const others = parent ? (tree.kids.get(parent) ?? []).filter((kid) => kid !== root && isLead(tree, kid)) : [];
    const half = Math.floor(others.length / 2);
    const beside = [...others.slice(0, half), root, ...others.slice(half)];
    // Managers sit side by side; an open team below only pushes the ones it would run into.
    const reach: number[] = [];
    let centre = 0;
    for (const id of beside) {
      const part = block(id);
      const rows = new Map<number, [number, number]>();
      for (const box of [...part.nodes.map(([, node]) => node), ...part.trays]) {
        const row = box.y < G.FH ? 0 : 1;
        const [from, to] = rows.get(row) ?? [Infinity, -Infinity];
        rows.set(row, [Math.min(from, box.x), Math.max(to, box.x + box.w)]);
      }
      const x = blocks.length ? Math.max(...[...rows].map(([row, [from]]) => (reach[row] ?? -Infinity) + G.GX - from)) : 0;
      for (const [row, [, to]] of rows) reach[row] = Math.max(reach[row] ?? -Infinity, x + to);
      const placed = shift(part, x, top);
      if (id === root) centre = placed.ax;
      add(placed);
    }
    chain.forEach((id, i) => {
      const y = i * (G.CH + G.CG);
      const next = chain[i + 1];
      add({
        w: G.CW, h: G.CH, ax: centre, trays: [], nodes: [[id, { x: centre - G.CW / 2, y, w: G.CW, h: G.CH, kind: "chain" }]],
        lines: next
          ? [{ from: id, to: [next], x1: centre, y1: y + G.CH, x2: centre, y2: y + G.CH + G.CG }]
          : beside.map((kid, k) => ({ from: id, to: [kid], x1: centre, y1: top - G.GY, x2: blocks[k]!.ax, y2: top })),
      });
    });
  } else {
    const tops = root ? [root] : tree.roots;
    const loose = tops.filter((id) => !isLead(tree, id));
    let x = 0;
    for (const part of [...tops.filter((id) => isLead(tree, id)).map(block), ...(loose.length ? [trayBlock(null, loose, 6)] : [])]) {
      add(shift(part, x, 0));
      x += part.w + 2 * G.GX;
    }
  }

  return {
    nodes: new Map(blocks.flatMap((part) => part.nodes)),
    trays: blocks.flatMap((part) => part.trays),
    faces: new Map(),
    edges: blocks.flatMap((part) => part.lines).map((line) => ({
      key: `${line.from}>${line.to[0]}`, from: line.from, to: line.to,
      d: elbow(line.x1, line.y1, line.x2, line.y2, (line.y1 + line.y2) / 2),
    })),
    folded,
    root: root ?? tree.roots[0] ?? null,
  };
}

/** The whole company: a card per manager with their people as faces, directors in columns and their managers under them. */
function layoutCompany(tree: OrgTree, first?: string | null, raised?: ReadonlySet<string> | null): Layout {
  const nodes = new Map<string, LayoutNode>();
  const faces = new Map<string, Face>();
  const edges: LayoutEdge[] = [];

  /** Everyone under a manager, their leads first. */
  const under = (id: string): string[] => {
    const kids = lineOf(tree, id, first).filter((kid) => !isMore(kid));
    return [...kids.filter((kid) => isLead(tree, kid)), ...kids.filter((kid) => !isLead(tree, kid)),
      ...kids.filter((kid) => isLead(tree, kid)).flatMap(under)];
  };
  function card(id: string, x: number, y: number, people: string[], counted: number): number {
    const ahead = (kid: string) => kid === first || (people.length > MAX_FACES && !!raised?.has(kid));
    const all = [...people.filter(ahead), ...people.filter((kid) => !ahead(kid))];
    const real = all.filter((kid) => !isRole(kid) && !tree.ghosts.has(kid)).length;
    const shown = all.length > MAX_FACES ? all.slice(0, MAX_FACES - 1) : all;
    const hidden = Math.max(0, counted - real) + (all.length - shown.length);
    const cells = hidden ? [...shown, moreId(id)] : shown;
    const h = G.OH + (cells.length ? Math.ceil(cells.length / G.FACES) * G.STEP + 7 : 0);
    nodes.set(id, { x, y, w: G.OW, h, kind: "ov" });
    cells.forEach((cell, i) => faces.set(cell, {
      of: id, x: x + 14 + (i % G.FACES) * G.STEP, y: y + G.OH + Math.floor(i / G.FACES) * G.STEP, w: G.FACE, h: G.FACE,
      ...(isMore(cell) ? { rest: hidden } : {}),
    }));
    return h;
  }
  const split = (id: string) => {
    const kids = lineOf(tree, id, first).filter((kid) => !isMore(kid));
    const leads = kids.filter((kid) => isLead(tree, kid));
    // What the card itself speaks for: its count without the teams that get their own cards.
    const counted = sizeOf(tree, id) - leads.reduce((sum, kid) => sum + sizeOf(tree, kid) + (tree.ghosts.has(kid) ? 0 : 1), 0);
    return { leads, own: kids.filter((kid) => !isLead(tree, kid)), counted };
  };

  let left = 0;
  for (const top of tree.roots.filter((id) => isLead(tree, id))) {
    const { leads, own, counted } = split(top);
    const wide = Math.max(1, leads.length) * (G.OW + G.OG) - G.OG;
    const x = left + (wide - G.OW) / 2;
    const y = card(top, x, 0, own, counted) + G.GY;
    leads.forEach((lead, i) => {
      const at = left + i * (G.OW + G.OG);
      const team = split(lead);
      const h = card(lead, at, y, team.own, team.counted);
      edges.push({ key: `${top}>${lead}`, from: top, to: [lead], d: elbow(x + G.OW / 2, y - G.GY, at + G.OW / 2, y, y - G.GY / 2) });
      let below = y + h + 16;
      for (const manager of team.leads) {
        const railY = below + G.OH / 2;
        const railX = at + 12;
        edges.push({ key: `${lead}>${manager}`, from: lead, to: [manager], d: `M${railX},${y + h - 14}V${railY - 12}Q${railX},${railY} ${railX + 12},${railY}H${at + G.IN}` });
        below += card(manager, at + G.IN, below, under(manager), sizeOf(tree, manager)) + 14;
      }
    });
    left += wide + G.IN + 2 * G.OG;
  }
  const loose = tree.roots.filter((id) => !isLead(tree, id));
  const tray = loose.length ? shift(trayBlock(null, loose, 6), left, 0) : null;
  for (const [id, node] of tray?.nodes ?? []) nodes.set(id, node);
  return { nodes, trays: tray?.trays ?? [], faces, edges, folded: new Set(), root: tree.roots[0] ?? null };
}

// ── Geometry ────────────────────────────────────────────────────────────

/** Where someone is on the chart, as a card or as a face in their manager's. */
export const placeOf = (layout: Layout, id: string): LayoutNode | Face | undefined => layout.nodes.get(id) ?? layout.faces.get(id);

/** A dotted-line manager: a curve from the person's side to the manager's card. */
export function dottedPath(from: Box, to: Box): string {
  const right = to.x > from.x;
  const ax = right ? from.x + from.w : from.x;
  const ay = from.y + from.h / 2;
  const bx = right ? to.x : to.x + to.w;
  const by = to.y + to.h / 2;
  const k = Math.max(120, Math.abs(bx - ax) / 3);
  return `M${ax},${ay} C${ax + (right ? k : -k)},${ay} ${bx - (right ? k : -k)},${by} ${bx},${by}`;
}

export function boundsOf(layout: Layout, ids?: string[]): Bounds {
  const boxes = ids
    ? ids.flatMap((id) => placeOf(layout, id) ?? [])
    : [...layout.nodes.values(), ...layout.trays];
  if (!boxes.length) return { x0: 0, y0: 0, x1: 1, y1: 1 };
  return {
    x0: Math.min(...boxes.map((box) => box.x)), y0: Math.min(...boxes.map((box) => box.y)),
    x1: Math.max(...boxes.map((box) => box.x + box.w)), y1: Math.max(...boxes.map((box) => box.y + box.h)),
  };
}

/** The camera on someone at a size that reads, moved only as far as it takes to keep their manager in view. */
export function arriveOn(tree: OrgTree, layout: Layout, id: string, room: Viewport): Camera | null {
  const node = placeOf(layout, id);
  if (!node) return null;
  const managerKey = parentOf(tree, id);
  const manager = managerKey ? placeOf(layout, managerKey) : undefined;
  const pad = 24;
  const reach = manager ? Math.abs(node.y + node.h / 2 - manager.y) : 0;
  const s = reach ? Math.min(1, Math.max(0.7, (room.height / 2 - pad) / reach)) : 1;
  const camera = centerOn(node, room, s);
  const keep = (at: number, from: number, to: number, size: number) => Math.min(Math.max(at, pad - from * s), size - pad - to * s);
  // The manager first, then the person: when both can't fit, the person stays.
  for (const n of manager ? [manager, node] : [node]) {
    camera.x = keep(camera.x, n.x, n.x + n.w, room.width - room.panel);
    camera.y = keep(camera.y, n.y, n.y + n.h, room.height);
  }
  return camera;
}

// ── Search and keyboard ─────────────────────────────────────────────────

export function searchPeople(tree: OrgTree, query: string, limit = 7): OrgChartPersonDto[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return [...tree.people.values()]
    .filter((p) => `${p.displayName} ${p.jobTitle ?? ""} ${p.unit?.name ?? ""}`.toLowerCase().includes(q))
    .sort((a, b) => Number(!a.displayName.toLowerCase().startsWith(q)) - Number(!b.displayName.toLowerCase().startsWith(q)) || byName(a, b))
    .slice(0, limit);
}

/** Arrow keys move between manager (up), reports (down) and peers (left, right). */
export function stepFrom(tree: OrgTree, id: string, key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight"): string | null {
  if (key === "ArrowUp") return parentOf(tree, id);
  if (key === "ArrowDown") return isRole(id) ? null : (tree.kids.get(id) ?? []).find((kid) => !isMore(kid)) ?? null;
  const parent = parentOf(tree, id);
  const peers = (parent ? (tree.kids.get(parent) ?? []) : tree.roots).filter((kid) => !isMore(kid));
  const at = peers.indexOf(id);
  if (at < 0 || peers.length < 2) return null;
  return peers[(at + (key === "ArrowRight" ? 1 : peers.length - 1)) % peers.length] ?? null;
}

// ── Time (HR) ───────────────────────────────────────────────────────────

const DAY_MS = 24 * 3600 * 1000;
export const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (day: string, days: number) => isoDay(Date.parse(day) + days * DAY_MS);
export const dayIndex = (day: string) => Math.round(Date.parse(day) / DAY_MS);
export const dayAt = (index: number) => isoDay(index * DAY_MS);

/** The time bar's window, as on the canvas: the 1st of the month nine months back to the end of the month two ahead. */
export function timeWindow(today: string): { lo: string; hi: string } {
  const [y, m] = today.split("-").map(Number) as [number, number];
  return {
    lo: isoDay(Date.UTC(y, m - 1 - 9, 1)),
    hi: isoDay(Date.UTC(y, m - 1 + 3, 0)),
  };
}

/** Month ticks every other month inside the window, leaving room around Today. */
export function monthTicks(lo: string, hi: string, today: string): string[] {
  const ticks: string[] = [];
  const [y, m] = lo.split("-").map(Number) as [number, number];
  for (let i = 1; ; i += 2) {
    const tick = isoDay(Date.UTC(y, m - 1 + i, 1));
    if (tick > hi) break;
    if (Math.abs(dayIndex(tick) - dayIndex(today)) > 31) ticks.push(tick);
  }
  return ticks;
}

/** Replay: the company's first day, the 1st of each quarter after it, then today. */
export function replaySteps(first: string, today: string): string[] {
  const [y, m] = first.split("-").map(Number) as [number, number];
  const steps: string[] = [];
  for (let q = Math.floor((m - 1) / 3) * 3; ; q += 3) {
    const step = isoDay(Date.UTC(y, q, 1));
    if (step >= today) break;
    if (step > first) steps.push(step);
  }
  return first < today ? [first, ...steps, today] : [today];
}
