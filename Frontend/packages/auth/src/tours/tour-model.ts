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
  /** The pages it runs on, by the browser's full path (zone prefix included). */
  path: RegExp;
  /** At most four; a step whose spot isn't on the page for this person is left out. */
  steps: TourStep[];
}

export const MAX_TOUR_STEPS = 4;
const START_EVENT = "fusion:tour-start";
const DONE_EVENT = "fusion:tour-step-done";
/** The address parameter that starts a tour on arrival (`/performance/goals?tour=performance.goals`). */
export const TOUR_PARAM = "tour";

/** Starts a tour of this page. On another app's page, go to its address with `?tour=<id>` instead. */
export function startTour(id: string): void {
  window.dispatchEvent(new CustomEvent<string>(START_EVENT, { detail: id }));
}

export function onStartTour(listener: (id: string) => void): () => void {
  const handle = (event: Event) =>
    listener((event as CustomEvent<string>).detail);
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
}

let board: TourBoard = { offer: null, running: null };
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
const NO_BOARD: TourBoard = { offer: null, running: null };
export const serverTourBoard = (): TourBoard => NO_BOARD;
