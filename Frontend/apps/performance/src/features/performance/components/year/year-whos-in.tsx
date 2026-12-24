"use client";

import { YEAR_SETUP_SPOTS } from "./year-setup-tour";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { WhoIsInExceptionDto, YearSetupCandidateDto, YearSetupDto, YearSetupUnitDto } from "@repo/api";
import { usePhotos } from "@repo/api/query";
import { cn } from "@repo/ds";
import { ChartZoomControls, centerOn, elbow, useChartCamera } from "@repo/ds/chart";
import { Segmented } from "@repo/ds/choice";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { Switch } from "@repo/ds/components/ui/switch";
import { ExternalLink, LayoutGrid, Network, Search, Undo2, X } from "@repo/ds/icons";
import { personHref } from "./year-next";
import { dayMonth, firstName } from "./year-words";

export interface WhoIsIn { leaveOut: string[]; exceptions: WhoIsInExceptionDto[] }

type Person = YearSetupCandidateDto;
type View = "tree" | "teams";
type Picked = { kind: "person" | "unit"; id: string } | null;

// ── The company's units (B-708): divisions at the top, or one level below when the company is one unit at the top ──

export interface Units {
  byId: Map<string, YearSetupUnitDto>;
  /** Whether a unit is the ruled one or sits under it, as the server reads a unit rule. */
  within: (unit: string | null, ruled: string) => boolean;
  /** The division a unit sits in; the unit itself at or above that level. */
  division: (unit: string | null) => string | null;
  children: (id: string) => YearSetupUnitDto[];
  /** The child of a division someone's unit sits under: their team; the division itself for its own people. */
  team: (unit: string | null) => string | null;
  /** Whether someone reports up to a manager, directly or through others, as the server reads a team rule. */
  reportsUpTo: (person: string, manager: string) => boolean;
}

export function readUnits(units: YearSetupUnitDto[], people: Person[]): Units {
  const managerOf = new Map(people.map((p) => [p.employeeId, p.managerId]));
  const byId = new Map(units.map((u) => [u.id, u]));
  const up = (id: string) => { const chain: string[] = []; for (let at: string | null | undefined = id; at && byId.has(at) && !chain.includes(at); at = byId.get(at)!.parentId) chain.push(at); return chain; };
  const roots = units.filter((u) => !u.parentId || !byId.has(u.parentId));
  const level = roots.length === 1 ? 1 : 0;
  const division = (unit: string | null) => {
    if (!unit) return null;
    const chain = up(unit).reverse(); // top first
    return chain[Math.min(level, chain.length - 1)] ?? unit;
  };
  return {
    byId,
    reportsUpTo: (person, manager) => {
      const seen = new Set<string>();
      for (let at = managerOf.get(person); at && !seen.has(at); at = managerOf.get(at)) { if (at === manager) return true; seen.add(at); }
      return false;
    },
    within: (unit, ruled) => !!unit && up(unit).includes(ruled),
    division,
    children: (id) => units.filter((u) => u.parentId === id),
    team: (unit) => {
      if (!unit) return null;
      const chain = up(unit).reverse();
      return chain[Math.min(level + 1, chain.length - 1)] ?? unit;
    },
  };
}

/** The first Leave out rule that catches someone, as the server reads it (a unit rule covers the units under it). */
export function ruledOutBy(rules: string[], person: Person, units: Units): string | null {
  return rules.find((rule) => {
    const at = rule.indexOf(":");
    const kind = at < 0 ? rule : rule.slice(0, at);
    const value = at < 0 ? "" : rule.slice(at + 1);
    switch (kind) {
      case "employmentType": return (person.employmentType ?? "").toLowerCase() === value.toLowerCase();
      case "unit": return units.within(person.unitId, value);
      case "team": return person.employeeId === value || units.reportsUpTo(person.employeeId, value);
      case "startedAfter": return !!person.startedOn && person.startedOn > value;
      case "onLeave": return person.onLeave;
      default: return false;
    }
  }) ?? null;
}

export function isIn(who: WhoIsIn, person: Person, units: Units): boolean {
  if (person.problem) return false;
  const named = who.exceptions.find((e) => e.employeeId === person.employeeId);
  return named ? named.in : !ruledOutBy(who.leaveOut, person, units);
}

/** A Leave out rule in a few words: the unit's name, "Karim's team", a group. */
export function useRuleLabel(units: Units, byId: Map<string, Person>, startDate: string) {
  const t = useTranslations("year.YearSetup");
  const locale = useLocale();
  return (rule: string) => {
    const [kind, ...rest] = rule.split(":");
    const value = rest.join(":");
    if (kind === "employmentType") return value;
    if (kind === "onLeave") return t("rule.onLeave", { day: dayMonth(startDate, locale) });
    if (kind === "unit") return units.byId.get(value)?.name ?? t("rule.aUnit");
    if (kind === "team") return t("rule.team", { name: byId.get(value)?.name ?? "" });
    return t("rule.startedAfter", { day: dayMonth(value, locale) });
  };
}

/** Someone who cannot be in for a reason to fix: everything but being the top of the company. */
export const isGap =(p: Person) => !!p.problem && p.problem !== "top";

export function countIn(setup: YearSetupDto, who: WhoIsIn): number {
  const units = readUnits(setup.units, [...setup.everyone, ...setup.cannotBeIn]);
  return setup.everyone.filter((p) => isIn(who, p, units)).length;
}

/** Unit colours: distinct hues at one lightness, so six divisions never share a colour. */
const PALETTE = ["oklch(0.72 0.14 262)", "oklch(0.76 0.12 165)", "oklch(0.74 0.13 305)", "oklch(0.78 0.12 75)", "oklch(0.72 0.14 20)", "oklch(0.76 0.11 210)", "oklch(0.75 0.12 130)", "oklch(0.72 0.13 345)"];
const hueOf = (index: number) => PALETTE[index % PALETTE.length]!;

