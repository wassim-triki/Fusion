import { postPlatformStream } from "./platform";
import type { ProposeChangeRequest } from "./core-changes";
import type { ApiClient } from "./types";

// ── Ask Fusion (B-147): the assistant's start and its streamed answers ──

/** `off`: the company turned answers off; `unavailable`: AI can't be reached right now. */
export type AssistantAnswersState = "on" | "off" | "unavailable";

export interface AssistantPageContextDto {
  kind: "person";
  employeeKey: string;
  name: string;
  photoUrl: string | null;
  managerName: string | null;
  /** Their first day, YYYY-MM-DD. */
  start: string | null;
  /** The asker may read their job history. */
  history: boolean;
}

export interface AssistantStartDto {
  answers: AssistantAnswersState;
  context: AssistantPageContextDto | null;
}

export type AssistantLookupKind =
  | "people" | "person" | "history" | "count" | "moments" | "team" | "goals" | "teamGoals" | "oneOnOnes" | "texts" | "roles" | "signIn" | "draftChange" | "draftPraise" | "unknown";
export type AssistantLookupState = "running" | "done" | "empty" | "refused" | "failed";

export interface AssistantFaceDto {
  name: string;
  photoUrl: string | null;
}

export interface AssistantPersonRow {
  employeeKey: string;
  employeeId: string | null;
  name: string;
  photoUrl: string | null;
  jobTitle: string | null;
  unit: string | null;
  relation: "Self" | "Manager" | "Report" | "Teammate" | null;
  moment: "anniversary" | "joins" | "back" | null;
  date: string | null;
  years: number | null;
  status: string | null;
  progress: number | null;
}

/** What someone wrote, found by meaning (B-147 build 2b, B-504); `href` is where it lives in its module. */
export interface AssistantQuote {
  kind: "goal" | "update" | "feedback" | "praise" | "agenda" | "note" | "about" | "change" | "request";
  text: string;
  who: string | null;
  about: string | null;
  date: string | null;
  href: string;
}

export type AssistantBlock =
  | { kind: "people"; people: AssistantPersonRow[]; total: number | null }
  | {
      kind: "figure";
      total: number;
      unit: string;
      groupBy: string;
      groupLabel: string;
      on: string;
      bars: { label: string; value: number; group: string | null }[];
    }
  | {
      kind: "timeline";
      person: AssistantPersonRow;
      start: string;
      asked: string | null;
      askedManager: string | null;
      askedSince: string | null;
      segments: { from: string; to: string | null; manager: string | null }[];
    }
  | { kind: "goals"; person: AssistantPersonRow | null; cycleName: string; progress: number; goals: { title: string | null; progress: number; status: string | null }[] }
  | { kind: "meetings"; meetings: { seriesId: string; employeeId: string; name: string; jobTitle: string | null; nextMeetingAt: string | null }[] }
  | { kind: "quotes"; quotes: AssistantQuote[] }
  | AssistantChangeDraft
  | AssistantPraiseDraft;

/**
 * A change of manager from a date, each person checked by Core HR's own rules and nothing made. Confirm sends each
 * item's `request` as it is to Core HR's propose, which checks it again.
 */
export interface AssistantChangeDraft {
  kind: "change";
  date: string;
  to: AssistantPersonRow;
  from: AssistantPersonRow | null;
  items: {
    person: AssistantPersonRow;
    /** `ready`: made on Confirm; `approval`: sent for approval on Confirm; `refused`: Core HR said no, in `message`. */
    state: "ready" | "approval" | "refused";
    message: string | null;
    canUndo: boolean;
    request: ProposeChangeRequest | null;
  }[];
  reach: { name: string; faces: AssistantFaceDto[]; joining: AssistantFaceDto[]; before: number; after: number }[];
}

/** Praise for the asker to read, edit and post, with the company's values to pick from. */
export interface AssistantPraiseDraft {
  kind: "praise";
  people: AssistantPersonRow[];
  values: { id: string; name: string }[];
  valueId: string;
  message: string;
}

export type AssistantEvent =
  | { type: "lookup"; id: string; kind: AssistantLookupKind; state: AssistantLookupState; subject: string | null; count: number | null; faces: AssistantFaceDto[] | null }
  | {
      type: "answer";
      text: string;
      blocks: AssistantBlock[];
      pages: string[];
      followups: string[];
      lookedAt: { kind: AssistantLookupKind; subject: string | null; count: number | null }[];
      asOf: string;
      /** One of the tours sent with the question that shows how (B-521): the window offers Show me. */
      tour?: string | null;
    }
  | { type: "error"; code: "off" | "unavailable" | "busy" | "aiBusy" | "failed"; retryInMinutes?: number | null };

/** A tour the asker can take, sent with the question: its id and, for the model, what it shows how to do. */
export interface AssistantTour {
  id: string;
  about: string;
}

export interface AssistantTurn {
  question: string;
  answer: string | null;
}

export const assistantKeys = {
  start: (tenantId: string, userId: string, page: string) => ["assistant", "start", tenantId, userId, page] as const,
};

export function createAssistantApi(client: ApiClient) {
  return {
    start: (page: string, signal?: AbortSignal) => client.get<AssistantStartDto>(`/assistant/start?page=${encodeURIComponent(page)}`, { signal }),
  };
}

/**
 * Asks one question and calls `onEvent` for each line of the stream as it arrives: lookups as they run and return, then
 * the answer or the reason there is none. A refused request (429, 403, a stopped service) ends as an error event.
 */
export async function askAssistant(
  request: { question: string; page: string; history: AssistantTurn[]; tours?: AssistantTour[] },
  onEvent: (event: AssistantEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  let response: Response;
  try {
    response = await postPlatformStream("/assistant/ask", request, signal);
  } catch (error) {
    if (signal.aborted) return;
    throw error;
  }
  if (!response.ok || !response.body) {
    onEvent({ type: "error", code: response.status === 429 ? "busy" : "unavailable" });
    return;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffered = "";
  let ended = false;
  const emit = (line: string) => {
    if (!line.trim()) return;
    try {
      const event = JSON.parse(line) as AssistantEvent;
      if (event.type !== "lookup") ended = true;
      onEvent(event);
    } catch {
      // A broken line is skipped; the stream's end still settles the question.
    }
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffered += decoder.decode(value, { stream: true });
    const lines = buffered.split("\n");
    buffered = lines.pop() ?? "";
    lines.forEach(emit);
  }
  emit(buffered);
  if (!ended && !signal.aborted) onEvent({ type: "error", code: "failed" });
}
