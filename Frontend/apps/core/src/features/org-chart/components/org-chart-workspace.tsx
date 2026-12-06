"use client";

import { PeopleChartSkeleton } from "@/features/organization/components/organization-skeletons";
import { SearchMark } from "@repo/ds";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeftRight, Briefcase, Building2, Crosshair, Network, Palette, UserRoundPlus } from "@repo/ds/icons";
import type { ChangePersonRef, OrgChartDto, OrgChartHistoryDto, OrgChartOpenRoleDto, OrgChartPersonDto, WorkforceChangeDto } from "@repo/api";
import { canAccessCorePeople, canEnterPerformance, canAccessCoreTeam, canManageCoreEmployees, canManageCoreReporting, canViewCoreOrganization, canViewWorkforceAccess, useAuth, PageRefusal } from "@repo/auth";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  cn,
} from "@repo/ds";
import { FilterChips, Segmented } from "@repo/ds/choice";
import { PagePermissionNotice, RecordPanel, RecordPanelBody, RecordPanelFact, RecordPanelFacts, RecordPanelFooter, RecordPanelGroup, RecordPanelHeader, RecordPanelMark, recordPanelFloating } from "@repo/ds/shell";
import { useFormat } from "@repo/ds/lib/use-format";
import { canAccessEmployeeRoster } from "@/lib/employee-roster-access";
import { useOrgChart, useOrgChartBranches, useOrgChartChanges, useOrgChartSearch, useReviewProgress, type ChartHistoryWindow } from "../api/use-org-chart";
import { changesBetween, coversDay } from "../model/org-chart-history";
import { useOrgChartAccess } from "@repo/auth";
import {
  HR_LENSES,
  addDays,
  boundsOf,
  buildTree,
  centerOn,
  createLens,
  dottedPath,
  edgePath,
  fitTo,
  fitTop,
  isInBranchOf,
  isMore,
  isOrderedLens,
  isPlaceholder,
  isRole,
  isoDay,
  layoutChart,
  litLine,
  mergeWindows,
  parentOf,
  roleId,
  searchPeople,
  stepFrom,
  timeWindow,
  type LensKey,
  type LensWords,
  type OrgTree,
  type OrgView,
} from "../model/org-chart-model";
import { ChainPill, LeadCard, MoreCard, OrgAvatar, PersonCard, RoleCard, type CardContext } from "./org-chart-cards";
import { OpenRolePanel, type OpenRoleDraft } from "./open-role-panel";
import { ChartZoomControls, useChartCamera } from "./chart-stage";
import { ChangePanel, type ChangeDraft, type ChangeKind } from "@/features/people/changes/change-panel";
import { ComingUpCard } from "@/features/people/changes/coming-up";
import { useChangeRights, useUpcomingChanges } from "@/features/people/changes/use-changes";
import { useNotInvited } from "@/features/people/api/use-people";
import { useOrganizationSearch } from "@/features/organization/api/use-organization";
import { useInvitationMutations } from "@/features/people/api/use-people-directory";

const PANEL_WIDTH = 344;
const CHANGE_PANEL_WIDTH = 452;

/** A change open in the panel slot: who, which kind, and (from a drop) the new manager, or the change being edited. */
type OpenChange = { id: string; kind: ChangeKind; managerKey: string | null; editing: WorkforceChangeDto | null };
/** An open role in the panel slot: a new one under a manager, or one being edited. */
type OpenRoleEdit = { editing: OrgChartOpenRoleDto | null; manager: ChangePersonRef; unit: { id: string; name: string } | null };
/** The dashed card a new role previews as, until it is saved. */
const DRAFT_ROLE = "draft";
const SETTLE_MS = 470;
/** A windowed chart asks Core HR once typing pauses. */
const SEARCH_PAUSE_MS = 200;
const NO_ROOTS: string[] = [];

type FitRequest = { mode: "fit" | "top" } | { mode: "centre"; id: string; s: number } | { mode: "ids"; ids: string[] } | null;

/** The dock's populations (D-130): picking one dims the rest and frames its people. */
type Population = "everyone" | "joining" | "leave" | "roles" | "uninvited";
/** Above this many people, the whole company opens with each of the leader's reports folded, so it reads (B-488). */
const FOLD_ABOVE = 40;
/** How long a saved move keeps its preview while the chart reads it back. */
const HOLD_MS = 3000;

/**
 * Organization's People view: the people org chart on the Organization's date (null is today; another date is for
 * HR). The previous chart stays on screen while the next date loads; during Replay the camera fits each step.
 */
export default function OrgChartWorkspace({ asOf, replaying, reach = null, still = false, searchTarget = null }: {
  asOf: string | null;
  replaying: boolean;
  /** The page header's search slot: the chart's search sits there, beside the views. */
  searchTarget?: HTMLElement | null;
  /** The hand is dragging the date: each one shows at once, without cards gliding into place. */
  still?: boolean;
  /** The days Organization's time slider reaches, read once as the chart's history (HR). */
  reach?: ChartHistoryWindow | null;
}) {
  const t = useTranslations("orgChart");
  const { user } = useAuth();
  const access = useOrgChartAccess();
  const canView = access.canSee;
  const chart = useOrgChart(asOf, reach);

  if (access.isLoading) return <Frame><StageSkeleton /></Frame>;
  if (!canView) {
    return (
      <div className="p-6">
        {access.narrowed ? (
          <PagePermissionNotice title={t("access.narrowed.title")} description={t("access.narrowed.description")} />
        ) : (
          <PageRefusal />
        )}
      </div>
    );
  }
  if (chart.isLoading || (!chart.data && !chart.error)) return <Frame><StageSkeleton /></Frame>;
  if (chart.error || !chart.data) {
    return (
      <Frame>
        <div className="grid flex-1 place-items-center bg-section px-6">
          <Alert variant="destructive" className="max-w-xl">
            <AlertTriangle className="size-4" />
            <AlertTitle>{t("states.error")}</AlertTitle>
            <AlertDescription>
              {chart.error?.message}
              <Button variant="outline" size="sm" className="mt-3" onClick={() => void chart.refetch()}>
                {t("states.retry")}
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      </Frame>
    );
  }
  if (!chart.data.people.length) {
    return (
      <Frame>
        <div className="grid flex-1 place-items-center bg-section px-6">
          <div className="grid justify-items-center gap-3">
            <p className="type-body-secondary">{t("states.empty")}</p>
            {canAccessEmployeeRoster(user) ? (
              <Button asChild variant="outline" size="sm"><Link href="/people">{t("states.emptyAction")}</Link></Button>
            ) : null}
          </div>
        </div>
      </Frame>
    );
  }
  return <OrgChart data={chart.data} history={chart.history} historyWaiting={chart.historyWaiting} asOf={asOf} replaying={replaying} still={still} searchTarget={searchTarget} />;
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full flex-col overflow-hidden">{children}</div>;
}