/** Divisions largest first, each with the colour every view of the year shares (Who's in, the launch). */
export function divisionsOf(people: Person[], units: Units): { id: string; name: string | null; hue: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of people) { const d = units.division(p.unitId); if (d) counts.set(d, (counts.get(d) ?? 0) + 1); }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || (units.byId.get(a[0])?.name ?? "").localeCompare(units.byId.get(b[0])?.name ?? ""))
    .map(([id, count], index) => ({ id, name: units.byId.get(id)?.name ?? null, hue: hueOf(index), count }));
}
const HATCH = "repeating-linear-gradient(135deg, var(--inlay) 0 6px, color-mix(in oklab, var(--foreground) 7%, var(--inlay)) 6px 12px)";
const tint = (hue: string, share: number) => `color-mix(in oklab, ${hue} ${share}%, var(--card))`;

/**
 * Who's in (D-104, redrawn in B-708): the company as one canvas seen three ways (its reporting tree, its teams sized by
 * headcount, a list), beside a rail with the count by division, who can't be in yet, a card for whoever is picked with
 * the one thing to do about them, groups and joiners. Everything lands on the stored model: a team or division is a
 * unit rule, a person an exception by name, a group a rule by employment type or leave.
 */
export function WhosIn({ setup, startDate, who, onWho, joinersJoin, onJoiners }: {
  setup: YearSetupDto;
  startDate: string;
  who: WhoIsIn;
  onWho: (who: WhoIsIn) => void;
  joinersJoin: boolean;
  onJoiners: (value: boolean) => void;
}) {
  const t = useTranslations("year.YearSetup");
  const [view, setView] = useState<View>("tree");
  // What to sort out: everyone who cannot be in, but the top of the company, whom nobody reviews by design.
  const gaps = useMemo(() => setup.cannotBeIn.filter(isGap), [setup.cannotBeIn]);
  const [picked, setPicked] = useState<Picked>(() => gaps[0] ? { kind: "person", id: gaps[0].employeeId } : null);
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);
  const everyone = setup.everyone;
  const all = useMemo(() => [...everyone, ...setup.cannotBeIn], [everyone, setup.cannotBeIn]);
  const units = useMemo(() => readUnits(setup.units, all), [setup.units, all]);
  const photos = usePhotos(all.map((p) => p.photoUrl));
  const byId = useMemo(() => new Map(all.map((p) => [p.employeeId, p])), [all]);

  // Divisions largest first, each with a colour the three views and the rail share.
  const divisions = useMemo(() => divisionsOf(everyone, units).map((d) => ({ ...d, name: d.name ?? t("noUnit") })), [everyone, units, t]);
  const hue = (p: Person) => divisions.find((d) => d.id === units.division(p.unitId))?.hue ?? "var(--muted-foreground)";

  const inYear = (p: Person) => isIn(who, p, units);
  const count = everyone.filter(inYear).length;
  const shown = useTicker(count);

  const ruleLabel = useRuleLabel(units, byId, startDate);
  /** Why someone is out, in a few words; null while they take part. */
  const whyOut = (p: Person): string | null => {
    if (p.problem) return t(`problem.${p.problem}`);
    const named = who.exceptions.find((e) => e.employeeId === p.employeeId);
    if (named) return named.in ? null : t("byName");
    const rule = ruledOutBy(who.leaveOut, p, units);
    return rule ? ruleLabel(rule) : null;
  };

  // What the actions write: a person is an exception by name; a unit or a group is a rule.
  const setException = (id: string, brought: boolean) =>
    onWho({ ...who, exceptions: [...who.exceptions.filter((e) => e.employeeId !== id), { employeeId: id, in: brought, reason: brought ? t("reason.in") : t("reason.out") }] });
  const dropException = (id: string) => onWho({ ...who, exceptions: who.exceptions.filter((e) => e.employeeId !== id) });
  const togglePerson = (p: Person) => {
    if (p.problem) return;
    const named = who.exceptions.find((e) => e.employeeId === p.employeeId);
    const ruled = !!ruledOutBy(who.leaveOut, p, units);
    if (named) dropException(p.employeeId);
    else setException(p.employeeId, ruled);
  };
  const toggleRule = (rule: string) =>
    onWho({ ...who, leaveOut: who.leaveOut.includes(rule) ? who.leaveOut.filter((r) => r !== rule) : [...who.leaveOut, rule] });

  const pick = (next: Picked) => setPicked((current) => (current && next && current.kind === next.kind && current.id === next.id ? null : next));
  const hit = () => true;
  const common: Common = { units, byId, photos, picked, onPick: pick, inYear, hue, hit, whyOut, searching: false };

  return (
    <div data-tour-controls="regions" className="grid gap-[18px]">
      <div className="grid items-start gap-[18px] lg:grid-cols-[minmax(0,1fr)_312px]">
        <section data-tour={YEAR_SETUP_SPOTS.who.chart} className="grid grid-rows-[auto_1fr] rounded-surface bg-card">
          <div data-tour-obstacle className="flex items-center gap-3 px-4 py-3 max-sm:flex-wrap">
            <Segmented tone="views" label={t("view.label")} value={view} onChange={setView}
              options={[
                { value: "tree", label: t("view.tree"), icon: <Network aria-hidden /> },
                { value: "teams", label: t("view.teams"), icon: <LayoutGrid aria-hidden /> },
              ]} />
            <FindField people={all} units={units} hue={hue} photos={photos}
              onFind={(found) => { setPicked(found); setFocus((current) => ({ id: found.id, n: (current?.n ?? 0) + 1 })); }} />
          </div>
          {/* The padding stays put; Teams scrolls inside it, clipped at its edge. */}
          <div className="relative h-[calc(100vh-268px)] min-h-[560px] min-h-0 px-3 pb-3 max-sm:min-h-[420px]">
            <div className={cn("h-full", view !== "tree" && "overflow-auto overscroll-contain")}>
            {view === "tree" ? (
              <>
                <TreeView people={all} focus={focus} {...common} />
                <div className="pointer-events-none absolute start-7 top-4 grid justify-items-start gap-1.5 max-sm:hidden">
                  {divisions.map((d) => (
                    <span key={d.id} className="inline-flex h-6 items-center gap-1.5 rounded-full ps-1.5 pe-2.5 type-meta-strong text-foreground/85" style={{ background: tint(d.hue, 12) }}>
                      <i className="size-3 rounded-full" style={{ background: d.hue }} />{d.name}
                    </span>
                  ))}
                </div>
              </>
            )
              : <TeamsView people={everyone} divisions={divisions} {...common} />}
          </div>
          </div>
        </section>

        <aside data-tour-obstacle className="grid gap-3 lg:sticky lg:top-3.5">
          <Box tour={YEAR_SETUP_SPOTS.who.count}>
            <div className="flex items-baseline gap-2.5">
              <b className="type-metric-lg tabular-nums" aria-live="polite">{shown}</b>
              <span className="type-subsection-title text-foreground">{t("ofTakePart", { total: everyone.length })}</span>
            </div>
            <div className="grid gap-1">
              {divisions.map((d) => {
                const people = everyone.filter((p) => units.division(p.unitId) === d.id);
                const taking = people.filter(inYear).length;
                return (
                  <button key={d.id} type="button" onClick={() => pick({ kind: "unit", id: d.id })}
                    className={cn("grid grid-cols-[minmax(0,128px)_minmax(0,1fr)_44px] items-center gap-3 rounded-inset px-1.5 py-1 text-start type-control outline-none transition-colors hover:bg-inlay focus-visible:ring-2 focus-visible:ring-primary",
                      isPicked(picked, "unit", d.id) && "bg-inlay")}>
                    <span className="truncate">{d.name}</span>
                    <span className="flex h-2 overflow-hidden rounded-full" style={{ background: HATCH }}>
                      <i className="rounded-full transition-[width] duration-500 ease-out" style={{ width: `${(taking / people.length) * 100}%`, background: d.hue }} />
                    </span>
                    <span className="text-end tabular-nums">{taking}<span className="text-muted-foreground">/{people.length}</span></span>
                  </button>
                );
              })}
            </div>
          </Box>

          {gaps.length > 0 ? (
            <Box title={t("cantBeInYet", { count: gaps.length })}>
              <div className="grid max-h-60 gap-0.5 overflow-auto">
                {gaps.map((p) => (
                  <button key={p.employeeId} type="button" onClick={() => setPicked({ kind: "person", id: p.employeeId })}
                    className={cn("flex items-center gap-2.5 rounded-inset px-1.5 py-1.5 text-start transition-colors hover:bg-inlay",
                      isPicked(picked, "person", p.employeeId) && "bg-inlay")}>
                    <PersonAvatar name={p.name} photo={p.photoUrl ? photos.get(p.photoUrl) : null} size="sm" hue="var(--warning)" />
                    <span className="min-w-0 flex-1 truncate type-control-strong">{p.name}</span>
                    <Tag warn>{t(`problem.${p.problem ?? "noManager"}`)}</Tag>
                  </button>
                ))}
              </div>
            </Box>
          ) : null}

          <Box tour={YEAR_SETUP_SPOTS.who.picked}>
            <Card who={who} startDate={startDate} {...common} ruleLabel={ruleLabel} onPerson={togglePerson} onRule={toggleRule} rules={who.leaveOut} />
          </Box>


          <Box tour={YEAR_SETUP_SPOTS.who.joiners}>
            <label className="flex min-h-10 cursor-pointer items-center gap-3 px-1.5 type-control">
              <span className="flex-1">{joinersJoin ? t("joinersIn") : t("joinersNextYear")}</span>
              <Switch checked={joinersJoin} onCheckedChange={onJoiners} aria-label={t("joiners")} />
            </label>
          </Box>
        </aside>
      </div>
    </div>
  );
}

