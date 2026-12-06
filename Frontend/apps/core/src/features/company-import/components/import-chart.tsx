"use client";

import "@/app/(pages)/organization/org-chart.css";
import "./import-chart.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { CheckDto, CompanyImportDto, ImportChangeDto, OrgChartDto } from "@repo/api";
import { Button, PersonAvatar, Spinner, cn } from "@repo/ds";
import { ArrowRight, Briefcase, Building2, Check, ChevronDown, ChevronUp, FileSpreadsheet, MapPin, Search, X } from "@repo/ds/icons";
import { ChartZoomControls, useChartCamera } from "@/features/org-chart/components/chart-stage";
import { LeadCard, OrgAvatar, PersonCard, type CardContext } from "@/features/org-chart/components/org-chart-cards";
import {
  boundsOf, buildTree, centerOn, chainOf, createLens, edgePath, fitTo, isLead, layoutChart, searchPeople, type LensWords,
} from "@/features/org-chart/model/org-chart-model";
import type { useImportChange } from "../api/use-company-import";
import { useCheckWords } from "./check-words";
import { Spark } from "./import-parts";

type Change = ReturnType<typeof useImportChange>;

/** Room the person panel takes on the right, so the camera centres in what stays visible. */
const PANEL = 380;
const SETTLE_MS = 470;

/** The import's people as the org chart reads them: the chart before it is in Fusion. */
function toOrgChart(data: CompanyImportDto, fresh: Set<string>): OrgChartDto {
  const units = new Map(data.chart.units.map((unit) => [unit.key, unit]));
  const division = (key: string) => {
    let at = units.get(key);
    for (let depth = 0; at?.parentKey && at.parentKey !== data.chart.rootKey && depth < 64; depth++) at = units.get(at.parentKey);
    return at && at.key !== data.chart.rootKey ? at : null;
  };
  return {
    asOf: new Date().toISOString().slice(0, 10),
    unitLevel: "Division",
    scope: "Tenant",
    viewerKey: data.chart.people.find((person) => person.you)?.key ?? null,
    folded: [],
    openRoles: [],
    window: null,
    people: data.chart.people.map((person) => {
      const top = division(person.unitKey);
      return {
        employeeKey: person.key,
        displayName: person.name,
        initials: person.initials,
        jobTitle: person.title || null,
        unit: { id: person.unitKey, name: person.unit, divisionId: top?.key ?? null, divisionName: top?.name ?? null },
        workLocation: person.place,
        workEmail: null,
        startYear: person.startAssumed ? null : Number(person.start.slice(0, 4)),
        startDate: person.start,
        isNew: fresh.has(person.key),
        managerKey: person.managerKey,
        dottedLineManagerKeys: [],
        directCount: person.directCount,
        totalCount: person.totalCount,
        photoUrl: null,
      };
    }),
  };
}

/**
 * Who each check is about. The import names the person for some (`subject`, the person's `checks`); the others are
 * found from what the check says: an assumed start, a missing title, the rarer spelling of a job, a name.
 */
function checksByPerson(data: CompanyImportDto): Map<string, CheckDto[]> {
  const people = data.chart.people;
  const known = new Set(people.map((person) => person.key));
  const byName = new Map(people.map((person) => [person.name, person.key]));
  const out = new Map<string, CheckDto[]>();
  for (const check of data.checks) {
    if (!PERSON_CHECKS.has(check.kind) && !(check.subject && known.has(check.subject))) continue;
    const keys = new Set(people.filter((person) => person.checks.includes(check.key)).map((person) => person.key));
    if (check.subject && known.has(check.subject)) keys.add(check.subject);
    if (keys.size === 0) {
      if (check.kind === "noStart") people.filter((person) => person.startAssumed && (check.count > 1 || person.name === check.title)).forEach((person) => keys.add(person.key));
      else if (check.kind === "noTitle") people.filter((person) => !person.title && (check.count > 1 || person.name === check.title)).forEach((person) => keys.add(person.key));
      else if (check.title && byName.has(check.title)) keys.add(byName.get(check.title)!);
    }
    for (const key of keys) out.set(key, [...(out.get(key) ?? []), check]);
  }
  return out;
}

