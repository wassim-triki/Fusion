import type { TourDid } from "@repo/ds/tour";

/** One step of a tour, anchored on the element carrying `data-tour="<anchor>"`. */
export interface TourStep {
  anchor: string;
  title: string;
  body: string;
  /**
   * Set on a step that waits for the person to do the real thing ("Use Update progress"); the screen says it's done
   * with `tourStepDone(anchor, …)`, and the card then says what changed.
   */
  wait?: string;
  /** The card's confirmation once a waiting step is done ("Saved", "Hela sees it on her Home"). */
  did?: Pick<TourDid, "title" | "note">;
  round?: boolean;
  /**
   * Doing it leads to another page of the tour (a person's name opens their page): the tour picks up there at the next
   * step, and the steps after it count before they're on screen.
   */
  leads?: boolean;
}

/** A screen's tour (B-090): a module declares it beside its screen and hands it to `<Tours />`. */
export interface Tour {
  /** `<module>.<screen>`, kept in the person's guidance record. */
  id: string;
  /** What the end says: "Goals tour finished". */
  finished: string;
  /** Where it came from, said above the count ("Setup guide: your logo and colour"); none for a screen's own tour. */
  from?: string;
  /**
   * A screen's own tour: the screen's name, for Show me around at the sidebar's foot ("People in 4 steps"), offered on
   * the person's first visit and never started by itself. None for a tour started from somewhere (the setup guide).
   */
  offer?: string;
  /**
   * Starts by itself on its page, once: Around Fusion, on a person's first Home visit (B-583). Closed, skipped or
   * finished, it never starts by itself again; Help still has it.
   */
  auto?: boolean;
  /** The pages it runs on, by the browser's full path (zone prefix included). */
  path: RegExp;
  /** Follow a same-page flow when the current step's spot is replaced by another step's spot. */
  followSpots?: boolean;
  /** Set to false when the flow needs the whole page to stay at full contrast. */
  dim?: boolean;
  /** Override the default limit for a tour spanning multiple screens. */
  maxSteps?: number;
  /** A step whose spot isn't on the page for this person is left out. */
  steps: TourStep[];
}

/** Default limit for a tour. */
export const MAX_TOUR_STEPS = 6;
const START_EVENT = "fusion:tour-start";
const DONE_EVENT = "fusion:tour-step-done";
/** The address parameter that starts a tour on arrival (`/performance/goals?tour=performance.goals`). */
export const TOUR_PARAM = "tour";
/** Beside `tour`: where it was started from, said on its card (`&from=ask`). */
export const TOUR_FROM_PARAM = "from";

/** Where a tour was started from, when it wasn't its screen or the setup guide: Ask Fusion's Show me (B-521). */
export type TourOrigin = "ask";

interface TourStart {
  id: string;
  origin?: TourOrigin;
}

/** Starts a tour of this page. On another app's page, go to its address with `?tour=<id>` instead. */
export function startTour(id: string, origin?: TourOrigin): void {
  window.dispatchEvent(
    new CustomEvent<TourStart>(START_EVENT, { detail: { id, origin } })
  );
}

export function onStartTour(
  listener: (id: string, origin?: TourOrigin) => void
): () => void {
  const handle = (event: Event) => {
    const { id, origin } = (event as CustomEvent<TourStart>).detail;
    listener(id, origin);
  };
  window.addEventListener(START_EVENT, handle);
  return () => window.removeEventListener(START_EVENT, handle);
}

/** What the screen saved, for the card: the thing, its signal, its figure. */
export type TourStepDetail = Pick<TourDid, "item" | "signal" | "meta">;

/**
 * Said by a screen once the real thing a step waits on is done (a progress update saved). Harmless when no tour is
 * running or the tour is on another step.
 */
export function tourStepDone(
  anchor: string,
  detail: TourStepDetail = {}
): void {
  window.dispatchEvent(
    new CustomEvent(DONE_EVENT, { detail: { anchor, ...detail } })
  );
}

export function onTourStepDone(
  listener: (anchor: string, detail: TourStepDetail) => void
): () => void {
  const handle = (event: Event) => {
    const { anchor, ...detail } = (
      event as CustomEvent<{ anchor: string } & TourStepDetail>
    ).detail;
    listener(anchor, detail);
  };
  window.addEventListener(DONE_EVENT, handle);
  return () => window.removeEventListener(DONE_EVENT, handle);
}

export const anchorSelector = (anchor: string) => `[data-tour="${anchor}"]`;

/** A screen's tour waiting at the sidebar's foot: its screen, how many of its steps are on the page. */
export interface TourOffer {
  tour: string;
  name: string;
  steps: number;
  /** Not now: the tour isn't offered again (found again in Help, B-521). */
  dismiss: () => void;
}

export interface TourBoard {
  offer: TourOffer | null;
  /** The tour running on this page, if any. */
  running: string | null;
  /** The tours of this page (Learn Fusion's "On this page"). */
  here: readonly string[];
}

const NOTHING_HERE: readonly string[] = [];
let board: TourBoard = { offer: null, running: null, here: NOTHING_HERE };
const boardListeners = new Set<() => void>();

/** Said by `<Tours />`: what the sidebar's foot offers and what runs. */
export function setTourBoard(change: Partial<TourBoard>): void {
  if (
    Object.entries(change).every(
      ([key, value]) => board[key as keyof TourBoard] === value
    )
  )
    return;
  board = { ...board, ...change };
  boardListeners.forEach((listener) => listener());
}

export function subscribeTourBoard(listener: () => void): () => void {
  boardListeners.add(listener);
  return () => boardListeners.delete(listener);
}

export const tourBoard = (): TourBoard => board;
const NO_BOARD: TourBoard = { offer: null, running: null, here: NOTHING_HERE };
export const serverTourBoard = (): TourBoard => NO_BOARD;

/** Around Fusion's tour (B-583): its id, and where it points, on the frame and on Home (`data-tour`). */
export const AROUND_TOUR = "home.around";
export const AROUND_SPOTS = {
  /** The sidebar's modules (`@repo/ds` writes the same name: it can't import this). */
  modules: "nav.modules",
  search: "nav.search",
  ask: "nav.ask",
  /** The setup guide's rail, for whoever runs the setup. */
  setup: "home.setup",
  /** Everyone else's Home band. */
  today: "home.today",
} as const;
