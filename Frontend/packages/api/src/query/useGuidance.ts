"use client";

import { useCallback, useMemo, useRef } from "react";
import {
  createGuidanceApi,
  guidanceQueryKeys,
  NO_GUIDANCE,
  toSaveGuidanceRequest,
  type Guidance,
  type GuidanceApi,
} from "../guidance";
import { createPlatformApiClient } from "../platform";
import { useFusionViewer } from "../react/fusion-viewer";
import { useApiQueryClient } from "./provider";
import { useApiQuery } from "./useApiQuery";

export interface UseGuidanceResult {
  /** The record; nothing seen while it loads or when there's no company. */
  guidance: Guidance;
  /** True until the first read settles. */
  pending: boolean;
  /**
   * Changes the record: every reader in this app sees it at once, and it is saved for the person's other pages and
   * devices. Changes made while a save is in flight are saved after it, in order.
   */
  update: (change: (current: Guidance) => Guidance) => void;
}

/** The signed-in person's guidance (B-512): the tours, the setup guide's hide, tours off. */
export function useGuidance(
  options: { enabled?: boolean; api?: GuidanceApi } = {}
): UseGuidanceResult {
  const { viewer } = useFusionViewer();
  const client = useApiQueryClient();
  const api = useMemo(
    () => options.api ?? createGuidanceApi(createPlatformApiClient()),
    [options.api]
  );
  const tenantId = viewer?.tenantId ?? "none";
  const userId = viewer?.userId ?? "none";
  const key = guidanceQueryKeys.own(tenantId, userId);
  const enabled = (options.enabled ?? true) && Boolean(viewer?.tenantId);
  const query = useApiQuery(key, (signal) => api.get(signal), {
    enabled,
    staleTime: Infinity,
    retry: false,
  });
  const chain = useRef<Promise<unknown>>(Promise.resolve());

  const update = useCallback(
    (change: (current: Guidance) => Guidance) => {
      if (!enabled) return;
      const key = guidanceQueryKeys.own(tenantId, userId);
      const next = change(client.getQueryData<Guidance>(key) ?? NO_GUIDANCE);
      client.setQueryData(key, next);
      // Saved in order; a failed save keeps this page's copy (the next change carries it again).
      chain.current = chain.current
        .then(() => api.save(toSaveGuidanceRequest(next)))
        .catch(() => undefined);
    },
    [api, client, enabled, tenantId, userId]
  );

  return {
    guidance: query.data ?? NO_GUIDANCE,
    pending: enabled && query.isLoading,
    update,
  };
}