function Box({ title, tour, children }: { title?: string; tour?: string; children: ReactNode }) {
  return (
    <div data-tour={tour} className="grid gap-3 rounded-surface bg-card p-4">
      {title ? <h3 className="px-1.5 type-subsection-title text-foreground">{title}</h3> : null}
      {children}
    </div>
  );
}

function Tag({ warn, out, children }: { warn?: boolean; out?: boolean; children: ReactNode }) {
  return (
    <span className={cn("shrink-0 whitespace-nowrap rounded-control-sm px-2 py-0.5 type-meta-strong",
      out ? "bg-[color:color-mix(in_oklab,var(--destructive)_18%,var(--card))] text-destructive" : warn ? "bg-warning-subtle text-warning" : "bg-inlay text-foreground/80")}>
      {children}
    </span>
  );
}

interface Common {
  units: Units;
  byId: Map<string, Person>;
  photos: ReadonlyMap<string, string>;
  picked: Picked;
  onPick: (picked: Picked) => void;
  inYear: (p: Person) => boolean;
  hue: (p: Person) => string;
  hit: (p: Person) => boolean;
  whyOut: (p: Person) => string | null;
  searching: boolean;
}

const isPicked = (picked: Picked, kind: "person" | "unit", id: string) => picked?.kind === kind && picked.id === id;

/** A face: their photo or initials in their unit's colour, greyed when out, dimmed when a search passes them by. */
function Face({ person, common }: { person: Person; common: Common }) {
  const t = useTranslations("year.YearSetup");
  const why = common.whyOut(person);
  const label = [person.name, person.jobTitle, why ? t("leftOutWhy", { why }) : null].filter(Boolean).join(", ");
  return (
    <button type="button" title={label} aria-label={label} onClick={() => common.onPick({ kind: "person", id: person.employeeId })}
      className={cn("rounded-full outline-none transition-[opacity,transform] duration-300 hover:z-[1] hover:scale-[1.18] focus-visible:ring-2 focus-visible:ring-primary",
        isPicked(common.picked, "person", person.employeeId) && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
        common.searching && !common.hit(person) && "opacity-15")}>
      <Avatar person={person} size="xs" common={common} className="border-0 bg-[color:color-mix(in_oklab,var(--hue)_30%,var(--card))]" />
    </button>
  );
}

function Avatar({ person, size, common, className }: { person: Person; size: "xs" | "sm" | "md" | "lg" | "xl"; common: Common; className?: string }) {
  return (
    <PersonAvatar name={person.name} photo={person.photoUrl ? common.photos.get(person.photoUrl) : null} size={size}
      hue={isGap(person) ? "var(--warning)" : !person.problem && !common.inYear(person) ? "var(--destructive)" : common.hue(person)}
      className={cn("transition-[opacity,filter] duration-500", !person.problem && !common.inYear(person) && person.photoUrl && "grayscale", className)} />
  );
}

