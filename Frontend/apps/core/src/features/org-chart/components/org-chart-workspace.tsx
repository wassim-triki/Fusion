"use client";

import { ChartZoomControls, useChartCamera, centerOn, chartBar, chartBarButton, fitTo, fitTop } from "@repo/ds/chart";
import { PeopleChartSkeleton } from "@/features/organization/components/organization-skeletons";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import { AlertTriangle, Briefcase, Check, ChevronDown, Joins, Network, Palette, TreePalm, UserRoundPlus, Users } from "@repo/ds/icons";
import { usePhoto } from "@repo/api/query";
import type { ChangePersonRef, OrgChartDto, OrgChartHistoryDto, OrgChartOpenRoleDto, OrgChartPersonDto, WorkforceChangeDto } from "@repo/api";
import { canAccessCorePeople, canEnterPerformance, canAccessCoreTeam, canManageCoreEmployees, canManageCoreReporting, canViewCoreOrganization, canViewWorkforceAccess, useAuth, PageRefusal } from "@repo/auth";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Input,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  SearchMark,
  Spinner,
  cn,
} from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { PagePermissionNotice, recordPanelFloating } from "@repo/ds/shell";
import { canAccessEmployeeRoster } from "@/lib/employee-roster-access";
import { useOrgChart, useOrgChartBranches, useOrgChartChanges, useOrgChartSearch, useReviewProgress, type ChartHistoryWindow } from "../api/use-org-chart";
import { changesBetween, coversDay } from "../model/org-chart-history";
import { useOrgChartAccess } from "@repo/auth";
import {
  HR_LENSES,
  addDays,
  boundsOf,
  buildTree,
  createLens,
  dottedPath,
  isInBranchOf,
  isMore,
  isOrderedLens,
  isPlaceholder,
  isRole,
  isoDay,
  layoutChart,
  arriveOn,
  litLine,
  mergeWindows,
  parentOf,
  placeOf,
  roleId,
  searchPeople,
  stepFrom,
  teamOf,
  timeWindow,
  type LensKey,
  type LensWords,
  type WaitingMove,
} from "../model/org-chart-model";
import { CardBody, FaceDot, OrgAvatar, Trays, cardClass, placed, type CardContext } from "./org-chart-cards";
import { PANEL_ROOM, PersonPanel, RolePanel } from "./org-chart-panels";
import { OpenRolePanel, type OpenRoleDraft } from "./open-role-panel";
import { ChangePanel, type ChangeDraft, type ChangeKind } from "@/features/people/changes/change-panel";
import { useApprovalSettings, useChangeRequests, useChangeRights, useUpcomingChanges } from "@/features/people/changes/use-changes";
import { useNotInvited } from "@/features/people/api/use-people";
import { useOrganizationSearch } from "@/features/organization/api/use-organization";
import { useInvitationMutations } from "@/features/people/api/use-people-directory";

const CHANGE_PANEL_WIDTH = 452;
/** Its foot keeps its button clear of the round Ask Fusion button in the corner (B-847); on a phone the form takes the whole stage, above that button. */
const CHANGE_PANEL = cn(recordPanelFloating, "max-sm:h-[calc(100%-1rem)] sm:[&_footer]:pe-[4.75rem]");

/** A change open in the panel slot: who, which kind, and (from a drop) the new manager, or the change being edited. */
type OpenChange = { id: string; kind: ChangeKind; managerKey: string | null; editing: WorkforceChangeDto | null };
/** An open role in the panel slot: a new one under a manager, or one being edited. */
type OpenRoleEdit = { editing: OrgChartOpenRoleDto | null; manager: ChangePersonRef; unit: { id: string; name: string } | null };
/** The dashed card a new role previews as, until it is saved. */
const DRAFT_ROLE = "draft";
const SETTLE_MS = 470;
/** Show the whole company this long before flying to someone. */
const WHOLE_MS = 350;
const ARRIVE_MS = 900;
/** A windowed chart asks Core HR once typing pauses. */
const SEARCH_PAUSE_MS = 200;
const NO_ROOTS: string[] = [];

type FitRequest = { mode: "fit" | "top" } | { mode: "whole"; id: string; viewer?: boolean }
  | { mode: "arrive"; id: string } | { mode: "center"; id: string; preferAround?: boolean }
  | { mode: "ids"; ids: string[] } | null;
type WorkspaceView = "company" | "focus";
/** What a phone frames around you: your card and your manager's. */
const nearby = (tree: Parameters<typeof parentOf>[0], id: string) => [id, parentOf(tree, id)].filter((key): key is string => Boolean(key));

/** The dock's populations (D-130): picking one dims the rest and frames its people. */
type Population = "everyone" | "joining" | "leave" | "roles" | "uninvited";
const populationIcons = { everyone: Users, joining: Joins, leave: TreePalm, roles: Briefcase, uninvited: UserRoundPlus };
/** How long a saved move keeps its preview while the chart reads it back. */
const HOLD_MS = 3000;