/** Questions about one person; the rest are about the company and sit in the dock only. */
const PERSON_CHECKS = new Set<CheckDto["kind"]>(["noStart", "noTitle", "notInFile", "unitMissing", "firstPersonStart", "twice", "managerMissing"]);

/** "Job Product Manager → Senior Product Manager": what Fusion has, struck, then what the file says. */
export function Changes({ changes }: { changes: ImportChangeDto[] }) {
  const t = useTranslations("companyImport.again");
  const format = useFormatter();
  const value = (item: ImportChangeDto, text: string | null) => item.field === "startDate" && text
    ? format.dateTime(new Date(`${text}T00:00:00`), { day: "numeric", month: "short", year: "numeric" })
    : text ?? t("none");
  return (
    <span className="grid gap-0.5 type-meta text-muted-foreground">
      {changes.map((item) => (
        <span key={item.field} className="inline-flex flex-wrap items-center gap-1.5">
          <span>{t(`field.${item.field}` as "field.unit")}</span>
          {item.from ? <s>{value(item, item.from)}</s> : null}
          <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
          <b className="font-medium text-foreground">{value(item, item.to)}</b>
        </span>
      ))}
    </span>
  );
}

/**
 * Before they come in (B-602): the company as the org chart will show it, on the chart's own canvas. What only a
 * person can answer sits as an amber tab on the card it's about, counted on a folded team; the dock at the foot lists
 * them and opens the whole checklist (`settle`); a person opens the chart's side panel with how they come in.
 * `ask` changes when the page asks to go to the first open question.
 */