/** Faces overlapping in a row, the rest counted. */
function Stack({ people, max, more = true, common }: { people: Person[]; max: number; more?: boolean; common: Common }) {
  return (
    <span className="flex items-center">
      {people.slice(0, max).map((p) => (
        <span key={p.employeeId} className="-ms-2 rounded-full ring-2 ring-card first:ms-0"><Avatar person={p} size="sm" common={common} /></span>
      ))}
      {more && people.length > max ? <span className="-ms-2 grid size-8 place-items-center rounded-full bg-inlay type-meta-strong tabular-nums ring-2 ring-card">+{people.length - max}</span> : null}
    </span>
  );
}

// ── Tree: who reviews whom, on the org chart's canvas ─────────────────────────────────────────────

/**
 * Geometry. Directors and the top person are portrait cards like the org chart's leaders, their photo rising out of
 * the top edge; team leads are compact cards whose team folds into a strip of faces until it is opened.
 */
const T = { W: 248, RW: 300, GAP: 32, BUS: 64, STACK: 14, INDENT: 20, RISE: 28, PORTRAIT: 150, ROOT: 136, LEAD: 108, FACE: 28 };
const facesPerRow = (width: number) => Math.floor((width - 28) / T.FACE);
const leadHeight = (faces: number, open: boolean, width: number) =>
  open ? T.LEAD + Math.ceil(faces / facesPerRow(width)) * T.FACE + 4 : T.LEAD;

interface TreeCard { id: string; x: number; y: number; w: number; h: number; people: Person[]; level: "root" | "head" | "lead" | "stray" }

/**
 * The reporting tree laid out like the org chart, made compact for this step: the top person, a column per person
 * who leads leaders (rows of three past four), and under each a card per team lead. Pans, zooms and fits on the
 * shared chart canvas; depth comes from tone (canvas, card, band), never from outlines.
 */