/**
 * Organization's People view: the people org chart on the Organization's date (null is today; another date is for
 * HR). The previous chart stays on screen while the next date loads; during Replay the camera fits each step.
 */
export default function OrgChartWorkspace({ asOf, replaying, reach = null, still = false, searchTarget = null, onDate, onPanel }: {
  asOf: string | null;
  replaying: boolean;
  /** The page header's search slot: the chart's search sits there, beside the views. */
  searchTarget?: HTMLElement | null;
  onDate?: (day: string) => void;
  onPanel?: (width: number) => void;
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
  return <OrgChart data={chart.data} history={chart.history} historyWaiting={chart.historyWaiting} asOf={asOf} replaying={replaying} still={still} searchTarget={searchTarget} onDate={onDate} onPanel={onPanel} />;
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full flex-col overflow-hidden">{children}</div>;
}

function StageSkeleton() {
  // The chart's own shape: its controls float over the stage, there is no toolbar row (D-121).
  return <PeopleChartSkeleton />;
}

function OrgChart({ data, history, historyWaiting, asOf, replaying, still, searchTarget, onDate, onPanel }: {
  data: OrgChartDto;
  searchTarget: HTMLElement | null;
  onDate?: (day: string) => void;
  onPanel?: (width: number) => void;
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
  const showsWaiting = (rights.propose || rights.people) && !replaying;
  const pendingRequests = useChangeRequests("pending", undefined, showsWaiting);
  const approvals = useApprovalSettings();
  const waiting = useMemo<WaitingMove[]>(() => {
    if (!showsWaiting) return [];
    return (pendingRequests.data ?? []).flatMap((request) => {
      const move = request.change?.managerChanged && request.change.managerTo;
      if (!move) return [];
      const approvers = approvals.data?.approvers.filter((person) => person.employeeId !== request.requestedBy.employeeId);
      return [{
        employeeKey: request.person.employeeKey,
        date: request.effectiveDate,
        managerKey: move.employeeKey,
        by: approvers?.length === 1 ? approvers[0]!.displayName : null,
      }];
    });
  }, [showsWaiting, pendingRequests.data, approvals.data]);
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
  const tree = useMemo(() => buildTree(previewed, upcoming ?? [], waiting), [previewed, upcoming, waiting]);

  const requested = params.get("focus");
  const linked = requested && tree.people.has(requested) ? requested : null;
  const viewerKey = tree.viewerKey && tree.people.has(tree.viewerKey) ? tree.viewerKey : null;
  const viewer = requested === null ? viewerKey : null;
  // A phone is too small for the whole company at once: it opens on the people around you, their panel closed.
  const [phone] = useState(() => typeof window !== "undefined" && window.innerWidth < 640);
  const [chosenView, setView] = useState<WorkspaceView>(phone && viewer ? "focus" : "company");
  const view = viewerKey ? chosenView : "company";
  const [folded, setFolded] = useState<Set<string>>(() => new Set());
  const [unfolded, setUnfolded] = useState<Set<string>>(() => new Set());
  const [chosenLens, setLensKey] = useState<LensKey>("none");
  const lensKey: LensKey = chosenLens === "review" && !reviewLens ? "none" : chosenLens;
  const progress = useReviewProgress(lensKey === "review");
  const [chosenFilter, setFilter] = useState<string | null>(null);
  // A legend filter belongs to the lens it was picked in.
  const filter = lensKey === chosenLens ? chosenFilter : null;
  const reviewByKey = useMemo(() => new Map(progress.data?.people.map((p) => [p.employeeKey, p]) ?? []), [progress.data]);
  const [selected, setSelected] = useState<string | null>(phone ? null : viewer);
  // Someone a link opened on: outlined among their own people until their card is clicked.
  const [spot, setSpot] = useState<string | null>(null);
  // Whole company keeps a link or a person hidden behind "+N" among the visible faces.
  const [first, setFirst] = useState<string | null>(linked);
  const [lit, setLit] = useState<string | null>(viewer);
  const [animate, setAnimate] = useState(!linked && !viewer);
  const [fitRequest, setFitRequest] = useState<FitRequest>(() => {
    if (linked) return { mode: "whole", id: linked };
    if (viewer && !phone) return { mode: "whole", id: viewer, viewer: true };
    if (viewer) return { mode: "ids", ids: nearby(tree, viewer) };
    return { mode: "fit" };
  });

  const lensWords = useMemo<LensWords>(() => ({
    leadership: t("lens.leadership"),
    tenure: [t("lens.tenure0"), t("lens.tenure1"), t("lens.tenure2"), t("lens.tenure3")],
    span: [t("lens.span0"), t("lens.span1"), t("lens.span2")],
    review: [t("lens.review0"), t("lens.review1"), t("lens.review2"), t("lens.review3"), t("lens.review4"), t("lens.review5")],
  }), [t]);
  const lensOf = useMemo(() => createLens(tree, lensKey, lensWords, data.asOf, reviewByKey),
    [tree, lensKey, lensWords, data.asOf, reviewByKey]);
  const legend = useMemo(() => {
    if (lensKey === "none") return [];
    const counts = new Map<string, { key: string; label: string; color: string | null; n: number }>();
    for (const id of tree.people.keys()) {
      if (tree.ghosts.has(id)) continue;
      const lens = lensOf(id);
      if (!lens) continue;
      const entry = counts.get(lens.key) ?? { ...lens, n: 0 };
      entry.n += 1;
      counts.set(lens.key, entry);
    }
    return [...counts.values()].sort((a, b) => isOrderedLens(lensKey) ? a.key.localeCompare(b.key)
      : a.key === "lead" ? -1 : b.key === "lead" ? 1 : a.label.localeCompare(b.label));
  }, [tree, lensOf, lensKey]);
  const legendShown = legend.length > 0 || lensKey === "review";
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
  const draftRoleId = roleEdit ? roleId(roleEdit.editing?.id ?? DRAFT_ROLE) : null;
  const movingId = change?.id;
  const raised = useMemo(() => {
    const ids = new Set(members[population]);
    if (viewer) ids.add(viewer);
    if (movingId) ids.add(movingId);
    if (draftRoleId) ids.add(draftRoleId);
    return ids;
  }, [members, population, viewer, movingId, draftRoleId]);
  const layout = useMemo(
    () => layoutChart(tree, { view, focus: viewerKey, folded, unfolded, first: view === "company" ? first : null, raised }),
    [tree, view, viewerKey, folded, unfolded, first, raised],
  );
  const litIds = useMemo(() => litLine(tree, lit), [tree, lit]);

  // ── Camera: the Organization's shared chart canvas ──
  const panelWidth = change || roleEdit ? CHANGE_PANEL_WIDTH : selected ? PANEL_ROOM : 0;
  const { stageRef, worldRef, cam, zoomLabel, dragged, flyTo, jumpTo, zoomBy, viewport, startPan, startDrag } =
    useChartCamera(panelWidth);
  useEffect(() => { onPanel?.(panelWidth); }, [onPanel, panelWidth]);
  useEffect(() => () => { onPanel?.(0); }, [onPanel]);
  const searchBelowBar = !searchTarget && panelWidth > 0;
  const under = searchBelowBar ? (legendShown ? 150 : 108) : searchTarget ? (legendShown ? 108 : 72) : 22;
  const foot = searchTarget ? 90 : 20;
  const fitRoom = useCallback(() => {
    const room = viewport();
    return { ...room, height: Math.max(1, room.height - under - foot) };
  }, [viewport, under, foot]);
  const panelId = change?.id ?? (roleEdit ? (roleEdit.editing ? roleId(roleEdit.editing.id) : roleEdit.manager.employeeKey) : selected);
  const panelKind = change ? "change" : roleEdit ? "role" : selected ? "record" : null;
  const lastPanel = useRef<{ kind: typeof panelKind; id: string } | null>(null);

  // The flight an arrival still owes, while the whole company shows; touching the chart first keeps it where it is.
  const pending = useRef<{ link: string | null; timer: number } | null>(null);
  const holdStill = () => {
    if (!pending.current) return;
    window.clearTimeout(pending.current.timer);
    if (pending.current.link) {
      setSpot(pending.current.link);
      setLit(pending.current.link);
    }
    pending.current = null;
  };
  useEffect(() => () => {
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = null;
  }, []);

  useLayoutEffect(() => {
    if (!fitRequest) return;
    const room = fitRoom();
    if (fitRequest.mode === "whole") {
      const { id, viewer } = fitRequest;
      if (pending.current) window.clearTimeout(pending.current.timer);
      const whole = fitTo(boundsOf(layout), room);
      jumpTo({ ...whole, y: whole.y + under });
      pending.current = { link: viewer ? null : id, timer: window.setTimeout(() => {
        pending.current = null;
        if (viewer) setFitRequest({ mode: "center", id });
        else setFitRequest({ mode: "arrive", id });
      }, WHOLE_MS) };
    } else if (fitRequest.mode === "arrive" || fitRequest.mode === "center") {
      const { id } = fitRequest;
      const arrivingByLink = fitRequest.mode === "arrive";
      if (arrivingByLink || id === selected) {
        const node = placeOf(layout, id);
        // Check placement after the change panel closes, when an approval no longer previews the move.
        // A link stays on the whole company and flies to the person there; Around you is the viewer's own next click.
        const preferAround = fitRequest.mode === "center" && fitRequest.preferAround;
        if (!node || preferAround) {
          const around = viewerKey && (view === "focus" ? layout
            : layoutChart(tree, { view: "focus", focus: viewerKey, folded, unfolded }));
          const destination = around && placeOf(around, id) ? "focus" : "company";
          if (destination !== view) {
            setView(destination);
            return;
          }
          if (!node && view === "company" && first !== id) {
            // Put a person hidden behind their manager's "+N" among the visible faces.
            setFirst(id);
            return;
          }
        }
        if (arrivingByLink) {
          setSpot(id);
          setLit(id);
        }
        const camera = arrivingByLink ? arriveOn(tree, layout, id, room)
          : node && centerOn(node, room, Math.max(0.8, cam.current.s));
        if (camera) flyTo({ ...camera, y: camera.y + under }, ARRIVE_MS, "inOut");
      }
    } else if (fitRequest.mode === "ids") {
      const ids = fitRequest.ids.filter((id) => placeOf(layout, id));
      if (ids.length) {
        const camera = fitTo(boundsOf(layout, ids), room);
        flyTo({ ...camera, y: camera.y + under }, 700);
      }
    } else {
      const bounds = boundsOf(layout);
      const camera = fitRequest.mode === "top" ? fitTop(bounds, room) : fitTo(bounds, room);
      flyTo({ ...camera, y: camera.y + under });
    }
    setFitRequest(null);
  }, [fitRequest, selected, view, viewerKey, first, folded, unfolded, tree, layout, cam, flyTo, jumpTo, fitRoom, under]);

  useLayoutEffect(() => {
    if (!panelId) {
      lastPanel.current = null;
      return;
    }
    if (lastPanel.current?.kind === panelKind && lastPanel.current.id === panelId && fitRequest?.mode !== "top") return;
    const node = placeOf(layout, panelId);
    if (!node) return;
    lastPanel.current = { kind: panelKind, id: panelId };
    if (fitRequest?.mode === "whole" || (fitRequest?.mode === "center" && fitRequest.id === panelId)) return;
    const room = fitRoom();
    const camera = centerOn(node, room, Math.max(0.8, cam.current.s));
    flyTo({ ...camera, y: camera.y + under }, 360);
  }, [panelKind, panelId, layout, cam, fitRequest, fitRoom, flyTo, under]);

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

  // ── Drag to change manager: HR who manage people move anyone, a manager his direct reports (the change then waits
  // when the company asks for approval), today or later ──
  const movesAll = canManageCoreEmployees(user) || canManageCoreReporting(user);
  const movable = (key: string) =>
    tree.people.has(key) && !tree.ghosts.has(key) && date >= today && !replaying && (movesAll || (rights.propose && Boolean(tree.viewerKey) && tree.people.get(key)?.managerKey === tree.viewerKey));
  type CardDrag = { id: string; x: number; y: number; over: string | null; target: string | null; refused: string | null };
  const cardDrag = useRef<CardDrag | null>(null);
  const [drag, setDrag] = useState<CardDrag | null>(null);
  // The hand follows the pointer without rendering the chart again (B-419).
  const handRef = useRef<HTMLDivElement | null>(null);
  const handAt = (at: { x: number; y: number }) => `translate(${at.x + 14}px, ${at.y + 14}px)`;
  /** A new manager must be on the chart today, outside the person's own branch, and not their manager already. */
  const canReportTo = (id: string, manager: string) =>
    manager !== id && tree.people.has(manager) && !tree.ghosts.has(manager)
    && !isInBranchOf(tree, manager, id) && tree.people.get(id)?.managerKey !== manager;
  const givenName = (key: string) => tree.people.get(key)?.displayName.split(" ")[0] ?? "";
  /** Why the team under the pointer cannot take the person being moved. */
  const refusedBecause = (id: string, manager: string) => {
    if (manager === id || !tree.people.has(manager)) return null;
    if (tree.people.get(id)?.managerKey === manager) return tc("refused.already", { name: tree.people.get(manager)?.displayName ?? "" });
    if (isInBranchOf(tree, manager, id)) return tc("refused.inBranch", { target: givenName(manager), name: givenName(id) });
    return null;
  };

  function startCardDrag(event: React.PointerEvent, id: string) {
    const stage = stageRef.current!;
    const rect = stage.getBoundingClientRect();
    const move = (e: PointerEvent) => {
      stage.dataset.carrying = "";
      hideTip();
      const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-oc-id], [data-oc-tray]");
      const over = cell?.dataset.ocId ?? cell?.dataset.ocTray ?? null;
      const team = cell?.dataset.ocId ? teamOf(tree, cell.dataset.ocId) : cell?.dataset.ocTray;
      const target = team && canReportTo(id, team) ? team : null;
      const next = { id, x: e.clientX - rect.left, y: e.clientY - rect.top, over, target, refused: team && !target ? refusedBecause(id, team) : null };
      const previous = cardDrag.current;
      cardDrag.current = next;
      if (handRef.current) handRef.current.style.transform = handAt(next);
      if (!previous || previous.over !== next.over || previous.target !== next.target || previous.refused !== next.refused) setDrag(next);
    };
    const end = (released: boolean) => {
      delete stage.dataset.carrying;
      const dropped = cardDrag.current;
      cardDrag.current = null;
      if (!dropped) return;
      setDrag(null);
      if (released && dropped.target) {
        setSelected(null);
        setSpot(null);
        setChange({ id: dropped.id, kind: "job", managerKey: dropped.target, editing: null });
      }
    };
    startDrag(event, { move, end });
  }

  function onPointerDown(event: React.PointerEvent) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("[data-oc-overlay]")) return;
    const card = (event.target as HTMLElement).closest<HTMLElement>("[data-oc-drag]");
    if (card && movable(card.dataset.ocId!) && !(event.target as HTMLElement).closest("button")) {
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
  const select = (id: string) => {
    setSelected(id);
    setSpot(null);
    setLit(view === "company" ? (isRole(id) ? parentOf(tree, id) : id) : null);
    setAnimate(false);
  };
  const [arriving, setArriving] = useState<{ id: string; fromLink: boolean } | null>(null);
  const goTo = (id: string, fromLink = false) => {
    holdStill();
    setQuery("");
    if (!tree.people.has(id)) {
      loadBranch(id);
      setArriving({ id, fromLink });
      return;
    }
    setArriving(null);
    setSpot(null);
    setAnimate(false);
    if (fromLink) {
      setSelected(null);
      setLit(null);
      setView("company");
      setFirst(id);
      setFitRequest({ mode: "whole", id });
      return;
    }
    setSelected(id);
    setLit(id);
    setFitRequest({ mode: "center", id });
  };
  const centreOn = (id: string) => goTo(isRole(id) ? parentOf(tree, id) ?? id : id);
  // The latest goTo, for when the branch arrives (Next's bundled React has no useEffectEvent yet).
  const goToLatest = useRef(goTo);
  useEffect(() => { goToLatest.current = goTo; });
  useEffect(() => {
    if (!arriving || !tree.people.has(arriving.id)) return;
    goToLatest.current(arriving.id, arriving.fromLink);
  }, [arriving, tree]);
  // A link to someone outside the first window loads them.
  const missing = requested && windowed && !tree.people.has(requested) ? requested : null;
  useEffect(() => {
    if (!missing) return;
    loadBranch(missing);
    setArriving({ id: missing, fromLink: true });
  }, [missing, loadBranch]);
  // Around you shows the viewer's team.
  const aroundRoot = view === "focus" ? layout.root : null;
  useEffect(() => {
    if (aroundRoot && tree.loadable.has(aroundRoot)) loadBranch(aroundRoot);
  }, [aroundRoot, tree, loadBranch]);

  const toggleFold = (id: string) => {
    if (tree.unopened.has(id)) {
      loadBranch(id);
      if (view === "focus" && id !== layout.root) setUnfolded((current) => new Set(current).add(id));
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
    if (view === "focus" && id !== layout.root) setUnfolded(flip);
    else setFolded(flip);
    relayout(null);
  };
  const switchView = (next: WorkspaceView) => {
    holdStill();
    setView(next);
    // Someone just found stays marked in Around you when they are part of it.
    const kept = next === "focus" && spot && viewerKey
      && placeOf(layoutChart(tree, { view: "focus", focus: viewerKey, folded, unfolded }), spot) ? spot : null;
    setSpot(kept);
    setLit(kept);
    relayout(phone && viewerKey && next === "focus" ? { mode: "ids", ids: nearby(tree, viewerKey) } : { mode: next === "focus" ? "top" : "fit" });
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
    tree, lensOf, folded: layout.folded, loading, landing: drag?.target,
    movable, onToggleFold: toggleFold,
  };

  const activate = (id: string, kind?: string) => {
    holdStill();
    if (kind === "chain") centreOn(id);
    else if (isMore(id)) {
      const manager = parentOf(tree, id);
      if (!manager) return;
      if (tree.loadable.has(manager)) loadBranch(manager);
      else centreOn(manager);
    } else select(id);
  };

  // ── Keyboard: Enter selects; arrows move to the manager, reports and peers ──
  function onNodeKey(event: KeyboardEvent<HTMLDivElement>, id: string, kind?: string) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate(id, kind);
      return;
    }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = isMore(id) ? null : stepFrom(tree, id, event.key);
    if (!next) return;
    holdStill();
    if (!placeOf(layout, next)) centreOn(next);
    else select(next);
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
  const bounds = boundsOf(layout);
  const spotted = spot && !selected && !change && !roleEdit && !replaying && tree.people.has(spot) ? spot : null;
  /** Who stays at full strength around someone found: their managers, their teammates and their own team. */
  const around = useMemo(() => {
    if (!spotted) return null;
    const manager = parentOf(tree, spotted);
    return new Set([...litLine(tree, spotted), ...(manager ? tree.kids.get(manager) ?? [] : []), ...(tree.kids.get(spotted) ?? [])]);
  }, [tree, spotted]);

  const tipRef = useRef<HTMLDivElement>(null);
  function onFaceOver(event: ReactPointerEvent<HTMLDivElement>) {
    const stage = stageRef.current;
    const tip = tipRef.current;
    const face = (event.target as Element).closest<HTMLElement>(".oc-face");
    const name = face?.getAttribute("aria-label");
    if (!tip || !stage || !face || !name || stage.hasAttribute("data-panning")) return;
    const box = face.getBoundingClientRect();
    const rect = stage.getBoundingClientRect();
    tip.textContent = name;
    tip.style.transform = `translate(${box.left + box.width / 2 - rect.left}px, ${box.top - rect.top}px)`;
    tip.hidden = false;
  }

  function hideTip() {
    if (tipRef.current) tipRef.current.hidden = true;
  }

  function onFaceOut(event: ReactPointerEvent<HTMLDivElement>) {
    const face = (event.target as Element).closest(".oc-face");
    if (face && (!(event.relatedTarget instanceof Node) || !face.contains(event.relatedTarget))) hideTip();
  }

  const paths = useMemo(() => {
    const edges = layout.edges.map((edge) => {
      const lit = litIds.has(edge.from) && edge.to.some((id) => litIds.has(id));
      const dashed = edge.to.every((id) => isPlaceholder(id) || tree.ghosts.has(id));
      return { key: edge.key, d: edge.d, lit, className: cn(lit && "oc-lit", dashed && "oc-dash") };
    });
    for (const [id, person] of tree.people) {
      const from = placeOf(layout, id);
      if (!from || ("kind" in from && from.kind === "chain")) continue;
      for (const key of person.dottedLineManagerKeys) {
        const to = placeOf(layout, key);
        if (to && !("kind" in to && to.kind === "chain")) {
          edges.push({ key: `${id}~${key}`, d: dottedPath(from, to), lit: false, className: "oc-dot" });
        }
      }
    }
    return edges.sort((a, b) => Number(a.lit) - Number(b.lit));
  }, [layout, tree, litIds]);

  const shownSet = useMemo(() => (population === "everyone" ? null : new Set(members[population])), [population, members]);
  const headcount = data.window?.headcount ?? data.people.length;
  const populations = (["everyone", "joining", "leave", "roles", "uninvited"] as const)
    .filter((key) => key === "everyone" || members[key].length > 0 || key === population)
    .map((key) => ({ value: key, label: t(`dock.${key}`), count: key === "everyone" ? headcount : members[key].length }));
  const activePopulation = populations.find(({ value }) => value === population)!;
  const PopulationIcon = populationIcons[population];
  const lenses = [
    { key: "none", label: t("lens.none") },
    { key: "division", label: t(`lens.${data.unitLevel.toLowerCase() as "division" | "department" | "unit"}`) },
    { key: "location", label: t("lens.location") },
    ...(hr ? HR_LENSES.map((key) => ({ key, label: t(`lens.${key}`) })) : []),
    ...(reviewLens ? [{ key: "review" as const, label: t("lens.review") }] : []),
  ] satisfies { key: LensKey; label: string }[];

  function pickPopulation(next: Population) {
    setPopulation(next);
    setSpot(null);
    setAnimate(false);
    if (next === "everyone") {
      relayout({ mode: "fit" }, true);
      return;
    }
    const ids = members[next];
    setView("company");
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
        <div className="relative w-[320px] max-w-full max-sm:w-full">
          <SearchMark busy={searching || units.isFetching} className="pointer-events-none absolute inset-s-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label={t("search.label")}
            placeholder={t("search.label")}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setHit(0); }}
            onKeyDown={onSearchKey}
            className="border-border bg-card ps-9"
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
                  <OrgAvatar id={person.employeeKey} size={32} ctx={ctx} person={person} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{person.displayName}</span>
                    {person.jobTitle ? <span className="block truncate text-xs">{person.jobTitle}</span> : null}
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

  const labelOf = (id: string) => isRole(id) ? tree.roles.get(id)?.jobTitle : tree.people.get(id)?.displayName;
  const dimmed = (id: string) => (
    (filter !== null && !isRole(id) && lensOf(id)?.key !== filter)
    || (shownSet !== null && !shownSet.has(id))
    || (around !== null && !around.has(id))
  );
  const nodeState = (id: string, canDrag: boolean) => cn(
    id === draftRoleId && "oc-draft",
    (selected === id || spotted === id) && "oc-sel",
    spotted === id && "oc-found",
    canDrag && "oc-movable",
    drag?.id === id && "oc-lifted",
    change && draft && change.id === id && "oc-preview",
    drag?.target === id && "oc-drop",
    drag?.over === id && !drag.target && "oc-nodrop",
    dimmed(id) && "oc-dim",
  );

  return (
    <Frame>
      {searchTarget ? createPortal(searchField, searchTarget) : null}
      <div
        ref={stageRef}
        className="oc-stage chart-dots flex-1 bg-section"
        onPointerDownCapture={() => { holdStill(); hideTip(); }}
        onWheelCapture={() => { holdStill(); hideTip(); }}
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
          if (!target.closest(".oc-node, [data-oc-overlay]") && (selected || spot)) {
            setSelected(null);
            setSpot(null);
            setLit(null);
            setAnimate(false);
          }
        }}
      >
        <div ref={worldRef} className={cn("oc-world", !animate && "oc-still")} onPointerOver={onFaceOver} onPointerOut={onFaceOut}>
          {first ? <PhotoFirst photoUrl={tree.people.get(first)?.photoUrl} /> : null}
          <svg className={cn("oc-edges", !edgesShown && "oc-hide")} width={Math.max(1, bounds.x1 + 80)} height={Math.max(1, bounds.y1 + 80)} aria-hidden>
            {paths.map((path) => <path key={path.key} d={path.d} className={path.className} />)}
          </svg>
          <Trays layout={layout} dimmed={(ids) => ids.every(dimmed)} />
          {[...layout.nodes].map(([id, node]) => {
            const isChain = node.kind === "chain";
            const more = isMore(id);
            const canDrag = !isChain && movable(id);
            const manager = more ? parentOf(tree, id) : null;
            return (
              <div
                key={id}
                data-oc-id={id}
                data-oc-drag={canDrag ? "" : undefined}
                role="button"
                tabIndex={0}
                aria-label={manager ? t("card.restOf", { count: tree.folds.get(manager) ?? 0 }) : labelOf(id)}
                // eslint-disable-next-line no-restricted-syntax -- a chart node toggles its own selection; not a choice among options
                aria-pressed={more || isChain ? undefined : selected === id}
                onKeyDown={(event) => onNodeKey(event, id, node.kind)}
                onClick={() => activate(id, node.kind)}
                className={cn(cardClass(node, id, tree), more && "oc-more-load", nodeState(id, canDrag))}
                style={placed(node)}
              >
                <CardBody id={id} node={node} ctx={ctx} />
              </div>
            );
          })}
          {[...layout.faces].map(([id, face]) => {
            const more = isMore(id);
            const canDrag = movable(id);
            return (
              <div
                key={id}
                data-oc-id={more ? undefined : id}
                data-oc-drag={canDrag ? "" : undefined}
                role="button"
                tabIndex={0}
                aria-label={more ? t("card.restOf", { count: face.rest ?? 0 }) : labelOf(id)}
                // eslint-disable-next-line no-restricted-syntax -- a face opens its own record panel
                aria-pressed={more ? undefined : selected === id}
                onKeyDown={(event) => onNodeKey(event, id)}
                onClick={() => activate(id)}
                className={cn("oc-node oc-face", tree.ghosts.has(id) && "oc-ghost", nodeState(id, canDrag))}
                style={placed(face)}
              >
                <FaceDot id={id} rest={face.rest} ctx={ctx} />
              </div>
            );
          })}
        </div>
        <div ref={tipRef} className="oc-tip" hidden aria-hidden />

        <div data-oc-overlay className={cn(chartBar, "top-3.5 start-3.5 max-sm:h-auto max-sm:max-w-[calc(100%-1.75rem)] max-sm:flex-wrap")}>
          <Segmented
            label={t("views.label")}
            value={view}
            onChange={switchView}
            className="h-9 border-0 bg-transparent p-0 [&>span]:rounded-control [&>span]:bg-inlay [&>span]:shadow-none [&_button]:h-9 [&_button]:rounded-control [&_button[data-state=checked]]:text-foreground"
            options={[
              ...(viewerKey ? [{ value: "focus" as const, label: t("views.aroundYou") }] : []),
              { value: "company" as const, label: t("views.company") },
            ]}
          />
          <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border max-sm:hidden" />
          {hr && populations.length > 1 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className={chartBarButton} aria-label={t("dock.label")}>
                  <PopulationIcon aria-hidden className="text-muted-foreground" />
                  {activePopulation.label}
                  <ChevronDown aria-hidden className="text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" data-oc-overlay>
                {populations.map(({ value, label, count }) => {
                  const Icon = populationIcons[value];
                  return (
                    <DropdownMenuItem key={value} onSelect={() => pickPopulation(value)} className={cn(population === value && "bg-inlay")}>
                      <Icon aria-hidden />{label}<span className="ms-auto ps-4 tabular-nums">{count}</span>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={chartBarButton}>
                <Palette aria-hidden className="text-muted-foreground" />
                {lensKey === "none" ? t("lens.label") : lenses.find(({ key }) => key === lensKey)?.label}
                <ChevronDown aria-hidden className="text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" data-oc-overlay>
              {lenses.map(({ key, label }) => (
                <DropdownMenuItem key={key} onSelect={() => { setLensKey(key); setFilter(null); setAnimate(false); }}>
                  {label}{key === lensKey ? <Check aria-hidden className="ms-auto" /> : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {searchTarget ? null : (
          <div
            data-oc-overlay
            className={cn("absolute z-10", searchBelowBar ? "start-3.5 top-[66px]" : "end-3.5 top-3.5")}
            style={searchBelowBar ? { maxWidth: `calc(100% - ${panelWidth + 28}px)` } : undefined}
          >
            {searchField}
          </div>
        )}
        {legendShown ? (
          <div data-oc-overlay role="group" aria-label={t("lens.legend")} className={cn("absolute start-3.5 z-10 flex max-w-[calc(100%-1.75rem)] flex-wrap gap-1.5", searchBelowBar ? "top-[108px]" : "top-[66px]", "max-sm:top-[104px]")}>
            {legend.length ? legend.map(({ key, label, color, n }) => (
              <button key={key} type="button"
                // eslint-disable-next-line no-restricted-syntax -- a legend chip toggles its own filter
                aria-pressed={filter === key}
                title={t("lens.filter", { label })}
                onClick={() => { setFilter(filter === key ? null : key); setAnimate(false); }}
                className="inline-flex h-control-sm items-center gap-1.5 rounded-control bg-popover px-2.5 text-sm font-medium shadow-raised hover:bg-inlay focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-foreground aria-pressed:text-background">
                {color ? <span aria-hidden className="size-3 rounded-full border-[3px]" style={{ borderColor: color }} /> : null}
                {label} {n}
              </button>
            )) : (
              <div className="inline-flex h-control-sm items-center gap-1.5 rounded-control bg-popover px-2.5 text-xs">
                {progress.isLoading ? <><Spinner className="size-3" />{t("lens.reviewLoading")}</>
                  : progress.error ? (
                    <>
                      <AlertTriangle className="size-3 text-destructive" />
                      {t("lens.reviewError")}
                      <button type="button" onClick={() => void progress.refetch()} className="font-medium underline-offset-2 hover:underline">{t("states.retry")}</button>
                    </>
                  ) : t("lens.reviewNone")}
              </div>
            )}
          </div>
        ) : null}

        {drag ? (
          <div ref={(element) => {
            handRef.current = element;
            if (element && cardDrag.current) element.style.transform = handAt(cardDrag.current);
          }} className="oc-hand rounded-surface bg-popover shadow-overlay">
            <OrgAvatar id={drag.id} size={38} ctx={ctx} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{tree.people.get(drag.id)?.displayName}</span>
              <span className={cn("block truncate text-sm", drag.refused && "text-destructive")}>
                {drag.refused ?? (drag.target ? t("hand.to", { name: givenName(drag.target) }) : tree.people.get(drag.id)?.jobTitle)}
              </span>
            </span>
          </div>
        ) : null}

        <ChartZoomControls label={zoomLabel} onZoom={zoomBy} onFit={() => relayout({ mode: "fit" }, true)} />

        {roleEdit ? (
          <aside
            data-oc-overlay
            aria-label={roleEdit.editing?.jobTitle ?? t("role.new")}
            className={CHANGE_PANEL}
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
            className={CHANGE_PANEL}
            style={{ width: CHANGE_PANEL_WIDTH }}
          >
            <ChangePanel
              key={`${change.id}-${change.managerKey ?? ""}-${change.editing?.id ?? "new"}`}
              employeeKey={change.id}
              kind={change.kind}
              editing={change.editing}
              initialManagerKey={change.managerKey}
              onDraft={setDraft}
              onSaved={(asked) => {
                const { id } = change;
                if (!asked && draft) setHeld({ id, draft, data });
                holdStill();
                setSelected(id);
                setLit(id);
                setSpot(null);
                relayout({ mode: "center", id, preferAround: true }, true);
              }}
              onClose={() => { setChange(null); setDraft(null); }}
            />
          </aside>
        ) : selected && tree.roles.has(selected) ? (
          <RolePanel
            role={tree.roles.get(selected)!}
            ctx={ctx}
            canEdit={managesRoles}
            onEdit={editRole}
            onClose={() => { setSelected(null); setLit(null); setAnimate(false); }}
            onGoTo={goTo}
          />
        ) : selected && tree.people.has(selected) ? (
          <PersonPanel
            person={tree.people.get(selected)!}
            ctx={ctx}
            showCentre
            profileHref={profileHref(tree.people.get(selected)!)}
            coming={(records.data ?? []).filter((item) => item.person.employeeKey === selected)}
            canChangeLines={movable(selected)}
            // A manager proposes any change for his direct reports, the sentence included (map 2.2).
            canChangeAll={rights.people || (movable(selected) && !movesAll)}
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
            onCopyEmail={copyEmail}
            onSeeDay={onDate}
          />
        ) : null}
      </div>
    </Frame>
  );
}

/** Asks for one photo ahead of the cards after it: a whole chart asks for all of them at once, and theirs is the one looked at. */
function PhotoFirst({ photoUrl }: { photoUrl: string | null | undefined }) {
  usePhoto(photoUrl);
  return null;
}