function StageSkeleton() {
  // The chart's own shape: its controls float over the stage, there is no toolbar row (D-121).
  return <PeopleChartSkeleton />;
}

function OrgChart({ data, history, historyWaiting, asOf, replaying, still, searchTarget }: {
  data: OrgChartDto;
  searchTarget: HTMLElement | null;
  /** The chart's history over the slider's reach: the changes coming after the date are read from it. */
  history: OrgChartHistoryDto | undefined;
  historyWaiting: boolean;
  asOf: string | null;
  replaying: boolean;
  still: boolean;
}) {
  const t = useTranslations("orgChart");
  const tc = useTranslations("changes");
  const { user } = useAuth();
  const params = useSearchParams();

  // ── Time (HR): past and future dates, upcoming changes, Replay ──
  const hr = canAccessCorePeople(user);
  const today = useMemo(() => isoDay(Date.now()), []);
  const date = asOf ?? today;
  const range = useMemo(() => timeWindow(today), [today]);
  const showsChanges = hr && !replaying && date >= range.lo && date < range.hi;
  // Review progress is today's, from Performance: offered to anyone who can enter it, on today's chart only.
  const reviewLens = canEnterPerformance(user) && date === today;
  const after = addDays(date, 1);
  const known = history !== undefined && coversDay(history, after) && coversDay(history, range.hi);
  const changes = useOrgChartChanges(after, range.hi, showsChanges && !known && !historyWaiting);
  const derived = useMemo(() => (showsChanges && known ? changesBetween(history, after, range.hi) : undefined), [showsChanges, known, history, after, range.hi]);
  const upcoming = showsChanges ? derived ?? changes.data : undefined;

  // ── Above 3,000 people the chart is a window; branches load as people open them, for the chart's date ──
  const windowed = data.window !== null;
  const [opened, setOpened] = useState<{ asOf: string | null; roots: string[] }>({ asOf, roots: [] });
  const roots = windowed && opened.asOf === asOf ? opened.roots : NO_ROOTS;
  const branches = useOrgChartBranches(asOf, roots);
  const loadBranch = useCallback((key: string) => {
    setOpened((current) => {
      const list = current.asOf === asOf ? current.roots : [];
      return list.includes(key) ? current : { asOf, roots: [...list, key] };
    });
  }, [asOf]);
  const loading = useMemo(() => new Set(roots.filter((_, index) => branches.status[index] === "loading")), [roots, branches.status]);
  const failed = useMemo(() => roots.filter((_, index) => branches.status[index] === "failed"), [roots, branches.status]);
  useEffect(() => {
    if (!failed.length) return;
    toast.error(t("states.branchError"));
    setOpened((current) => ({ ...current, roots: current.roots.filter((root) => !failed.includes(root)) }));
  }, [failed, t]);
  const merged = useMemo(() => mergeWindows(data, branches.windows), [data, branches.windows]);

  // ── A change in the panel: the chart itself previews where the person (and their team) will sit ──
  const rights = useChangeRights();
  const records = useUpcomingChanges(rights.seeComing && hr);
  const [change, setChange] = useState<OpenChange | null>(null);
  const [draft, setDraft] = useState<ChangeDraft | null>(null);
  // A saved move keeps its preview until the chart reads it back (or a moment passes), so the old line never flashes.
  const [held, setHeld] = useState<{ id: string; draft: ChangeDraft; data: OrgChartDto } | null>(null);
  useEffect(() => {
    if (!held) return;
    if (held.data !== data) {
      setHeld(null);
      return;
    }
    const timer = window.setTimeout(() => setHeld(null), HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [held, data]);
  const [roleEdit, setRoleEdit] = useState<OpenRoleEdit | null>(null);
  const [roleDraft, setRoleDraft] = useState<OpenRoleDraft | null>(null);
  const withRoleDraft = useMemo(() => {
    if (!roleEdit || !roleDraft) return merged;
    const id = roleEdit.editing?.id ?? DRAFT_ROLE;
    const shown = roleDraft.status === "Open" || roleDraft.status === "OnHold";
    const card: OrgChartOpenRoleDto = {
      id,
      jobTitle: roleDraft.jobTitle || t("role.untitled"),
      managerKey: roleDraft.managerKey,
      unit: roleDraft.unitName ? { id: "", name: roleDraft.unitName, divisionId: null, divisionName: null } : null,
      targetStartDate: roleDraft.targetStartDate,
      status: roleDraft.status,
    };
    const others = merged.openRoles.filter((role) => role.id !== id);
    return { ...merged, openRoles: shown ? [...others, card] : others };
  }, [merged, roleEdit, roleDraft, t]);
  const previewed = useMemo(() => {
    const data = withRoleDraft;
    const moving = change && draft ? { id: change.id, draft } : held;
    if (!moving) return data;
    const subject = data.people.find((person) => person.employeeKey === moving.id);
    if (!subject || moving.draft.managerKey === subject.managerKey && !moving.draft.teamManagerKey) return data;
    return {
      ...data,
      people: data.people.map((person) =>
        person.employeeKey === moving.id ? { ...person, managerKey: moving.draft.managerKey }
          : moving.draft.teamManagerKey && person.managerKey === moving.id ? { ...person, managerKey: moving.draft.teamManagerKey }
          : person),
    };
  }, [withRoleDraft, change, draft, held]);
  const tree = useMemo(() => buildTree(previewed, upcoming ?? []), [previewed, upcoming]);

  const requested = params.get("focus");
  const initialFocus = requested && tree.people.has(requested) ? requested : tree.viewerKey;
  // HR, and anyone with nobody around or under them, open on the whole company (B-371); a link to someone opens on them.
  const viewer = tree.viewerKey ? tree.people.get(tree.viewerKey) : undefined;
  const alone = !viewer || (!viewer.managerKey && viewer.directCount === 0);
  const wholeFirst = params.get("chart") === "company" || (!(requested && tree.people.has(requested)) && (hr || alone));
  const [view, setView] = useState<OrgView>(wholeFirst || !initialFocus ? "company" : "focus");
  const [focus, setFocus] = useState<string | null>(initialFocus);
  // A large company opens on its top three levels: the leader, their reports and those reports' own reports, each
  // team below that folded under its count.
  const [folded, setFolded] = useState<Set<string>>(() => {
    if (view !== "company" || tree.people.size <= FOLD_ABOVE) return new Set();
    const leaders = new Set([...tree.people.values()].filter((person) => !person.managerKey).map((person) => person.employeeKey));
    const second = new Set([...tree.people.values()].filter((person) => person.managerKey && leaders.has(person.managerKey)).map((person) => person.employeeKey));
    return new Set([...tree.people.values()]
      .filter((person) => person.managerKey && second.has(person.managerKey) && (tree.kids.get(person.employeeKey)?.length ?? 0) > 0)
      .map((person) => person.employeeKey));
  });
  const [unfolded, setUnfolded] = useState<Set<string>>(() => new Set());
  const [chosenLens, setLensKey] = useState<LensKey>("division");
  const lensKey: LensKey = chosenLens === "review" && !reviewLens ? "division" : chosenLens;
  const progress = useReviewProgress(lensKey === "review");
  const [chosenFilter, setFilter] = useState<string | null>(null);
  // A legend filter belongs to the lens it was picked in.
  const filter = lensKey === chosenLens ? chosenFilter : null;
  const reviewByKey = useMemo(() => new Map(progress.data?.people.map((p) => [p.employeeKey, p]) ?? []), [progress.data]);
  const [selected, setSelected] = useState<string | null>(requested && tree.people.has(requested) ? requested : null);
  const [lit, setLit] = useState<string | null>(null);
  const [animate, setAnimate] = useState(true);
  const [fitRequest, setFitRequest] = useState<FitRequest>({ mode: view === "focus" ? "top" : "fit" });

  const layout = useMemo(() => layoutChart(tree, { view, focus, folded, unfolded }), [tree, view, focus, folded, unfolded]);
  const lensWords = useMemo<LensWords>(() => ({
    leadership: t("lens.leadership"),
    tenure: [t("lens.tenure0"), t("lens.tenure1"), t("lens.tenure2"), t("lens.tenure3")],
    span: [t("lens.span0"), t("lens.span1"), t("lens.span2")],
    review: [t("lens.review0"), t("lens.review1"), t("lens.review2"), t("lens.review3"), t("lens.review4"), t("lens.review5")],
  }), [t]);
  const lensOf = useMemo(() => createLens(tree, lensKey, lensWords, data.asOf, reviewByKey, data.window?.divisions),
    [tree, lensKey, lensWords, data.asOf, reviewByKey, data.window]);
  const litIds = useMemo(() => litLine(tree, lit), [tree, lit]);

  // ── Camera: the Organization's shared chart canvas ──
  const { stageRef, worldRef, cam, zoomLabel, panning, dragged, flyTo, zoomBy, viewport, startPan } =
    useChartCamera(change || roleEdit ? CHANGE_PANEL_WIDTH : selected ? PANEL_WIDTH : 0);

  useLayoutEffect(() => {
    if (!fitRequest) return;
    const v = viewport();
    if (fitRequest.mode === "centre") {
      const node = layout.nodes.get(fitRequest.id);
      if (node) flyTo(centerOn(node, v, fitRequest.s), 700);
    } else if (fitRequest.mode === "ids") {
      const ids = fitRequest.ids.filter((id) => layout.nodes.has(id));
      if (ids.length) flyTo(fitTo(boundsOf(layout.nodes, ids), v), 700);
    } else {
      const bounds = boundsOf(layout.nodes);
      // In Organization the controls float over the stage's top and the dock and time over its foot: fits sit between.
      const under = searchTarget ? 72 : 0;
      const room = { ...v, height: v.height - under - (searchTarget ? 60 : 0) };
      const camera = fitRequest.mode === "top" ? fitTop(bounds, room) : fitTo(bounds, room);
      flyTo({ ...camera, y: camera.y + under });
    }
    setFitRequest(null);
  }, [fitRequest, layout, flyTo, viewport, searchTarget]);

  // Edges wait for the cards to settle in their new places; cards that jump (dragging the date) keep them drawn.
  const [edgesShown, setEdgesShown] = useState(false);
  useEffect(() => {
    if (!animate) {
      setEdgesShown(true);
      return;
    }
    setEdgesShown(false);
    const timer = window.setTimeout(() => setEdgesShown(true), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [layout, animate]);

  // ── Drag to change manager (HR who manage people, today or later) ──
  const movable = (canManageCoreEmployees(user) || canManageCoreReporting(user)) && date >= today && !replaying;
  type CardDrag = { id: string; x: number; y: number; over: string | null; target: string | null; refused: string | null };
  const cardDrag = useRef<CardDrag | null>(null);
  const [drag, setDrag] = useState<CardDrag | null>(null);
  // The chip follows the pointer on its own; the chart renders again only when what's under it changes (B-419).
  const chipRef = useRef<HTMLSpanElement>(null);
  const chipAt = (at: { x: number; y: number }) => `translate(${at.x + 14}px, ${at.y + 14}px)`;
  /** A new manager must be on the chart today, outside the person's own branch, and not their manager already. */
  const canReportTo = (id: string, manager: string) =>
    manager !== id && tree.people.has(manager) && !tree.ghosts.has(manager)
    && !isInBranchOf(tree, manager, id) && tree.people.get(id)?.managerKey !== manager;
  /** Why a drop is refused, in the chip under the pointer (the server refuses the same). */
  const refusedBecause = (id: string, manager: string) => {
    const name = (key: string) => (tree.people.get(key)?.displayName ?? "").split(" ")[0] ?? "";
    if (manager === id || !tree.people.has(manager)) return null;
    if (tree.people.get(id)?.managerKey === manager) return tc("refused.already", { name: tree.people.get(manager)?.displayName ?? "" });
    if (isInBranchOf(tree, manager, id)) return tc("refused.inBranch", { target: name(manager), name: name(id) });
    return null;
  };

  function startCardDrag(event: React.PointerEvent, id: string) {
    const stage = stageRef.current!.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY };
    dragged.current = false;
    const move = (e: PointerEvent) => {
      if (!dragged.current && Math.hypot(e.clientX - start.x, e.clientY - start.y) <= 5) return;
      dragged.current = true;
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-oc-id]")?.dataset.ocId ?? null;
      const target = over && canReportTo(id, over) ? over : null;
      const next = { id, x: e.clientX - stage.left, y: e.clientY - stage.top, over, target, refused: over && !target ? refusedBecause(id, over) : null };
      cardDrag.current = next;
      if (chipRef.current) chipRef.current.style.transform = chipAt(next);
      setDrag((current) => (current && current.over === next.over && current.target === next.target && current.refused === next.refused ? current : next));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const dropped = cardDrag.current;
      cardDrag.current = null;
      setDrag(null);
      if (dropped?.target) {
        setSelected(null);
        setChange({ id: dropped.id, kind: "job", managerKey: dropped.target, editing: null });
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function onPointerDown(event: React.PointerEvent) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("[data-oc-overlay]")) return;
    const card = (event.target as HTMLElement).closest<HTMLElement>("[data-oc-drag]");
    if (movable && card && !(event.target as HTMLElement).closest("button")) {
      startCardDrag(event, card.dataset.ocId!);
      return;
    }
    startPan(event);
  }

  // ── Actions ──
  const relayout = (fit: FitRequest, still = false) => {
    setAnimate(!still);
    setFitRequest(fit);
  };
  const centreOn = (target: string) => {
    const id = isRole(target) ? parentOf(tree, target) ?? target : target;
    setView("focus");
    setFocus(id);
    setSelected(id);
    setLit(null);
    relayout({ mode: "top" });
  };
  const select = (id: string) => {
    setSelected(id);
    setLit(view === "company" ? (isRole(id) ? parentOf(tree, id) : id) : null);
    setAnimate(false);
  };
  const [arriving, setArriving] = useState<string | null>(null);
  const goTo = (id: string) => {
    setQuery("");
    if (!tree.people.has(id)) {
      loadBranch(id);
      setArriving(id);
      return;
    }
    if (view === "focus") {
      centreOn(id);
      return;
    }
    setSelected(id);
    setLit(id);
    setFolded((current) => {
      const next = new Set(current);
      for (let up = parentOf(tree, id); up; up = parentOf(tree, up)) next.delete(up);
      return next;
    });
    relayout({ mode: "centre", id, s: 0.9 });
  };
  // The latest goTo, for when the branch arrives (Next's bundled React has no useEffectEvent yet).
  const goToLatest = useRef(goTo);
  useEffect(() => { goToLatest.current = goTo; });
  useEffect(() => {
    if (!arriving || !tree.people.has(arriving)) return;
    setArriving(null);
    goToLatest.current(arriving);
  }, [arriving, tree]);
  // A link to someone outside the first window loads them.
  const missing = requested && windowed && !tree.people.has(requested) ? requested : null;
  useEffect(() => {
    if (!missing) return;
    loadBranch(missing);
    setArriving(missing);
  }, [missing, loadBranch]);
  // Around someone shows their whole team.
  const aroundRoot = view === "focus" ? layout.root : null;
  useEffect(() => {
    if (aroundRoot && tree.loadable.has(aroundRoot)) loadBranch(aroundRoot);
  }, [aroundRoot, tree, loadBranch]);

  const toggleFold = (id: string) => {
    if (tree.unopened.has(id)) {
      loadBranch(id);
      if (view === "focus") setUnfolded((current) => new Set(current).add(id));
      else setFolded((current) => { const next = new Set(current); next.delete(id); return next; });
      relayout(null);
      return;
    }
    const flip = (current: Set<string>) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    };
    if (view === "focus") {
      setUnfolded((current) => (layout.folded.has(id) ? new Set(current).add(id) : flip(current)));
    } else setFolded(flip);
    relayout(null);
  };
  const switchView = (next: OrgView) => {
    if (next === "focus" && view === "focus") setFocus(tree.viewerKey);
    if (next === "focus" && !focus) setFocus(tree.viewerKey);
    setView(next);
    setLit(null);
    relayout({ mode: next === "focus" ? "top" : "fit" });
  };
  // Replay (Organization's time bar): the whole company, the camera fitting it as it grows at each step.
  useEffect(() => {
    if (!replaying) return;
    setView("company");
    setSelected(null);
    setLit(null);
  }, [replaying]);
  const stepKey = `${data.asOf}|${replaying}`;
  const lastStep = useRef(stepKey);
  useEffect(() => {
    if (lastStep.current === stepKey) return;
    lastStep.current = stepKey;
    setAnimate(!still);
    if (replaying) relayout({ mode: "fit" });
    // relayout is recreated each render; the step is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey]);

  const copyEmail = (person: OrgChartPersonDto) => {
    if (!person.workEmail) return;
    void navigator.clipboard?.writeText(person.workEmail).then(() => toast.success(t("card.copied")));
  };

  const ctx: CardContext = {
    tree, lensKey, lensOf, folded: layout.folded, loading,
    onCopyEmail: copyEmail, movable, onToggleFold: toggleFold,
  };

  // ── Keyboard: Enter selects; arrows move to the manager, reports and peers ──
  function onNodeKey(event: KeyboardEvent<HTMLDivElement>, id: string, kind: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (kind === "chain") centreOn(id);
      else if (!isMore(id)) select(id);
      else if (tree.loadable.has(parentOf(tree, id)!)) loadBranch(parentOf(tree, id)!);
      return;
    }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = isMore(id) ? null : stepFrom(tree, id, event.key);
    if (!next) return;
    if (!layout.nodes.has(next)) {
      centreOn(next);
      return;
    }
    setSelected(next);
    setLit(view === "company" ? next : null);
    setAnimate(false);
    flyTo(centerOn(layout.nodes.get(next)!, viewport(), cam.current.s), 360);
    requestAnimationFrame(() => stageRef.current?.querySelector<HTMLElement>(`[data-oc-id="${CSS.escape(next)}"]`)?.focus({ preventScroll: true }));
  }

  // ── Search ──
  const [query, setQuery] = useState("");
  const [hit, setHit] = useState(0);
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(query.trim()), SEARCH_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);
  const found = useOrgChartSearch(asOf, term, windowed);
  const searching = windowed && (term !== query.trim() || found.isFetching);
  const local = useMemo(() => searchPeople(tree, query), [tree, query]);
  const hits = windowed ? (term ? (found.data ?? []) : []) : local;
  function onSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && hits.length) {
      event.preventDefault();
      setHit((current) => (current + (event.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length);
    }
    if (event.key === "Enter" && hits[hit]) {
      event.preventDefault();
      goTo(hits[hit]!.employeeKey);
    }
    if (event.key === "Escape") setQuery("");
  }

  // ── Legend ──
  const legend = useMemo(() => {
    if (lensKey === "none") return [];
    const counts = new Map<string, { key: string; label: string; color: string | null; n: number }>();
    for (const [id, node] of layout.nodes) {
      if (node.kind === "chain" || node.kind === "more") continue;
      const lens = lensOf(id);
      if (!lens) continue;
      const entry = counts.get(lens.key) ?? { ...lens, n: 0 };
      entry.n += 1;
      counts.set(lens.key, entry);
    }
    return [...counts.values()].sort((a, b) => isOrderedLens(lensKey) ? a.key.localeCompare(b.key)
      : a.key === "lead" ? -1 : b.key === "lead" ? 1 : a.label.localeCompare(b.label));
  }, [layout, lensOf, lensKey]);

  const headcount = data.window?.headcount ?? data.people.length;
  /** HR who manage people add and edit open roles, on today's chart or later. */
  const managesRoles = rights.people && date >= today && !replaying;
  const closeRole = () => { setRoleEdit(null); setRoleDraft(null); };
  const addRoleUnder = (person: OrgChartPersonDto) => {
    setSelected(null);
    setChange(null);
    setRoleEdit({
      editing: null,
      manager: { employeeId: "", employeeKey: person.employeeKey, displayName: person.displayName },
      unit: person.unit ? { id: person.unit.id, name: person.unit.name } : null,
    });
  };
  const editRole = (role: OrgChartOpenRoleDto) => {
    const manager = tree.people.get(role.managerKey);
    setSelected(null);
    setRoleEdit({
      editing: role,
      manager: { employeeId: "", employeeKey: role.managerKey, displayName: manager?.displayName ?? "" },
      unit: role.unit ? { id: role.unit.id, name: role.unit.name } : null,
    });
  };
  const focusPerson = focus ? tree.people.get(focus) : undefined;
  const aroundLabel = !focus || focus === tree.viewerKey ? t("views.aroundYou") : t("views.aroundName", { name: focusPerson?.displayName.split(" ")[0] ?? "" });
  const bounds = boundsOf(layout.nodes);

  // ── The dock: who to look at (D-130); a population dims the rest and frames its people ──
  const workforce = canViewWorkforceAccess(user) && hr && !replaying;
  const notInvited = useNotInvited(workforce);
  const uninvited = useMemo(() => notInvited.data ?? new Map<string, string>(), [notInvited.data]);
  const [population, setPopulation] = useState<Population>("everyone");
  const members = useMemo<Record<Population, string[]>>(() => {
    const people = [...tree.people.keys()];
    return {
      everyone: [],
      joining: people.filter((id) => tree.ghosts.has(id)),
      leave: people.filter((id) => Boolean(tree.people.get(id)?.leave?.now)),
      roles: [...tree.roles.keys()],
      uninvited: people.filter((id) => uninvited.has(id) && !tree.ghosts.has(id)),
    };
  }, [tree, uninvited]);
  const shownSet = useMemo(() => (population === "everyone" ? null : new Set(members[population])), [population, members]);
  const populations = (["everyone", "joining", "leave", "roles", "uninvited"] as const)
    .filter((key) => key === "everyone" || members[key].length > 0 || key === population)
    .map((key) => ({ value: key, label: t(`dock.${key}`), count: key === "everyone" ? headcount : members[key].length }));
  function pickPopulation(next: Population) {
    setPopulation(next);
    setAnimate(false);
    if (next === "everyone") {
      relayout({ mode: "fit" }, true);
      return;
    }
    const ids = members[next];
    // Their managers open, so everyone picked is on the chart to frame.
    setView("company");
    setFolded((current) => {
      const opened = new Set(current);
      for (const id of ids) for (let up = parentOf(tree, id); up; up = parentOf(tree, up)) opened.delete(up);
      return opened;
    });
    relayout({ mode: "ids", ids }, true);
  }

  // ── Invite someone not in Fusion yet, from their panel (D-130) ──
  const invitations = useInvitationMutations();
  const invite = async (person: OrgChartPersonDto) => {
    const employeeId = uninvited.get(person.employeeKey);
    if (!employeeId) return;
    const first = person.displayName.split(" ")[0] ?? person.displayName;
    try {
      const result = await invitations.send.mutateAsync({ audience: "Chosen", employeeIds: [employeeId] });
      if (result.invited + result.linked > 0) toast.success(t("panel.invited", { name: first, email: person.workEmail ?? "" }));
      else toast.error(t("panel.notInvited", { name: first }));
    } catch {
      toast.error(t("panel.notInvited", { name: first }));
    }
  };

  const profileHref = (person: OrgChartPersonDto): string | null => {
    if (person.employeeKey === tree.viewerKey) return "/profile";
    if (canAccessEmployeeRoster(user)) return `/people/${person.employeeKey}`;
    if (canAccessCoreTeam(user) && person.managerKey === tree.viewerKey) return `/people/${person.employeeKey}`;
    return null;
  };

  // In Organization the search finds units too; one opens on Units (B-489).
  const router = useRouter();
  const findsUnits = Boolean(searchTarget) && canViewCoreOrganization(user);
  const units = useOrganizationSearch(term, today, findsUnits && term.length >= 2);
  const unitHits = findsUnits && term.length >= 2 ? (units.data ?? []).slice(0, 5) : [];
  const searchField = (
        <div className="relative w-[320px] max-w-full">
          <SearchMark busy={searching || units.isFetching} className="pointer-events-none absolute inset-s-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label={t("search.label")}
            placeholder={t("search.label")}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setHit(0); }}
            onKeyDown={onSearchKey}
            className="h-9 border-border bg-card ps-9"
            autoComplete="off"
          />
          {query.trim() ? (
            <div role="listbox" aria-label={t("search.label")} className="absolute inset-s-0 top-[calc(100%+6px)] z-30 grid w-[22rem] gap-0.5 rounded-menu border bg-popover p-1 shadow-overlay">
              {hits.length ? hits.map((person, index) => (
                <button
                  key={person.employeeKey}
                  type="button"
                  role="option"
                  aria-selected={index === hit}
                  onMouseEnter={() => setHit(index)}
                  onClick={() => goTo(person.employeeKey)}
                  className={cn("flex w-full items-center gap-2.5 rounded-inset px-2 py-1.5 text-start outline-none", index === hit && "bg-inlay")}
                >
                  <OrgAvatar id={person.employeeKey} size="sm" ctx={ctx} person={person} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{person.displayName}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[person.jobTitle, person.unit?.name].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
              )) : searching ? (
                <p className="flex items-center gap-2 px-2.5 py-2 text-sm text-muted-foreground"><Spinner className="size-3.5" />{t("search.searching")}</p>
              ) : unitHits.length ? null : <p className="px-2.5 py-2 text-sm text-muted-foreground">{t("search.none")}</p>}
              {unitHits.map((unit) => (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => { setQuery(""); router.push(`/organization?lens=units&unit=${encodeURIComponent(unit.id)}`); }}
                  className="flex w-full items-center gap-2.5 rounded-inset px-2 py-1.5 text-start outline-none hover:bg-inlay focus-visible:bg-inlay"
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-control bg-inlay text-muted-foreground"><Network className="size-3.5" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{unit.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{unit.path}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
  );

  return (
    <Frame>
      {searchTarget ? createPortal(searchField, searchTarget) : null}
      <div
        ref={stageRef}
        className={cn("oc-stage flex-1 bg-section", panning && "oc-panning")}
        onPointerDown={onPointerDown}
        onClickCapture={(event) => {
          if (dragged.current) {
            event.stopPropagation();
            event.preventDefault();
            dragged.current = false;
          }
        }}
        onClick={(event) => {
          const target = event.target as HTMLElement;
          if (!target.closest(".oc-node, [data-oc-overlay]") && selected) {
            setSelected(null);
            setLit(null);
            setAnimate(false);
          }
        }}
      >
        <div ref={worldRef} className={cn("oc-world", !animate && "oc-still")}>
          <svg className={cn("oc-edges", !edgesShown && "oc-hide")} width={Math.max(1, bounds.x1 + 80)} height={Math.max(1, bounds.y1 + 80)} aria-hidden>
            {edgesShown ? <Edges tree={tree} layout={layout} lit={litIds} /> : null}
          </svg>
          {[...layout.nodes].map(([id, node]) => {
            const lens = isPlaceholder(id) ? null : lensOf(id);
            const isChain = node.kind === "chain";
            const label = isMore(id) ? undefined : isRole(id) ? tree.roles.get(id)?.jobTitle : tree.people.get(id)?.displayName;
            const ghost = tree.ghosts.has(id);
            const loadsMore = isMore(id) && tree.loadable.has(parentOf(tree, id)!);
            return (
              <div
                key={id}
                data-oc-id={id}
                data-oc-drag={movable && !isChain && !isPlaceholder(id) && !ghost ? "" : undefined}
                role={isMore(id) && !loadsMore ? undefined : "button"}
                tabIndex={isMore(id) && !loadsMore ? -1 : 0}
                aria-label={label}
                // eslint-disable-next-line no-restricted-syntax -- a chart node toggles its own selection; not a choice among options
                aria-pressed={isMore(id) || isChain ? undefined : selected === id}
                onKeyDown={(event) => onNodeKey(event, id, node.kind)}
                onClick={() => (isChain ? centreOn(id) : loadsMore ? loadBranch(parentOf(tree, id)!) : isMore(id) ? undefined : select(id))}
                className={cn(
                  "oc-node bg-card",
                  node.kind === "lead" ? cn("oc-lead rounded-surface", node.top && "oc-top") : "oc-pc rounded-surface",
                  isChain && "oc-chain",
                  node.kind === "more" && "oc-more",
                  loadsMore && "oc-more-load",
                  node.kind === "role" && "oc-role",
                  roleEdit && id === roleId(roleEdit.editing?.id ?? DRAFT_ROLE) && "oc-draft",
                  id === tree.viewerKey && !isChain && "oc-you",
                  selected === id && "oc-sel",
                  ghost && "oc-ghost",
                  movable && !isChain && !isPlaceholder(id) && !ghost && "oc-movable",
                  drag?.id === id && "oc-lifted",
                  change && draft && change.id === id && "oc-preview",
                  drag && drag.over === id && (drag.target === id ? "oc-drop" : "oc-nodrop"),
                  filter && !isRole(id) && (!lens || lens.key !== filter) && "oc-dim",
                  shownSet && !shownSet.has(id) && "oc-dim",
                )}
                style={{
                  transform: `translate(${node.x}px, ${node.y}px)`,
                  width: node.w,
                  height: node.h,
                  ...(lens?.color ? ({ "--lc": lens.color } as CSSProperties) : {}),
                }}
              >
                {node.kind === "lead" ? <LeadCard id={id} ctx={ctx} />
                  : node.kind === "more" ? <MoreCard id={id} ctx={ctx} />
                  : node.kind === "role" ? <RoleCard id={id} ctx={ctx} />
                  : isChain ? <ChainPill id={id} ctx={ctx} />
                  : <PersonCard id={id} ctx={ctx} />}
              </div>
            );
          })}
        </div>

        <div data-oc-overlay className="absolute top-3.5 start-3.5 z-10 grid max-w-[calc(100%-7rem)] justify-items-start gap-2">
          <div className="flex items-center gap-2">
            {searchTarget ? null : searchField}
            {/* One floating bar on the canvas, the zoom's material: what the chart shows, then what colours it. */}
            <div className="inline-flex items-center gap-1 rounded-control border bg-popover p-1 shadow-overlay">
              <Segmented
                label={t("views.label")}
                value={view}
                onChange={switchView}
                className="border-0 bg-transparent p-0"
                options={[
                  ...(tree.viewerKey || focus ? [{ value: "focus" as const, label: aroundLabel, icon: <Crosshair aria-hidden /> }] : []),
                  { value: "company" as const, label: t("views.company"), icon: <Building2 aria-hidden /> },
                ]}
              />
              <span aria-hidden className="mx-1 h-5 w-px bg-border" />
              <Select value={lensKey} onValueChange={(value) => { setLensKey(value as LensKey); setFilter(null); setAnimate(false); }}>
                <SelectTrigger aria-label={t("lens.label")} className="h-7 w-auto gap-2 border-0 bg-transparent ps-2 shadow-none hover:bg-inlay dark:bg-transparent">
                  <Palette aria-hidden className="size-4 text-muted-foreground" />
                  <span className="text-muted-foreground">{t("lens.label")}</span>
                  <span className="font-medium text-foreground"><SelectValue /></span>
                </SelectTrigger>
              <SelectContent>
                <SelectItem value="division">{t(`lens.${data.unitLevel.toLowerCase() as "division"}`)}</SelectItem>
                <SelectItem value="location">{t("lens.location")}</SelectItem>
                {hr ? HR_LENSES.map((key) => <SelectItem key={key} value={key}>{t(`lens.${key}`)}</SelectItem>) : null}
                {reviewLens ? <SelectItem value="review">{t("lens.review")}</SelectItem> : null}
                <SelectItem value="none">{t("lens.none")}</SelectItem>
              </SelectContent>
              </Select>
            </div>
          </div>
          {legend.length ? (
            <FilterChips
              type="single"
              clearable
              overlay
              label={t("lens.legend")}
              value={filter}
              onChange={(next) => { setFilter(next); setAnimate(false); }}
              options={legend.map((entry) => ({
                value: entry.key,
                label: entry.label,
                count: entry.n,
                hint: t("lens.filter", { label: entry.label }),
                icon: entry.color ? <i className="oc-swatch" style={{ background: entry.color }} /> : undefined,
              }))}
            />
          ) : lensKey === "review" ? (
            <div className="inline-flex h-7 items-center gap-1.5 rounded-full border bg-popover px-2.5 text-xs text-muted-foreground">
              {progress.isLoading ? <><Spinner className="size-3" />{t("lens.reviewLoading")}</>
                : progress.error ? (
                  <>
                    <AlertTriangle className="size-3 text-destructive" />
                    {t("lens.reviewError")}
                    <button type="button" onClick={() => void progress.refetch()} className="font-medium text-foreground underline-offset-2 hover:underline">{t("states.retry")}</button>
                  </>
                ) : t("lens.reviewNone")}
            </div>
          ) : null}
        </div>

        <div data-oc-overlay className="absolute bottom-3.5 start-3.5 z-10 max-w-[calc(100%-30rem)]">
          <FilterChips
            type="single"
            overlay
            label={t("dock.label")}
            value={population}
            onChange={(next) => pickPopulation((next ?? "everyone") as Population)}
            options={populations}
          />
        </div>

        {drag ? (
          <span ref={chipRef} className={cn("oc-dragchip oc-dragcard rounded-surface border bg-popover shadow-overlay", drag.refused && "oc-refused")} style={{ transform: chipAt(drag) }}>
            <OrgAvatar id={drag.id} size="md" ctx={ctx} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{tree.people.get(drag.id)?.displayName}</span>
              <span className={cn("block truncate text-xs", drag.refused ? "text-destructive" : "text-muted-foreground")}>
                {drag.refused ?? (drag.target ? t("dock.dropHere", { name: tree.people.get(drag.target)?.displayName ?? "" }) : tree.people.get(drag.id)?.jobTitle)}
              </span>
            </span>
          </span>
        ) : null}

        <ChartZoomControls placement={searchTarget ? "top" : "bottom"} label={zoomLabel} onZoom={(factor) => zoomBy(factor)} onFit={() => flyTo(fitTo(boundsOf(layout.nodes), viewport()))} />

        {roleEdit ? (
          <aside
            data-oc-overlay
            aria-label={roleEdit.editing?.jobTitle ?? t("role.new")}
            className="absolute inset-y-3 end-3 z-20 flex cursor-default flex-col overflow-hidden rounded-surface border bg-popover shadow-overlay"
            style={{ width: CHANGE_PANEL_WIDTH }}
          >
            <OpenRolePanel
              key={roleEdit.editing?.id ?? `new-${roleEdit.manager.employeeKey}`}
              editing={roleEdit.editing}
              manager={roleEdit.manager}
              unit={roleEdit.unit}
              onDraft={setRoleDraft}
              onClose={closeRole}
            />
          </aside>
        ) : change ? (
          <aside
            data-oc-overlay
            aria-label={tree.people.get(change.id)?.displayName}
            className="absolute inset-y-3 end-3 z-20 flex cursor-default flex-col overflow-hidden rounded-surface border bg-popover shadow-overlay"
            style={{ width: CHANGE_PANEL_WIDTH }}
          >
            <ChangePanel
              key={`${change.id}-${change.managerKey ?? ""}-${change.editing?.id ?? "new"}`}
              employeeKey={change.id}
              kind={change.kind}
              editing={change.editing}
              initialManagerKey={change.managerKey}
              onDraft={setDraft}
              onSaved={() => { if (draft) setHeld({ id: change.id, draft, data }); }}
              onClose={() => { setChange(null); setDraft(null); }}
            />
          </aside>
        ) : selected && tree.roles.has(selected) ? (
          <RolePanel
            role={tree.roles.get(selected)!}
            tree={tree}
            canEdit={managesRoles}
            onEdit={editRole}
            onClose={() => { setSelected(null); setLit(null); setAnimate(false); }}
            onGoTo={goTo}
          />
        ) : selected && tree.people.has(selected) ? (
          <PersonPanel
            person={tree.people.get(selected)!}
            tree={tree}
            ctx={ctx}
            showCentre={view === "company" || focus !== selected}
            profileHref={profileHref(tree.people.get(selected)!)}
            coming={(records.data ?? []).filter((item) => item.person.employeeKey === selected)}
            canChangeLines={movable}
            canChangeAll={rights.people}
            canAddRole={managesRoles && !tree.ghosts.has(selected)}
            canInvite={uninvited.has(selected) && date === today}
            inviting={invitations.send.isLoading}
            onInvite={() => void invite(tree.people.get(selected)!)}
            onAddRole={() => addRoleUnder(tree.people.get(selected)!)}
            onChangeJob={() => setChange({ id: selected, kind: "job", managerKey: null, editing: null })}
            onEdit={(item) => setChange({ id: selected, kind: item.kind === "EndEmployment" ? "end" : item.kind === "Join" ? "start" : item.kind === "Leave" ? "leave" : "job", managerKey: null, editing: item })}
            onClose={() => { setSelected(null); setLit(null); setAnimate(false); }}
            onGoTo={goTo}
            onCentre={centreOn}
          />
        ) : null}
      </div>
    </Frame>
  );
}

function Edges({ tree, layout, lit }: { tree: OrgTree; layout: ReturnType<typeof layoutChart>; lit: Set<string> }) {
  const paths: { key: string; d: string; className?: string }[] = [];
  for (const edge of layout.edges) {
    const to = layout.nodes.get(edge.to);
    if (!to) continue;
    const isLit = lit.has(edge.to) && lit.has(edge.from);
    const dashed = isPlaceholder(edge.to) || tree.ghosts.has(edge.to);
    paths.push({ key: `${edge.from}>${edge.to}`, d: edgePath(edge, to), className: isLit ? "oc-lit" : dashed ? "oc-dash" : undefined });
  }
  for (const [id, person] of tree.people) {
    const from = layout.nodes.get(id);
    if (!from || from.kind === "chain") continue;
    for (const key of person.dottedLineManagerKeys) {
      const to = layout.nodes.get(key);
      if (to) paths.push({ key: `${id}~${key}`, d: dottedPath(from, to), className: "oc-dot" });
    }
  }
  // Lit lines draw last, over the rest.
  paths.sort((a, b) => Number(a.className === "oc-lit") - Number(b.className === "oc-lit"));
  return <>{paths.map((path) => <path key={path.key} d={path.d} className={path.className} />)}</>;
}

function PersonPanel({
  person, tree, ctx, showCentre, profileHref, coming, canChangeLines, canChangeAll, canAddRole, canInvite, inviting, onInvite, onAddRole, onChangeJob, onEdit, onClose, onGoTo, onCentre,
}: {
  person: OrgChartPersonDto;
  tree: OrgTree;
  ctx: CardContext;
  showCentre: boolean;
  profileHref: string | null;
  /** The person's coming change records (HR), with Edit and Cancel. */
  coming: WorkforceChangeDto[];
  canChangeLines: boolean;
  canChangeAll: boolean;
  canAddRole: boolean;
  /** They aren't in Fusion yet and the viewer may invite them. */
  canInvite: boolean;
  inviting: boolean;
  onInvite: () => void;
  onAddRole: () => void;
  onChangeJob: () => void;
  onEdit: (change: WorkforceChangeDto) => void;
  onClose: () => void;
  onGoTo: (id: string) => void;
  onCentre: (id: string) => void;
}) {
  const t = useTranslations("orgChart.panel");
  const tc = useTranslations("changes");
  const format = useFormat();
  const manager = person.managerKey ? tree.people.get(person.managerKey) : undefined;
  const flag = tree.flags.get(person.employeeKey);
  const flagManager = flag?.managerKey ? tree.people.get(flag.managerKey)?.displayName ?? "" : "";
  const dotted = person.dottedLineManagerKeys.map((key) => tree.people.get(key)).filter((p): p is OrgChartPersonDto => Boolean(p));
  const personLink = (target: OrgChartPersonDto) => (
    <button type="button" className="text-start font-semibold hover:underline" onClick={() => onGoTo(target.employeeKey)}>{target.displayName}</button>
  );
  // The entity panel (D-122): the change panel's frame, floating over the stage at its width.
  return (
    <RecordPanel data-oc-overlay aria-label={person.displayName} className={recordPanelFloating} style={{ width: CHANGE_PANEL_WIDTH }}>
      <RecordPanelHeader
        mark={<OrgAvatar id={person.employeeKey} size="md" ctx={ctx} />}
        eyebrow={person.unit?.name}
        title={person.displayName}
        meta={person.jobTitle}
        onClose={onClose}
        closeLabel={t("close")}
      />
      <RecordPanelBody>
        {canInvite ? <span className="w-fit rounded-full bg-inlay px-2.5 py-0.5 type-meta font-medium">{t("notInFusion")}</span> : null}
        {flag ? (
          <span className="inline-flex items-center gap-1.5 text-xs">
            <i className="oc-swatch" style={{ background: flag.kind === "leave" ? "var(--destructive)" : "var(--info)" }} />
            {t(`upcoming.${flag.kind}`, { date: format.date(flag.date, { year: "always" }), manager: flagManager })}
          </span>
        ) : person.isNew && person.startYear ? (
          <span className="inline-flex items-center gap-1.5 text-xs">
            <i className="oc-swatch" style={{ background: "var(--primary)" }} />
            {t("joined", { year: String(person.startYear) })}
          </span>
        ) : null}
        {coming.length ? (
          <RecordPanelGroup title={tc("coming.title")}>
            {coming.map((item) => (
              <ComingUpCard key={item.id} compact change={item} canChange={item.details.isReportingOnly ? canChangeLines : canChangeAll} onEdit={onEdit} />
            ))}
          </RecordPanelGroup>
        ) : null}
        <RecordPanelFacts>
          {person.unit ? (
            <RecordPanelFact label={t("unit")}>
              {person.unit.name}
              {person.unit.divisionName && person.unit.divisionName !== person.unit.name ? (
                <span className="block text-muted-foreground">{person.unit.divisionName}</span>
              ) : null}
            </RecordPanelFact>
          ) : null}
          <RecordPanelFact label={t("manager")}>{manager ? personLink(manager) : <span className="text-muted-foreground">{t("top")}</span>}</RecordPanelFact>
          {dotted.length ? <RecordPanelFact label={t("dotted")}><span className="grid">{dotted.map((m) => <span key={m.employeeKey}>{personLink(m)}</span>)}</span></RecordPanelFact> : null}
          <RecordPanelFact label={t("team")}>
            {person.directCount
              ? person.totalCount > person.directCount
                ? t("teamCountAll", { direct: person.directCount, total: person.totalCount })
                : t("teamCount", { direct: person.directCount })
              : <span className="text-muted-foreground">{t("noReports")}</span>}
          </RecordPanelFact>
          {person.workLocation ? <RecordPanelFact label={t("location")}>{person.workLocation}</RecordPanelFact> : null}
          {person.startYear ? <RecordPanelFact label={t("since")}>{String(person.startYear)}</RecordPanelFact> : null}
          {person.workEmail ? <RecordPanelFact label={t("email")}>{person.workEmail}</RecordPanelFact> : null}
        </RecordPanelFacts>
      </RecordPanelBody>
      {showCentre || profileHref || canChangeLines || canAddRole || canInvite ? (
        <RecordPanelFooter>
          {canInvite ? (
            <Button writes size="sm" disabled={inviting} onClick={onInvite}>
              {inviting ? <Spinner className="size-3.5" /> : <UserRoundPlus className="size-3.5" />}
              {t("invite", { name: person.displayName.split(" ")[0] ?? person.displayName })}
            </Button>
          ) : null}
          {profileHref ? <Button asChild size="sm" variant={canInvite ? "outline" : "default"}><Link href={profileHref}>{t("openProfile")}</Link></Button> : null}
          {canChangeLines ? (
            <Button variant="outline" size="sm" onClick={onChangeJob}>
              <ArrowLeftRight className="size-3.5" /> {canChangeAll ? tc("menu.changeJob") : tc("menu.changeManager")}
            </Button>
          ) : null}
          {canAddRole ? (
            <Button writes variant="outline" size="sm" onClick={onAddRole}>
              <Briefcase className="size-3.5" /> {t("addRole")}
            </Button>
          ) : null}
          {showCentre ? (
            // An icon, so the footer's actions keep to one row (B-492).
            <Button variant="ghost" size="icon-sm" className="ms-auto" aria-label={t("centre")} title={t("centre")} onClick={() => onCentre(person.employeeKey)}>
              <Crosshair className="size-4" />
            </Button>
          ) : null}
        </RecordPanelFooter>
      ) : null}
    </RecordPanel>
  );
}

/** An open role: what it is, whose team, where, and when; people admins edit it. */
function RolePanel({
  role, tree, canEdit, onEdit, onClose, onGoTo,
}: {
  role: OrgChartOpenRoleDto;
  tree: OrgTree;
  canEdit: boolean;
  onEdit: (role: OrgChartOpenRoleDto) => void;
  onClose: () => void;
  onGoTo: (id: string) => void;
}) {
  const t = useTranslations("orgChart");
  const format = useFormat();
  const manager = tree.people.get(role.managerKey);
  return (
    <RecordPanel data-oc-overlay aria-label={role.jobTitle} className={recordPanelFloating} style={{ width: CHANGE_PANEL_WIDTH }}>
      <RecordPanelHeader
        mark={<RecordPanelMark><Briefcase /></RecordPanelMark>}
        eyebrow={role.status === "OnHold" ? t("role.onHold") : t("role.kind")}
        title={role.jobTitle}
        meta={role.unit?.name}
        onClose={onClose}
        closeLabel={t("panel.close")}
      />
      <RecordPanelBody>
        <RecordPanelFacts>
          <RecordPanelFact label={t("role.team")}>
            {manager ? (
              <button type="button" className="text-start font-semibold hover:underline" onClick={() => onGoTo(manager.employeeKey)}>{manager.displayName}</button>
            ) : null}
          </RecordPanelFact>
          {role.unit ? <RecordPanelFact label={t("panel.unit")}>{role.unit.name}</RecordPanelFact> : null}
          <RecordPanelFact label={t("role.targetStart")}>
            {role.targetStartDate
              ? format.date(role.targetStartDate, { year: "always" })
              : <span className="text-muted-foreground">{t("role.noStart")}</span>}
          </RecordPanelFact>
        </RecordPanelFacts>
      </RecordPanelBody>
      {canEdit ? (
        <RecordPanelFooter>
          <Button size="sm" onClick={() => onEdit(role)}>{t("role.edit")}</Button>
        </RecordPanelFooter>
      ) : null}
    </RecordPanel>
  );
}