export function ImportChart({ data, change, settle, views, ask }: {
  data: CompanyImportDto;
  change: Change;
  settle: ReactNode;
  views: ReactNode;
  ask: number;
}) {
  const t = useTranslations("companyImport.chart");
  const tOrg = useTranslations("orgChart");
  const format = useFormatter();
  const words = useCheckWords(data);
  // Importing again: the company had more than its administrator before this file.
  const again = data.again && data.again.unchanged + data.again.changed.length > 1 ? data.again : null;
  const fresh = useMemo(() => new Set(again?.new.map((person) => person.key) ?? []), [again]);
  const changed = useMemo(() => new Map(again?.changed.map((item) => [item.key, item.changes]) ?? []), [again]);
  const tree = useMemo(() => buildTree(toOrgChart(data, fresh)), [data, fresh]);
  const people = useMemo(() => new Map(data.chart.people.map((person) => [person.key, person])), [data.chart.people]);
  const checks = useMemo(() => checksByPerson(data), [data]);
  const open = data.checks.filter((check) => check.answer === null);

  const [folded, setFolded] = useState<Set<string>>(() => {
    // Opens two levels deep: the top, its leaders, and their teams.
    const open = new Set([...tree.roots, ...tree.roots.flatMap((root) => tree.kids.get(root) ?? [])]);
    return new Set([...tree.kids.keys()].filter((key) => !open.has(key)));
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [tray, setTray] = useState(false);
  const [only, setOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [reopened, setReopened] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [frame, setFrame] = useState<{ id: string; centre: boolean } | null>(null);

  const layout = useMemo(() => layoutChart(tree, { view: "company", focus: null, folded, unfolded: new Set() }), [tree, folded]);
  const lensWords = useMemo<LensWords>(() => ({
    leadership: tOrg("lens.leadership"),
    tenure: [tOrg("lens.tenure0"), tOrg("lens.tenure1"), tOrg("lens.tenure2"), tOrg("lens.tenure3")],
    span: [tOrg("lens.span0"), tOrg("lens.span1"), tOrg("lens.span2")],
    review: [tOrg("lens.review0"), tOrg("lens.review1"), tOrg("lens.review2"), tOrg("lens.review3"), tOrg("lens.review4"), tOrg("lens.review5")],
  }), [tOrg]);
  const lensOf = useMemo(() => createLens(tree, "division", lensWords, new Date().toISOString().slice(0, 10)), [tree, lensWords]);
  const { stageRef, worldRef, cam, zoomLabel, panning, dragged, flyTo, jumpTo, zoomBy, viewport, startPan } = useChartCamera(selected ? PANEL : 0);

  const under = (key: string, leader: string) => chainOf(tree, key).includes(leader);
  const openOf = (key: string) => (checks.get(key) ?? []).filter((check) => check.answer === null);
  const openInside = (leader: string) => [...checks].filter(([key, list]) => under(key, leader) && list.some((check) => check.answer === null)).map(([key]) => key);

  const select = (id: string, centre = true) => {
    const above = chainOf(tree, id);
    if (above.some((key) => folded.has(key))) setFolded(new Set([...folded].filter((key) => !above.includes(key))));
    setSelected(id);
    if (centre) setFrame({ id, centre: true });
  };
  const toggleFold = (id: string) => {
    const next = new Set(folded);
    if (next.has(id)) {
      next.delete(id);
      setFrame({ id, centre: false });
    } else next.add(id);
    setFolded(next);
  };

  // First view: the whole chart as it opens, framed once.
  const framed = useRef(false);
  useLayoutEffect(() => {
    if (framed.current) return;
    framed.current = true;
    jumpTo(fitTo(boundsOf(layout.nodes), { ...viewport(), height: viewport().height - 64 }, 1, 56));
  }, [jumpTo, layout, viewport]);
  // Going somewhere waits for the layout that shows it.
  useEffect(() => {
    if (!frame) return;
    const node = layout.nodes.get(frame.id);
    if (!node) return;
    if (frame.centre) flyTo(centerOn(node, viewport(), Math.max(cam.current.s, 0.85)), 640);
    else {
      const ids = [frame.id, ...(tree.kids.get(frame.id) ?? [])];
      flyTo(fitTo(boundsOf(layout.nodes, ids), { ...viewport(), height: viewport().height - 64 }, Math.max(cam.current.s, 0.6), 56), 640);
    }
    setFrame(null);
  }, [cam, flyTo, frame, layout, tree, viewport]);
  // The page's "answer first" goes to the first open question.
  const asked = useRef(ask);
  useEffect(() => {
    if (ask === asked.current) return;
    asked.current = ask;
    const first = [...checks].find(([, list]) => list.some((check) => check.answer === null));
    if (first) select(first[0]);
    else setTray(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the page asks, with today's chart
  }, [ask]);

  const [edgesShown, setEdgesShown] = useState(true);
  useEffect(() => {
    setEdgesShown(false);
    const timer = window.setTimeout(() => setEdgesShown(true), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [layout]);

  const ctx: CardContext = {
    tree, lensKey: "division", lensOf, folded, loading: new Set(),
    onCopyEmail: () => undefined,
    movable: false,
    onToggleFold: toggleFold,
  };
  const bounds = boundsOf(layout.nodes);
  const touched = (key: string) => fresh.has(key) || changed.has(key);
  const dimmed = (key: string) => only && !touched(key) && openOf(key).length === 0
    && !(folded.has(key) && [...fresh, ...changed.keys()].some((other) => under(other, key)));
  const hits = useMemo(() => searchPeople(tree, query), [tree, query]);
  const answer = async (check: CheckDto, value: string) => {
    setReopened(null);
    setSending(`${check.key}|${value}`);
    await change.run("answer", (api, version) => api.answer(data.id, version, check.key, value));
    setSending(null);
  };
  const options = (check: CheckDto, block?: boolean) => [...check.options].sort((a, b) => Number(b.lean) - Number(a.lean)).map((option) => {
    const strong = check.answer === null ? option.lean : option.key === check.answer;
    return (
      <Button key={option.key} size="sm" variant={strong ? "default" : "outline"} className={block ? "w-full" : undefined}
        disabled={change.pending !== null} onClick={() => (option.key === check.answer ? setReopened(null) : void answer(check, option.key))}>
        {sending === `${check.key}|${option.key}` ? <Spinner className="size-3.5" /> : option.lean ? <Spark className={strong ? "text-primary-foreground" : undefined} /> : null}
        {words.option(check, option.key, option.label, option.from)}
      </Button>
    );
  });
  const short = (check: CheckDto) => {
    const who = words.person(check.subject)?.name ?? (check.kind === "noStart" && check.count === 1 ? check.title : null);
    return who ? `${who.split(" ")[0]} · ${t(`ask.${check.kind}`)}` : t(`ask.${check.kind}`);
  };

  /** The amber tab on a card's top edge: its open question, a tick once answered, or what a folded team holds. */
  const tab = (id: string) => {
    const mine = checks.get(id) ?? [];
    const waiting = mine.filter((check) => check.answer === null);
    if (waiting.length) {
      return (
        <button type="button" className="imp-ask" onClick={(event) => { event.stopPropagation(); select(id, false); }}>
          <i aria-hidden>?</i>{t(`ask.${waiting[0]!.kind}`)}
        </button>
      );
    }
    if (mine.length) return <span className="imp-done" title={t("answered")}><Check aria-hidden /></span>;
    if (folded.has(id)) {
      const inside = openInside(id);
      if (inside.length) {
        return (
          <button type="button" className="imp-ask" onClick={(event) => { event.stopPropagation(); select(inside[0]!); }}>
            <i aria-hidden>?</i>{t("inside", { count: inside.length })}
          </button>
        );
      }
    }
    return null;
  };

  const person = selected ? people.get(selected) : undefined;
  const manager = person?.managerKey ? people.get(person.managerKey) : undefined;

  return (
    <div className="relative h-[calc(100dvh-13.5rem)] min-h-[34rem] overflow-hidden rounded-surface bg-section">
      <div
        ref={stageRef}
        className={cn("oc-stage imp-dots h-full w-full", panning && "oc-panning")}
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest(".oc-node, [data-oc-overlay]")) return;
          startPan(event);
        }}
        onClickCapture={(event) => {
          if (dragged.current) {
            event.stopPropagation();
            event.preventDefault();
            dragged.current = false;
          }
        }}
        onClick={(event) => {
          if (!(event.target as HTMLElement).closest(".oc-node, [data-oc-overlay]") && selected) setSelected(null);
        }}
      >
        <div ref={worldRef} className="oc-world">
          <svg className={cn("oc-edges", !edgesShown && "oc-hide")} width={Math.max(1, bounds.x1 + 80)} height={Math.max(1, bounds.y1 + 80)} aria-hidden>
            {edgesShown ? layout.edges.map((edge) => <path key={`${edge.from}>${edge.to}`} d={edgePath(edge, layout.nodes.get(edge.to)!)} />) : null}
          </svg>
          {[...layout.nodes].map(([id, node]) => {
            const lens = lensOf(id);
            const name = tree.people.get(id)?.displayName;
            return (
              <div
                key={id}
                role="button"
                tabIndex={0}
                aria-label={name}
                // eslint-disable-next-line no-restricted-syntax -- a chart node toggles its own selection; not a choice among options
                aria-pressed={selected === id}
                onClick={() => select(id, false)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    select(id, false);
                  }
                }}
                className={cn(
                  "oc-node bg-card",
                  node.kind === "lead" ? cn("oc-lead rounded-surface", node.top && "oc-top") : "oc-pc rounded-surface",
                  id === tree.viewerKey && "oc-you",
                  selected === id && "oc-sel",
                  dimmed(id) && "oc-dim",
                )}
                style={{ transform: `translate(${node.x}px, ${node.y}px)`, width: node.w, height: node.h, ...(lens?.color ? ({ "--lc": lens.color } as CSSProperties) : {}) }}
              >
                {isLead(tree, id) ? <LeadCard id={id} ctx={ctx} /> : <PersonCard id={id} ctx={ctx} />}
                {tab(id)}
                {changed.has(id) && !fresh.has(id) && id !== tree.viewerKey ? <span className="oc-badge oc-up">{t("changed")}</span> : null}
              </div>
            );
          })}
        </div>
      </div>

      <div data-oc-overlay className="absolute start-3.5 top-3.5 z-10 flex max-w-[calc(100%-7rem)] flex-wrap items-start gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("find")} aria-label={t("find")} autoComplete="off"
            onKeyDown={(event) => {
              if (event.key === "Enter" && hits[0]) { select(hits[0].employeeKey); setQuery(""); }
              if (event.key === "Escape") setQuery("");
            }}
            className="h-10 w-72 rounded-control border bg-popover ps-9 pe-3 text-sm shadow-overlay outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" />
          {query.trim() ? (
            <div className="absolute start-0 top-12 grid w-80 gap-0.5 rounded-control border bg-popover p-1.5 shadow-overlay">
              {hits.length ? hits.map((hit) => (
                <button key={hit.employeeKey} type="button" onClick={() => { select(hit.employeeKey); setQuery(""); }}
                  className="flex w-full items-center gap-2.5 rounded-inset px-2 py-1.5 text-start outline-none hover:bg-inlay focus-visible:bg-inlay">
                  <OrgAvatar id={hit.employeeKey} size="sm" ctx={ctx} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{hit.displayName}</span>
                    <span className="block truncate text-xs text-muted-foreground">{[hit.jobTitle, hit.unit?.name].filter(Boolean).join(" · ")}</span>
                  </span>
                </button>
              )) : <p className="px-2.5 py-2 type-meta text-muted-foreground">{t("noneFound", { name: query.trim() })}</p>}
            </div>
          ) : null}
        </div>
        {views}
        {again ? (
          // eslint-disable-next-line no-restricted-syntax -- one filter that turns on and off, not a choice among options
          <Button variant="outline" className={cn("h-10 bg-popover", only && "bg-primary-tint")} aria-pressed={only} onClick={() => setOnly(!only)}>
            {t("onlyChanges")}
          </Button>
        ) : null}
      </div>

      {selected ? null : <ChartZoomControls placement="top" label={zoomLabel} onZoom={(factor) => zoomBy(factor)} onFit={() => flyTo(fitTo(boundsOf(layout.nodes), { ...viewport(), height: viewport().height - 64 }, 1, 56))} />}

      {data.checks.length > 0 ? (
        <div data-oc-overlay className={cn("absolute bottom-4 z-10 grid w-[min(44rem,calc(100%-2rem))] -translate-x-1/2 justify-items-center gap-2.5 rtl:translate-x-1/2",
          selected ? "start-[calc(50%-11.875rem)] w-[min(40rem,calc(100%-26rem))]" : "start-1/2")}>
          {tray ? <div className="max-h-[min(28rem,calc(100dvh-24rem))] w-full overflow-auto rounded-surface shadow-overlay ring-1 ring-border animate-in fade-in-0 slide-in-from-bottom-2">{settle}</div> : null}
          <div className="flex max-w-full flex-wrap items-center gap-2 rounded-surface border bg-popover py-1.5 ps-3 pe-1.5 shadow-overlay">
            {open.length ? (
              <>
                <span className="inline-flex items-center gap-2 pe-1 type-label font-semibold text-foreground">
                  <span className="grid size-[1.375rem] place-items-center rounded-full bg-warning text-xs font-bold imp-on-warning">{open.length}</span>
                  {t("toAnswer")}
                </span>
                {open.slice(0, 3).map((check) => {
                  const who = [...checks].find(([, list]) => list.includes(check))?.[0];
                  const name = who ? people.get(who)?.name : null;
                  return (
                    <button key={check.key} type="button" onClick={() => (who ? select(who) : setTray(true))}
                      className="inline-flex max-w-64 items-center gap-2 rounded-full bg-inlay py-0.5 ps-0.5 pe-3 text-[0.8125rem] hover:ring-1 hover:ring-border">
                      {name && check.kind !== "sameJob" ? <PersonAvatar name={name} size="xs" /> : <span className="grid size-6 place-items-center rounded-full bg-card text-muted-foreground"><Briefcase className="size-3.5" aria-hidden /></span>}
                      <span className="truncate">{short(check)}</span>
                    </button>
                  );
                })}
              </>
            ) : (
              <span className="inline-flex items-center gap-2 pe-1 type-label font-semibold text-foreground">
                <span className="grid size-[1.375rem] place-items-center rounded-full bg-success-subtle text-success"><Check className="size-3.5" aria-hidden /></span>
                {t("allAnswered")}
              </span>
            )}
            <Button variant="ghost" size="sm" className="text-muted-foreground" aria-expanded={tray} onClick={() => setTray(!tray)}>
              {tray ? <ChevronDown className="size-4" aria-hidden /> : <ChevronUp className="size-4" aria-hidden />}
              {tray ? t("hide") : t("all", { count: data.checks.length })}
            </Button>
          </div>
        </div>
      ) : null}

      {person ? (
        <aside data-oc-overlay aria-label={person.name}
          className="absolute end-3.5 top-3.5 bottom-3.5 z-20 flex w-[22.25rem] flex-col overflow-hidden rounded-surface border bg-popover shadow-overlay animate-in fade-in-0 slide-in-from-right-4">
          <div className="relative grid justify-items-center gap-1 px-5 pt-6 pb-4 text-center">
            <Button variant="ghost" size="icon-sm" className="absolute end-3 top-3 text-muted-foreground" onClick={() => setSelected(null)} aria-label={t("close")}><X className="size-4" aria-hidden /></Button>
            <OrgAvatar id={person.key} size="xl" ctx={ctx} />
            <h3 className="mt-2 font-editorial text-xl font-semibold text-foreground">{person.name}</h3>
            <p className="type-body text-muted-foreground">{person.title}</p>
            <div className="oc-chips">
              <span className="oc-chip"><Building2 />{person.unit}</span>
              {person.place ? <span className="oc-chip"><MapPin />{person.place}</span> : null}
            </div>
          </div>
          <div className="grid content-start gap-4 overflow-auto px-5 pb-5">
            {(checks.get(person.key) ?? []).map((check) => check.answer === null || reopened === check.key ? (
              <div key={check.key} className="grid gap-2.5 rounded-control bg-warning-subtle p-3.5">
                <p className="flex items-start gap-2.5 type-label font-semibold text-foreground">
                  <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-warning text-[0.6875rem] font-bold imp-on-warning">?</span>
                  {words.title(check)}
                </p>
                <div className="grid gap-1.5">{options(check, true)}</div>
              </div>
            ) : (
              <div key={check.key} className="flex items-center gap-2.5 rounded-control bg-success-subtle px-3 py-2.5">
                <Check className="size-4 shrink-0 text-success" aria-hidden />
                <span className="min-w-0 flex-1 type-meta text-foreground">
                  {words.title(check)}
                  <span className="block text-muted-foreground">{(() => { const chosen = check.options.find((option) => option.key === check.answer); return chosen ? words.option(check, chosen.key, chosen.label, chosen.from) : null; })()}</span>
                </span>
                <Button variant="ghost" size="sm" onClick={() => setReopened(check.key)} disabled={change.pending !== null}>{t("change")}</Button>
              </div>
            ))}
            {changed.get(person.key) ? (
              <div className="grid gap-1.5">
                <span className="type-eyebrow text-muted-foreground">{t("whatChanges")}</span>
                <Changes changes={changed.get(person.key)!} />
              </div>
            ) : null}
            <dl className="grid grid-cols-[6.25rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 type-body">
              <dt className="type-meta text-muted-foreground">{t("manager")}</dt>
              <dd className="min-w-0">
                {manager ? (
                  <button type="button" onClick={() => select(manager.key)} className="inline-flex max-w-full items-center gap-2 rounded-full bg-inlay py-0.5 ps-0.5 pe-2.5 text-sm hover:ring-1 hover:ring-border">
                    <OrgAvatar id={manager.key} size="xs" ctx={ctx} /><span className="truncate">{manager.name}</span>
                  </button>
                ) : t("topOfCompany")}
              </dd>
              {person.directCount ? (
                <>
                  <dt className="type-meta text-muted-foreground">{t("team")}</dt>
                  <dd>{person.totalCount > person.directCount ? t("teamAll", { direct: person.directCount, total: person.totalCount }) : t("teamDirect", { direct: person.directCount })}</dd>
                </>
              ) : null}
              <dt className="type-meta text-muted-foreground">{t("startsOn")}</dt>
              <dd>
                {person.startAssumed && openOf(person.key).some((check) => check.kind === "noStart")
                  ? <span className="inline-flex items-center gap-1.5 font-medium"><span aria-hidden className="size-2 rounded-full bg-warning" />{t("noDate")}</span>
                  : format.dateTime(new Date(`${person.start}T00:00:00`), { day: "numeric", month: "short", year: "numeric" })}
              </dd>
            </dl>
            <p className="flex items-center gap-1.5 type-meta text-muted-foreground"><FileSpreadsheet className="size-3.5" aria-hidden />{person.from}</p>
          </div>
        </aside>
      ) : null}
    </div>
  );
}