function TreeView({ people, focus, ...common }: Common & { people: Person[]; focus: { id: string; n: number } | null }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) => setOpen((current) => { const next = new Set(current); if (!next.delete(id)) next.add(id); return next; });

  const { cards, lines, bounds } = useMemo(() => {
    const reports = new Map<string, Person[]>();
    for (const p of people) if (p.managerId && common.byId.has(p.managerId)) reports.set(p.managerId, [...(reports.get(p.managerId) ?? []), p]);
    const under = (p: Person): Person[] => (reports.get(p.employeeId) ?? []).flatMap((r) => [r, ...under(r)]);
    const size = (p: Person) => under(p).length;
    const leads = (p: Person) => (reports.get(p.employeeId) ?? []).filter((r) => reports.has(r.employeeId)).sort((a, b) => size(b) - size(a));
    const roots = people.filter((p) => !p.managerId || !common.byId.has(p.managerId)).sort((a, b) => size(b) - size(a));
    const cards: TreeCard[] = [];
    const lines: string[] = [];
    const top = roots[0];
    if (!top) return { cards, lines, bounds: { x0: 0, y0: 0, x1: 1, y1: 1 } };

    const heads = leads(top);
    const perRow = heads.length <= 4 ? Math.max(1, heads.length) : 3;
    const width = Math.max(T.RW, perRow * T.W + (perRow - 1) * T.GAP);
    const root: TreeCard = { id: top.employeeId, x: width / 2 - T.RW / 2, y: T.RISE, w: T.RW, h: T.ROOT, people: under(top), level: "root" };
    cards.push(root);
    roots.slice(1).forEach((p, i) => cards.push({ id: p.employeeId, x: width + T.GAP * 2, y: T.RISE + i * (T.LEAD + T.STACK), w: T.W, h: T.LEAD, people: under(p), level: "stray" }));

    const rootBottom = root.y + root.h;
    const firstBus = rootBottom + T.BUS / 2;
    const gutter = T.W + T.GAP / 2;
    let rowTop = rootBottom + T.BUS + T.RISE;
    for (let start = 0; start < heads.length; start += perRow) {
      let rowBottom = rowTop;
      heads.slice(start, start + perRow).forEach((head, i) => {
        const x = i * (T.W + T.GAP);
        const card: TreeCard = { id: head.employeeId, x, y: rowTop, w: T.W, h: T.PORTRAIT, people: under(head), level: "head" };
        cards.push(card);
        const cx = x + T.W / 2;
        lines.push(start === 0
          ? elbow(root.x + T.RW / 2, rootBottom, cx, rowTop - T.RISE, firstBus)
          : elbow(gutter, firstBus, cx, rowTop - T.RISE, rowTop - T.RISE - T.BUS / 2));
        // Team leads hang below their director, joined to one spine on the left.
        let y = card.y + card.h + T.STACK;
        const spine = x + T.INDENT / 2;
        let last = 0;
        for (const lead of leads(head)) {
          const team = under(lead);
          const w = T.W - T.INDENT;
          const h = leadHeight(team.length, open.has(lead.employeeId), w);
          cards.push({ id: lead.employeeId, x: x + T.INDENT, y, w, h, people: team, level: "lead" });
          last = y + 30;
          lines.push(`M${spine},${last - 10}Q${spine},${last} ${spine + 10},${last}`);
          y += h + T.STACK;
        }
        if (last) lines.push(`M${spine},${card.y + card.h}V${last - 10}`);
        rowBottom = Math.max(rowBottom, y - T.STACK);
      });
      rowTop = rowBottom + T.BUS + T.RISE;
    }

    let x1 = width, y1 = rootBottom;
    for (const c of cards) { x1 = Math.max(x1, c.x + c.w); y1 = Math.max(y1, c.y + c.h); }
    return { cards, lines, bounds: { x0: 0, y0: 0, x1, y1 } };
  }, [people, common.byId, open]);

  const { stageRef, worldRef, zoomLabel, dragged, flyTo, jumpTo, zoomBy, viewport, startPan, cam } = useChartCamera(0);
  // Fits the width on arrival with the top in view: the tree reads downwards. Opening a team keeps the camera still.
  const fit = useCallback((animate: boolean) => {
    const v = viewport();
    const s = Math.max(0.55, Math.min(1, (v.width - 56) / (bounds.x1 - bounds.x0)));
    const target = { s, x: (v.width - (bounds.x1 - bounds.x0) * s) / 2 - bounds.x0 * s, y: 28 };
    if (animate) flyTo(target);
    else jumpTo(target);
  }, [bounds.x0, bounds.x1, viewport, flyTo, jumpTo]);
  useEffect(() => { fit(false); }, [fit]);

  // Someone found in the search: open their team and bring their card to the middle.
  useEffect(() => {
    if (!focus) return;
    const card = cards.find((c) => c.id === focus.id) ?? cards.find((c) => c.level === "lead" && c.people.some((p) => p.employeeId === focus.id));
    if (!card) return;
    if (card.id !== focus.id) setOpen((current) => (current.has(card.id) ? current : new Set(current).add(card.id)));
    flyTo(centerOn(card, viewport(), Math.max(cam.current.s, 0.9)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- flies once per find, not on every layout change
  }, [focus]);

  return (
    <div ref={stageRef} onPointerDown={(event) => { if (!(event.target as HTMLElement).closest("button,[role=button]")) startPan(event); }}
      onClickCapture={(event) => { if (dragged.current) { event.stopPropagation(); dragged.current = false; } }}
      className="relative h-full cursor-grab touch-none overflow-hidden rounded-nested bg-section chart-dots select-none data-panning:cursor-grabbing">
      <div ref={worldRef} className="absolute start-0 top-0 origin-top-left" style={{ width: bounds.x1, height: bounds.y1 }}>
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={bounds.x1} height={bounds.y1} aria-hidden>
          {lines.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="color-mix(in oklab, var(--muted-foreground) 34%, var(--border))" strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {cards.map((card) => card.level === "lead" || card.level === "stray"
          ? <LeadTile key={card.id} card={card} open={open.has(card.id)} onToggle={() => toggle(card.id)} common={common} />
          : <Portrait key={card.id} card={card} common={common} />)}
      </div>
      <ChartZoomControls label={zoomLabel} onZoom={(factor) => zoomBy(factor)} onFit={() => fit(true)} />
    </div>
  );
}

/** How many of a team take part, in the band's own words. */
function TeamCount({ people, compact, common }: { people: Person[]; compact?: boolean; common: Common }) {
  const t = useTranslations("year.YearSetup");
  const taking = people.filter(common.inYear).length;
  const out = people.length - taking;
  // Beside a lead's name, "Left out" would read as them; their team says how many instead.
  if (taking === 0 && !compact) return <Tag out>{t("leftOut")}</Tag>;
  if (out > 0) return <span className="shrink-0 whitespace-nowrap type-meta-strong tabular-nums text-destructive">{t("teamOut", { count: out })}</span>;
  if (compact) return <span className="shrink-0 type-control-strong tabular-nums" title={t("teamAllIn", { count: people.length })}>{people.length}</span>;
  return <span className="whitespace-nowrap type-meta tabular-nums text-foreground/70">{t("teamAllIn", { count: people.length })}</span>;
}

/** A few faces, the rest counted: the folded team. */
function FaceStrip({ people, max, common }: { people: Person[]; max: number; common: Common }) {
  const out = (p: Person) => !p.problem && !common.inYear(p);
  const shown = [...people.filter(out), ...people.filter((p) => !out(p))].slice(0, max);
  return (
    <span className="flex items-center">
      {shown.map((p) => (
        <span key={p.employeeId} className="-ms-1.5 rounded-full shadow-[0_0_0_2px_var(--inlay)] first:ms-0">
          <Avatar person={p} size="xs" common={common} className="border-0 bg-[color:color-mix(in_oklab,var(--hue)_30%,var(--card))]" />
        </span>
      ))}
      {people.length > max ? <span className="ms-1.5 type-meta tabular-nums text-foreground/70">+{people.length - max}</span> : null}
    </span>
  );
}

const CARD = "absolute rounded-control bg-card transition-[opacity,box-shadow,background-color] duration-300 hover:shadow-[0_6px_20px_-8px_rgb(0_0_0/0.45)]";
const PICKED = "shadow-[0_0_0_2px_var(--primary)] hover:shadow-[0_0_0_2px_var(--primary)]";

/** The top person and the directors: portrait cards, the photo rising out of the top edge, their reach in the band. */
function Portrait({ card, common }: { card: TreeCard; common: Common }) {
  const t = useTranslations("year.YearSetup");
  const person = common.byId.get(card.id)!;
  const root = card.level === "root";
  const dim = common.searching && !common.hit(person) && !card.people.some(common.hit);
  const out = !person.problem && !common.inYear(person);
  return (
    <div className={cn(CARD, "flex flex-col items-center px-3 pb-2.5 text-center", root ? "pt-12" : "pt-10", dim && "opacity-25",
      isPicked(common.picked, "person", card.id) && PICKED)}
      style={{ left: card.x, top: card.y, width: card.w, height: card.h, background: out ? HATCH : undefined }}>
      <button type="button" onClick={() => common.onPick({ kind: "person", id: card.id })} aria-label={person.name}
        className="absolute start-1/2 -translate-x-1/2 rounded-full shadow-[0_0_0_4px_var(--card)] outline-none focus-visible:ring-2 focus-visible:ring-primary"
        style={{ top: root ? -T.RISE - 8 : -T.RISE }}>
        <Avatar person={person} size={root ? "xl" : "lg"} common={common} />
      </button>
      <button type="button" onClick={() => common.onPick({ kind: "person", id: card.id })} className={cn("grid w-full min-w-0 outline-none", out && "opacity-55")}>
        <b className={cn("truncate", root ? "type-section-title" : "type-control-strong")}>{person.name}</b>
        {person.jobTitle ? <span className="truncate type-meta text-muted-foreground">{person.jobTitle}</span> : null}
      </button>
      {person.problem ? <span className="mt-2"><Tag warn={isGap(person)}>{t(`problem.${person.problem}`)}</Tag></span>
        : out ? <span className="mt-2"><Tag out>{t("leftOut")}</Tag></span> : null}
      {card.people.length && !root ? (
        <div className="mt-auto flex h-10 w-full items-center justify-between gap-2 rounded-inset bg-inlay px-2.5">
          <FaceStrip people={card.people} max={5} common={common} />
          <TeamCount people={card.people} common={common} />
        </div>
      ) : null}
    </div>
  );
}

/** A team lead: who they are, their team folded into a few faces, opened on demand to leave someone out. */
function LeadTile({ card, open, onToggle, common }: { card: TreeCard; open: boolean; onToggle: () => void; common: Common }) {
  const t = useTranslations("year.YearSetup");
  const person = common.byId.get(card.id)!;
  const out = !person.problem && !common.inYear(person);
  const allOut = out && card.people.every((p) => !common.inYear(p));
  const dim = common.searching && !common.hit(person) && !card.people.some(common.hit);
  return (
    <div className={cn(CARD, "flex flex-col p-2", dim && "opacity-25", isPicked(common.picked, "person", card.id) && PICKED)}
      style={{ left: card.x, top: card.y, width: card.w, height: card.h, background: allOut ? HATCH : undefined }}>
      <button type="button" onClick={() => common.onPick({ kind: "person", id: card.id })} title={[person.name, person.jobTitle].filter(Boolean).join(", ")}
        className="flex h-11 min-w-0 items-center gap-2.5 rounded-inset px-1.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <Avatar person={person} size="sm" common={common} />
        <span className={cn("grid min-w-0 flex-1 leading-tight", out && "opacity-55")}>
          <b className="truncate type-control-strong">{person.name}</b>
          {person.jobTitle ? <span className="truncate type-meta text-muted-foreground">{person.jobTitle}</span> : null}
        </span>
        {person.problem ? <Tag warn={isGap(person)}>{t(`problem.${person.problem}`)}</Tag>
          : out ? <Tag out>{t("leftOut")}</Tag>
          : card.people.length ? <TeamCount compact people={card.people} common={common} /> : null}
      </button>
      {card.people.length ? (
        <div className="mt-auto grid gap-2 rounded-inset bg-inlay p-1.5 ps-2.5">
          <div className="flex h-7 items-center gap-2">
            {open ? null : <FaceStrip people={card.people} max={5} common={common} />}
            <button type="button" onClick={onToggle} aria-expanded={open}
              className="ms-auto grid h-7 shrink-0 place-items-center rounded-control-sm px-2 type-meta-strong text-foreground/80 outline-none transition-colors hover:bg-foreground/[0.08] focus-visible:ring-2 focus-visible:ring-primary">
              {open ? t("hideTeam") : t("showTeam")}
            </button>
          </div>
          {open ? <div className="flex flex-wrap gap-1 pb-1">{card.people.map((p) => <Face key={p.employeeId} person={p} common={common} />)}</div> : null}
        </div>
      ) : null}
    </div>
  );
}

// ── Teams: the company's shape, a tile per team sized by headcount ──────────────────────────────

function TeamsView({ people, divisions, ...common }: Common & { people: Person[]; divisions: { id: string; name: string; hue: string }[] }) {
  const t = useTranslations("year.YearSetup");
  return (
    <div className="flex flex-wrap items-start gap-3">
      {divisions.map((d) => {
        const inDivision = people.filter((p) => common.units.division(p.unitId) === d.id);
        const own = inDivision.filter((p) => (common.units.team(p.unitId) ?? d.id) === d.id);
        const teams = new Map<string, Person[]>();
        for (const p of inDivision) { const team = common.units.team(p.unitId) ?? d.id; if (team !== d.id) teams.set(team, [...(teams.get(team) ?? []), p]); }
        const tiles = [...teams.entries()].sort((a, b) => b[1].length - a[1].length);
        const taking = inDivision.filter(common.inYear).length;
        return (
          <div key={d.id} className="flex min-w-[220px] flex-col gap-1.5" style={{ flex: `${inDivision.length} 1 0` }}>
            <button type="button" onClick={() => common.onPick({ kind: "unit", id: d.id })}
              className={cn("flex h-9 items-center gap-2 rounded-control px-2 text-start outline-none transition-colors hover:bg-inlay focus-visible:ring-2 focus-visible:ring-primary",
                isPicked(common.picked, "unit", d.id) && "bg-inlay")}>
              <i className="size-2 shrink-0 rounded-full" style={{ background: d.hue }} />
              <span className="truncate type-control-strong">{d.name}</span>
              <span className="ms-auto type-control tabular-nums">{taking}<span className="text-muted-foreground">/{inDivision.length}</span></span>
            </button>
            {own.length ? <div className="flex flex-wrap gap-1 px-2 pb-1">{own.map((p) => <Face key={p.employeeId} person={p} common={common} />)}</div> : null}
            {tiles.map(([team, members]) => {
              const out = members.filter((p) => !common.inYear(p)).length;
              const allOut = out === members.length;
              return (
                <div key={team} role="button" tabIndex={0} aria-label={common.units.byId.get(team)?.name}
                  onClick={(event) => { if (!(event.target as HTMLElement).closest("button")) common.onPick({ kind: "unit", id: team }); }}
                  onKeyDown={(event) => { if (event.key === "Enter" && event.target === event.currentTarget) common.onPick({ kind: "unit", id: team }); }}
                  className={cn("flex cursor-pointer flex-col gap-2.5 rounded-control p-3 outline-none transition-[background,box-shadow] duration-500 focus-visible:ring-2 focus-visible:ring-primary",
                    isPicked(common.picked, "unit", team) && "shadow-[inset_0_0_0_2px_var(--foreground)]")}
                  style={{ background: allOut ? HATCH : tint(d.hue, 15) }}>
                  <span className="flex items-center gap-2">
                    <span className="truncate type-control-strong">{common.units.byId.get(team)?.name ?? t("noUnit")}</span>
                    {out ? <span className="ms-auto shrink-0"><Tag>{allOut ? t("leftOut") : t("someLeftOut", { count: out })}</Tag></span>
                      : <span className="ms-auto type-control tabular-nums text-foreground/70">{members.length}</span>}
                  </span>
                  <span className="flex flex-wrap gap-1">{members.map((p) => <Face key={p.employeeId} person={p} common={common} />)}</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// ── The card: whoever is picked, who reviews them, in or out and the one thing to do ─────────────

function Card({ who, startDate, rules, ruleLabel, onPerson, onRule, ...common }: Common & {
  who: WhoIsIn;
  startDate: string;
  rules: string[];
  ruleLabel: (rule: string) => string;
  onPerson: (p: Person) => void;
  onRule: (rule: string) => void;
}) {
  const t = useTranslations("year.YearSetup");
  const locale = useLocale();
  const picked = common.picked;
  if (!picked) {
    return (
      <div className="flex items-center gap-3 px-1.5 type-control text-foreground/70">
        <span className="size-11 shrink-0 rounded-full bg-inlay" />
        <span>{t("pickSomeone")}</span>
      </div>
    );
  }

  if (picked.kind === "person") {
    const p = common.byId.get(picked.id);
    if (!p) return null;
    const taking = common.inYear(p);
    const why = common.whyOut(p);
    const first = firstName(p.name);
    const reportsTo = p.managerId ? common.byId.get(p.managerId) : null;
    const reports = [...common.byId.values()].filter((x) => x.managerId === p.employeeId);
    const named = who.exceptions.find((e) => e.employeeId === p.employeeId);
    const rule = ruledOutBy(rules, p, common.units);
    // Their team left out takes them with it: the team's button is the one way back.
    const teamOut = rules.includes(`team:${p.employeeId}`);
    const unit = p.unitId ? common.units.byId.get(p.unitId) : null;
    return (
      <div className="grid gap-4 px-1.5">
        <div className="flex items-center gap-3">
          <Avatar person={p} size="lg" common={common} />
          <span className="grid min-w-0 leading-snug">
            <b className="truncate type-section-title">{p.name}</b>
            {p.jobTitle ? <span className="truncate type-control text-foreground/70">{p.jobTitle}</span> : null}
          </span>
        </div>
        {!taking && !p.problem ? <Status out>{t("leftOutWhy", { why: why ?? "" })}</Status>
          : named?.in ? <Status out={false}>{t("takesPartByName")}</Status> : null}
        <div className="grid gap-2 type-control">
          <Fact label={t("reviewedBy")}>
            {reportsTo ? <button type="button" onClick={() => common.onPick({ kind: "person", id: reportsTo.employeeId })} className="flex min-w-0 items-center gap-2 hover:underline"><Avatar person={reportsTo} size="xs" common={common} /><span className="truncate">{reportsTo.name}</span></button>
              : p.managerName ? p.managerName
              : <span className="font-semibold text-warning">{t("noOne")}</span>}
          </Fact>
          {reports.length ? <Fact label={t("reviews")}><Stack people={reports} max={4} more={false} common={common} /><span className="whitespace-nowrap tabular-nums">{t("peopleCount", { count: reports.length })}</span></Fact> : null}
          {unit ? (
            <Fact label={t("sitsIn")}>
              <button type="button" onClick={() => common.onPick({ kind: "unit", id: unit.id })} className="truncate font-semibold text-primary-ink hover:underline">{unit.name}</button>
            </Fact>
          ) : null}
          {p.employmentType ? <Fact label={t("contract")}>{p.employmentType}</Fact> : null}
          {p.onLeave ? <Fact label={t("onDay", { day: dayMonth(startDate, locale) })}>{p.leaveUntil ? t("onLeaveUntil", { day: dayMonth(p.leaveUntil, locale) }) : t("onLeave")}</Fact> : null}
          {p.startedOn && p.startedOn > addMonths(startDate, -3) ? <Fact label={t("joined")}>{dayMonth(p.startedOn, locale)}</Fact> : null}
        </div>
        {!taking && reports.length && !p.problem && !teamOut ? <span className="type-control text-foreground/70">{t("stillReviews", { count: reports.length })}</span> : null}
        {reports.length ? <TeamAction manager={p} rules={rules} onRule={onRule} {...common} /> : null}
        {teamOut ? null : p.problem === "top" ? <Status out={false}>{t("notReviewed")}</Status> : p.problem ? (
          p.employeeKey ? (
            <a href={personHref(p.employeeKey).replace("?tab=performance", "")} className={cn(ACTION, PRIMARY)}>
              {p.problem === "noPlace" ? t("givePlace") : t("pickManager")}
              <ExternalLink aria-hidden className="size-4" />
            </a>
          ) : null
        ) : (
          <button type="button" onClick={() => onPerson(p)} className={cn(ACTION, taking ? DANGER : PRIMARY)}>
            {taking ? <X aria-hidden className="size-4" /> : <Undo2 aria-hidden className="size-4" />}
            {named ? named.in ? t("leaveOutWith", { name: ruleLabel(rule ?? "") }) : t("bringBack", { name: first })
              : taking ? t("leaveOutPerson", { name: first }) : t("bringBack", { name: first })}
          </button>
        )}
      </div>
    );
  }

  const unit = common.units.byId.get(picked.id);
  if (!unit) return null;
  const members = [...common.byId.values()].filter((p) => !p.problem && common.units.within(p.unitId, unit.id));
  const out = members.filter((p) => !common.inYear(p)).length;
  const own = rules.includes(`unit:${unit.id}`);
  const above = rules.find((r) => r.startsWith("unit:") && r !== `unit:${unit.id}` && common.units.within(unit.id, r.slice(5)));
  const parent = unit.parentId ? common.units.byId.get(unit.parentId) : null;
  const subUnits = common.units.children(unit.id).filter((u) => members.some((p) => common.units.within(p.unitId, u.id)));
  const hue = members[0] ? common.hue(members[0]) : "var(--muted-foreground)";
  return (
    <div className="grid gap-4 px-1.5">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-control type-control-strong tabular-nums transition-colors duration-500"
          style={{ background: out === members.length ? HATCH : tint(hue, 22), color: hue }}>{members.length}</span>
        <span className="grid min-w-0 leading-snug">
          <b className="truncate type-section-title">{unit.name}</b>
          {parent ? <button type="button" onClick={() => common.onPick({ kind: "unit", id: parent.id })} className="w-fit truncate type-control text-foreground/70 hover:underline">{t("partOf", { name: parent.name })}</button> : null}
        </span>
      </div>
      <Stack people={members} max={9} common={common} />
      <Status out={out === members.length}>
        {out === 0 ? t("everyoneTakesPart") : out === members.length ? t("leftOut") : t("someTakePart", { count: members.length - out, out })}
      </Status>
      {subUnits.length ? (
        <div className="flex flex-wrap gap-1.5">
          {subUnits.map((u) => (
            <button key={u.id} type="button" onClick={() => common.onPick({ kind: "unit", id: u.id })}
              className="h-8 rounded-control-sm bg-inlay px-2.5 type-control transition-colors hover:bg-foreground/[0.08]">{u.name}</button>
          ))}
        </div>
      ) : null}
      {above ? (
        <span className="flex h-10 items-center justify-center rounded-control bg-inlay type-control text-foreground/70">{t("leaveOutWith", { name: ruleLabel(above) })}</span>
      ) : (
        <button type="button" onClick={() => onRule(`unit:${unit.id}`)} className={cn(ACTION, own ? PRIMARY : DANGER)}>
          {own ? <Undo2 aria-hidden className="size-4" /> : <X aria-hidden className="size-4" />}
          {own ? t("bringBackUnit", { name: unit.name }) : t("leaveOutUnit", { name: unit.name })}
        </button>
      )}
    </div>
  );
}

/** A manager and everyone under them, left out or brought back with one team rule. */
function TeamAction({ manager, rules, onRule, ...common }: Common & { manager: Person; rules: string[]; onRule: (rule: string) => void }) {
  const t = useTranslations("year.YearSetup");
  const rule = `team:${manager.employeeId}`;
  const on = rules.includes(rule);
  const team = [...common.byId.values()].filter((x) => !x.problem && ruledOutBy([rule], x, common.units)).length;
  return (
    <button type="button" onClick={() => onRule(rule)} className={cn(ACTION, on ? PRIMARY : DANGER)}>
      {on ? <Undo2 aria-hidden className="size-4" /> : <X aria-hidden className="size-4" />}
      {on ? t("bringBackTeam", { name: firstName(manager.name), count: team }) : t("leaveOutTeam", { name: firstName(manager.name), count: team })}
    </button>
  );
}

const ACTION = "flex h-10 items-center justify-center gap-2 rounded-control bg-inlay type-control-strong transition-colors hover:bg-foreground/[0.08]";
const PRIMARY = "bg-primary text-primary-foreground hover:bg-primary/90";
const DANGER = "bg-destructive text-background hover:bg-destructive/90";

function Status({ out, warn, children }: { out: boolean; warn?: boolean; children: ReactNode }) {
  return (
    <span className={cn("flex items-center gap-2 type-control-strong", warn && "text-warning")}>
      <i className={cn("size-2 rounded-full transition-colors duration-500", warn ? "bg-warning" : out ? "bg-destructive" : "bg-success")} />
      {children}
    </span>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3">
      <span className="text-foreground/60">{label}</span>
      <span className="flex min-w-0 items-center gap-2">{children}</span>
    </div>
  );
}

function addMonths(iso: string, months: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

/** A number that counts its way to a new value, so a rule landing reads as people leaving the year. */
function useTicker(value: number): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const began = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const share = Math.min(1, (now - began) / 600);
      const next = Math.round(start + (value - start) * (1 - (1 - share) ** 3));
      from.current = next;
      setShown(next);
      if (share < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}

/** Find: suggestions as you type (people with their job and team, then teams), arrows and Enter, accents ignored. */
function FindField({ people, units, hue, photos, onFind }: {
  people: Person[];
  units: Units;
  hue: (p: Person) => string;
  photos: ReadonlyMap<string, string>;
  onFind: (found: { kind: "person" | "unit"; id: string }) => void;
}) {
  const t = useTranslations("year.YearSetup");
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const q = fold(query.trim());
  const found = q ? [
    ...people.filter((p) => fold(p.name).split(/\s+/).some((w) => w.startsWith(q)) || fold(p.name).startsWith(q)).slice(0, 6)
      .map((p) => ({ kind: "person" as const, id: p.employeeId, person: p })),
    ...[...units.byId.values()].filter((u) => fold(u.name).includes(q)).slice(0, 3).map((u) => ({ kind: "unit" as const, id: u.id, person: null })),
  ] : [];
  const choose = (index: number) => {
    const hit = found[index];
    if (!hit) return;
    onFind({ kind: hit.kind, id: hit.id });
    setQuery("");
  };
  return (
    <div className="relative ms-auto w-full max-w-[300px]">
      <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input value={query} onChange={(event) => { setQuery(event.target.value); setAt(0); }} placeholder={t("find")} aria-label={t("find")} autoComplete="off"
        role="combobox" aria-expanded={!!q} aria-controls="whos-in-find"
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); setAt((i) => Math.min(found.length - 1, i + 1)); }
          else if (event.key === "ArrowUp") { event.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
          else if (event.key === "Enter") { event.preventDefault(); choose(at); }
          else if (event.key === "Escape" && q) { event.preventDefault(); setQuery(""); }
        }}
        className="h-9 w-full rounded-control bg-inlay pe-3 ps-9 type-control text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary" />
      {q ? (
        <div id="whos-in-find" role="listbox" aria-label={t("find")} className="absolute end-0 top-[calc(100%+6px)] z-30 grid w-[22rem] gap-0.5 rounded-menu bg-popover p-1 shadow-overlay">
          {found.length ? found.map((hit, index) => (
            <button key={hit.id} type="button" role="option" aria-selected={index === at} onMouseEnter={() => setAt(index)} onClick={() => choose(index)}
              className={cn("flex w-full items-center gap-2.5 rounded-inset px-2 py-1.5 text-start outline-none", index === at && "bg-inlay")}>
              {hit.person ? (
                <PersonAvatar name={hit.person.name} photo={hit.person.photoUrl ? photos.get(hit.person.photoUrl) : null} size="sm" hue={hue(hit.person)} />
              ) : (
                <span className="grid size-8 shrink-0 place-items-center rounded-control bg-inlay text-muted-foreground"><Network className="size-4" /></span>
              )}
              <span className="grid min-w-0 leading-tight">
                <b className="truncate type-control-strong">{hit.person ? hit.person.name : units.byId.get(hit.id)?.name}</b>
                <span className="truncate type-meta text-muted-foreground">
                  {hit.person ? hit.person.jobTitle ?? (hit.person.unitName ?? "") : t("partOf", { name: units.byId.get(units.byId.get(hit.id)?.parentId ?? "")?.name ?? "" })}
                </span>
              </span>
            </button>
          )) : <p className="px-2.5 py-2 type-control text-muted-foreground">{t("noOneByThatName")}</p>}
        </div>
      ) : null}
    </div>
  );
}
