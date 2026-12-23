"use client";

import { useCallback, useEffect, useMemo } from "react";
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

interface SaveQueue {
  chain: Promise<unknown>;
  waiting: Guidance | null;
}
/** One queue per page: Help and the tours save the same record, and an older save must never land last. */
const queues = new WeakMap<object, SaveQueue>();
function queueOf(client: object): SaveQueue {
  let queue = queues.get(client);
  if (!queue) queues.set(client, (queue = { chain: Promise.resolve(), waiting: null }));
  return queue;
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
  const queue = queueOf(client);

  const saveWaiting = useCallback(async () => {
    const next = queue.waiting;
    queue.waiting = null;
    if (next) await api.save(toSaveGuidanceRequest(next));
  }, [api, queue]);

  // Leaving the page: what still waits behind a save goes now, or it would be lost.
  useEffect(() => {
    const flush = () => void saveWaiting().catch(() => undefined);
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [saveWaiting]);

  const update = useCallback(
    (change: (current: Guidance) => Guidance) => {
      if (!enabled) return;
      const key = guidanceQueryKeys.own(tenantId, userId);
      const read = client.getQueryData<Guidance>(key);
      // Saved in order; a failed save keeps this page's copy (the next change carries it again).
      if (read) {
        const next = change(read);
        client.setQueryData(key, next);
        queue.waiting = next;
        queue.chain = queue.chain
          .then(saveWaiting)
          .catch(() => undefined);
        return;
      }
      // A change before the record is read waits for it: saved over nothing, it would wipe every other mark (a tour's
      // mark landing first erased the welcome's, so the welcome came back).
      queue.chain = queue.chain
        .then(async () => {
          const current =
            client.getQueryData<Guidance>(key) ??
            (await client.fetchQuery({ queryKey: key, queryFn: ({ signal }) => api.get(signal), staleTime: Infinity }));
          const next = change(current ?? NO_GUIDANCE);
          client.setQueryData(key, next);
          await api.save(toSaveGuidanceRequest(next));
        })
        .catch(() => undefined);
    },
    [api, client, enabled, queue, saveWaiting, tenantId, userId]
  );

  return {
    guidance: query.data ?? NO_GUIDANCE,
    pending: enabled && query.isLoading,
    update,
  };
}
