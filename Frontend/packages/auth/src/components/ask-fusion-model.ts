import type { AssistantPageContextDto, AssistantPersonRow, CompanyMomentDto } from "@repo/api";
import type { AuthUser } from "../types";
import { CUSTOMER_MODULES, canEnterPerformance } from "../customer-workspace-access";
import { canManageCoreEmployees, canProposeCoreChanges, canViewCoreReports, hasCorePermission } from "../roles";

// ── Ask Fusion's window model (B-147): pure, so the component only draws ──

const OPEN_EVENT = "fusion:ask-fusion:open";

/** Whether this session may ask (B-503): a company that has Ask Fusion, never while seeing Fusion as someone. */
export function canAskFusion(
  viewer: { tenantId: string | null; moduleEntitlements: readonly string[] } | null,
  viewing: boolean,
): boolean {
  return Boolean(viewer?.tenantId) && !viewing && (viewer?.moduleEntitlements ?? []).includes(CUSTOMER_MODULES.assistant);
}

/** Opens Ask Fusion, asking `question` when one is given (the top bar's search hands a typed question over). */
export function openAskFusion(question?: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<string | undefined>(OPEN_EVENT, { detail: question }));
}

export function onOpenAskFusion(open: (question?: string) => void): () => void {
  const listener = (event: Event) => open((event as CustomEvent<string | undefined>).detail);
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

/** Question words that start a question in Fusion's languages; a match puts Ask Fusion first in search. */
const QUESTION_WORDS = [
  "who", "whose", "what", "when", "where", "which", "why", "how", "is", "are", "does", "do", "did", "can", "list", "show",
  "qui", "quoi", "que", "quand", "où", "ou", "comment", "combien", "quel", "quelle", "quels", "quelles", "pourquoi", "est-ce",
  "من", "ما", "ماذا", "متى", "أين", "كيف", "كم", "لماذا", "هل",
];

/** A typed search that reads as a question: one ending in "?", one starting with a question word, or four words or more. */
export function readsAsQuestion(text: string): boolean {
  const q = text.trim().toLocaleLowerCase();
  if (!q) return false;
  if (/[?؟]$/.test(q)) return true;
  const words = q.split(/\s+/);
  return (words.length >= 2 && QUESTION_WORDS.includes(words[0]!)) || words.length >= 4;
}

/** A person's page in the shell: `/core/people/{key}`, never the add flow. */
export function personKeyOn(path: string): string | null {
  const match = /^\/core\/people\/([^/?#]+)\/?$/.exec(path);
  if (!match) return null;
  const key = decodeURIComponent(match[1]!);
  return key === "add" || key === "import" ? null : key;
}

export function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export type SuggestionId =
  | "anniversaries" | "departments" | "offTrack" | "nextOneOnOne" | "changeManager" | "givePraise"
  | "reportedTo" | "theirGoals" | "reachYears" | "managersTeam";

export interface Suggestion {
  id: SuggestionId;
  /** The words for this suggestion's question. */
  values: Record<string, string | number>;
  /** What sits at its end: faces, a date, or an icon. */
  end: { kind: "faces"; faces: { name: string; photoUrl: string | null }[]; more: number } | { kind: "text"; text: string } | { kind: "icon"; icon: "history" | "goal" | "chart" | "team" | "oneOnOne" | "go" };
}

export interface SuggestionRights {
  reports: boolean;
  teamPerformance: boolean;
  performance: boolean;
  changes: boolean;
}

export function suggestionRights(user: AuthUser | null): SuggestionRights {
  return {
    reports: canViewCoreReports(user),
    teamPerformance: canEnterPerformance(user) && hasCorePermission(user, "performance.cycle.view", "DirectReports"),
    performance: canEnterPerformance(user),
    changes: canManageCoreEmployees(user) || canProposeCoreChanges(user),
  };
}

/** The next whole number of years from a first day, and the day it falls on (local calendar dates, YYYY-MM-DD). */
export function nextAnniversary(start: string, today: string): { years: number; date: string } {
  const [sy, sm, sd] = start.split("-").map(Number) as [number, number, number];
  const [ty] = today.split("-").map(Number) as [number];
  const on = (year: number) => `${year}-${String(sm).padStart(2, "0")}-${String(sd).padStart(2, "0")}`;
  const year = on(ty) > today ? ty : ty + 1;
  return { years: Math.max(1, year - sy), date: on(year) };
}

/** The first of the month a year ago: a past date worth asking about. */
export function aYearAgo(today: string): string {
  const [y, m] = today.split("-").map(Number) as [number, number];
  return `${y - 1}-${String(m).padStart(2, "0")}-01`;
}

/**
 * What the window offers before anything is asked, by page and by what the viewer can do (E2). On a person's page it
 * asks about them; elsewhere about the company, their team and Fusion itself.
 */
export function buildSuggestions(
  context: AssistantPageContextDto | null,
  rights: SuggestionRights,
  around: CompanyMomentDto[],
  today: string,
  day: (date: string) => string,
): Suggestion[] {
  if (context) {
    const first = firstNameOf(context.name);
    const list: Suggestion[] = [];
    if (context.history) list.push({ id: "reportedTo", values: { name: first, date: aYearAgo(today) }, end: { kind: "icon", icon: "history" } });
    if (rights.teamPerformance) list.push({ id: "theirGoals", values: { name: first }, end: { kind: "icon", icon: "goal" } });
    if (context.start) {
      const next = nextAnniversary(context.start, today);
      list.push({ id: "reachYears", values: { name: first, years: next.years }, end: { kind: "text", text: day(next.date) } });
    }
    if (context.managerName) list.push({ id: "managersTeam", values: { name: firstNameOf(context.managerName) }, end: { kind: "icon", icon: "team" } });
    return list;
  }
  const anniversaries = around.filter((moment) => moment.kind === "Anniversary");
  const list: Suggestion[] = [{
    id: "anniversaries", values: {},
    end: anniversaries.length
      ? { kind: "faces", faces: anniversaries.slice(0, 3).map((m) => ({ name: m.displayName, photoUrl: m.photoUrl })), more: Math.max(0, anniversaries.length - 3) }
      : { kind: "icon", icon: "go" },
  }];
  if (rights.reports) list.push({ id: "departments", values: {}, end: { kind: "icon", icon: "chart" } });
  if (rights.teamPerformance) list.push({ id: "offTrack", values: {}, end: { kind: "icon", icon: "goal" } });
  if (rights.performance) list.push({ id: "nextOneOnOne", values: {}, end: { kind: "icon", icon: "oneOnOne" } });
  list.push(rights.changes ? { id: "changeManager", values: {}, end: { kind: "icon", icon: "go" } } : { id: "givePraise", values: {}, end: { kind: "icon", icon: "go" } });
  return list;
}

export type WhenGroup = "today" | "thisWeek" | "nextWeek" | "later";

const dayNumber = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000;

/** Today, the rest of this week (Monday first), next week, later: how the drawing groups dated rows. Past days join today's group only when today. */
export function whenGroup(date: string, today: string): WhenGroup {
  const d = dayNumber(date);
  const t = dayNumber(today);
  if (d <= t) return "today";
  const weekday = (new Date(t * 86_400_000).getUTCDay() + 6) % 7;
  const weekEnd = t + (6 - weekday);
  if (d <= weekEnd) return "thisWeek";
  if (d <= weekEnd + 7) return "nextWeek";
  return "later";
}

/** Dated rows (anniversaries, joiners) grouped by when, keeping only today and after; undated rows come back as one group. */
export function groupRows(rows: AssistantPersonRow[], today: string): { group: WhenGroup | null; rows: AssistantPersonRow[] }[] {
  if (!rows.some((row) => row.date && row.moment)) return [{ group: null, rows }];
  const order: WhenGroup[] = ["today", "thisWeek", "nextWeek", "later"];
  const upcoming = rows.filter((row) => !row.date || row.date >= today);
  return order
    .map((group) => ({ group, rows: upcoming.filter((row) => row.date && whenGroup(row.date, today) === group) }))
    .filter((entry) => entry.rows.length > 0);
}

/** The hello above the bubble: only today's anniversaries and joiners; a later day is noise in the corner. */
export function pickHello(around: CompanyMomentDto[], today: string): CompanyMomentDto[] {
  return around
    .filter((moment) => moment.date.slice(0, 10) === today && (moment.kind === "Anniversary" || moment.kind === "Joins"))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 2);
}

export const helloStorageKey = (tenantId: string, userId: string) => `fusion:ask-fusion:hello:${tenantId}:${userId}`;

/** Local calendar date, YYYY-MM-DD. */
export function localToday(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
