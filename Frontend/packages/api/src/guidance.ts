import type { ApiClient } from "./types";

/** Where a tour got to for this person: seen (started), finished, or closed before the end. */
export type TourState = "seen" | "finished" | "closed";

export interface TourMark {
  state: TourState;
  /** When it got to that state (UTC ISO). */
  at: string;
}

/** The tour in progress and its step (0–3), so it picks up again after a full page load. */
export interface ActiveTour {
  tour: string;
  step: number;
}

/** The signed-in person's guidance in their company (B-512), kept on their membership by Identity. */
export interface Guidance {
  guideHidden: boolean;
  toursOff: boolean;
  tours: Record<string, TourMark>;
  active: ActiveTour | null;
}

/** The whole record as the browser now holds it; the server stamps when each tour changed state. */
export interface SaveGuidanceRequest {
  guideHidden: boolean;
  toursOff: boolean;
  tours: Record<string, TourState>;
  active: ActiveTour | null;
}

export const NO_GUIDANCE: Guidance = {
  guideHidden: false,
  toursOff: false,
  tours: {},
  active: null,
};

export const guidancePaths = { own: () => "/identity/guidance" } as const;

export const guidanceQueryKeys = {
  own: (tenantId: string, userId: string) =>
    ["guidance", tenantId, userId] as const,
};

/** The request that saves `guidance` as it stands. */
export function toSaveGuidanceRequest(guidance: Guidance): SaveGuidanceRequest {
  return {
    guideHidden: guidance.guideHidden,
    toursOff: guidance.toursOff,
    tours: Object.fromEntries(
      Object.entries(guidance.tours).map(([id, mark]) => [id, mark.state])
    ),
    active: guidance.active,
  };
}

export function createGuidanceApi(client: ApiClient) {
  return {
    get: (signal?: AbortSignal) =>
      client.get<Guidance>(guidancePaths.own(), { signal }),
    // Kept going when the page changes: a tour closed just before leaving stays closed.
    save: (request: SaveGuidanceRequest) =>
      client.put<Guidance>(guidancePaths.own(), request, { keepalive: true }),
  };
}

export type GuidanceApi = ReturnType<typeof createGuidanceApi>;
