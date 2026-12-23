"use client";

import { QueryClient, QueryClientContext, useQueries, useQuery } from "@tanstack/react-query";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPlatformApiClient } from "../platform";
import { corePeopleQueryKeys, createCorePeopleApi } from "../core-people";

/** Faces can also render in static previews and tests without a query provider. */
const inertClient = new QueryClient();
type CorePeopleApi = ReturnType<typeof createCorePeopleApi>;
type PhotoSize = "avatar" | "original";

function usePhotoApi() {
  const [api] = useState(() => createCorePeopleApi(createPlatformApiClient()));
  return api;
}

type Waiter<T> = {
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};
/** 150 IDs fit through the gateway and 200 return 414. 125 fits 250 people into two calls. */
const BATCH_SIZE = 125;

/** Everything asked for in the same moment goes out together, in calls of up to 125, and comes back together. */
function batched<T>(load: (api: CorePeopleApi, ids: string[]) => Promise<(id: string) => T>) {
  const batches = new WeakMap<QueryClient, Map<string, Waiter<T>[]>>();
  return (client: QueryClient, api: CorePeopleApi, id: string) =>
    new Promise<T>((resolve, reject) => {
      let batch = batches.get(client);
      if (!batch) {
        const pending = new Map<string, Waiter<T>[]>();
        batch = pending;
        batches.set(client, pending);
        setTimeout(() => {
          batches.delete(client);
          const ids = [...pending.keys()];
          for (let i = 0; i < ids.length; i += BATCH_SIZE) {
            const chunk = ids.slice(i, i + BATCH_SIZE);
            void load(api, chunk).then((valueOf) => {
              for (const one of chunk) for (const waiter of pending.get(one) ?? []) waiter.resolve(valueOf(one));
            }).catch((error) => {
              for (const one of chunk) for (const waiter of pending.get(one) ?? []) waiter.reject(error);
            });
          }
        }, 0);
      }
      batch.set(id, [...(batch.get(id) ?? []), { resolve, reject }]);
    });
}

const loadPhotoAddress = batched<string | null>(async (api, ids) => {
  const addresses = await api.photoAddresses(ids);
  const lower = new Map(Object.entries(addresses).map(([id, url]) => [id.toLowerCase(), url]));
  return (id) => lower.get(id) ?? null;
});

/** A small photo from the batch: null without one, "alone" when it has to be loaded by itself. */
const loadAvatar = batched<Blob | "alone" | null>(async (api, keys) => {
  const avatars = await api.avatars(keys);
  return (key) => {
    const avatar = avatars[key];
    if (!avatar) return null;
    if (!avatar.data) return "alone";
    const bytes = Uint8Array.from(atob(avatar.data), (char) => char.charCodeAt(0));
    return new Blob([bytes], { type: avatar.contentType ?? "image/webp" });
  };
});

/** The person's key in a photo address, as the server writes it. */
function employeeKeyOf(url: string): string | null {
  const key = /^\/corehr\/employees\/people\/([^/?]+)\/photo(?:\?|$)/.exec(url)?.[1];
  return key ? decodeURIComponent(key).toUpperCase() : null;
}

function photoQuery(client: QueryClient, api: CorePeopleApi, url: string, size: PhotoSize = "avatar") {
  const address = url && size === "avatar" ? `${url}${url.includes("?") ? "&" : "?"}avatar=true` : url;
  return {
    // The versioned address: a new photo is a new entry.
    queryKey: corePeopleQueryKeys.photo(address),
    // The signal is read only for a photo loaded alone: reading it lets a remount cancel the shared batch.
    queryFn: async (context: { signal: AbortSignal }) => {
      const key = size === "avatar" ? employeeKeyOf(url) : null;
      const avatar = key ? await loadAvatar(client, api, key) : "alone";
      return avatar === "alone" ? api.photo(address, context.signal) : avatar;
    },
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: false,
    placeholderData: undefined,
  };
}

/** A bearer-fetched photo, with initials shown until the object URL is available. */
export function usePhoto(photoUrl: string | null | undefined, size: PhotoSize = "avatar"): string | null {
  const api = usePhotoApi();
  const context = useContext(QueryClientContext);
  const { data } = useQuery({
    ...photoQuery(context ?? inertClient, api, photoUrl ?? "", size),
    enabled: Boolean(context && photoUrl),
  }, context ?? inertClient);
  const blob = context && photoUrl && data instanceof Blob ? data : null;
  const [photo, setPhoto] = useState<{ blob: Blob; src: string } | null>(null);
  // In the same commit as the blob: a hundred faces landing together otherwise trip React's update limit.
  useLayoutEffect(() => {
    if (!blob) {
      setPhoto(null);
      return;
    }
    const src = URL.createObjectURL(blob);
    setPhoto({ blob, src });
    return () => URL.revokeObjectURL(src);
  }, [blob]);
  return photo?.blob === blob ? photo.src : null;
}

/** List photos share usePhoto's blob cache and keep their object URLs as other faces arrive. */
export function usePhotos(photoUrls: readonly (string | null | undefined)[]): ReadonlyMap<string, string> {
  const api = usePhotoApi();
  const context = useContext(QueryClientContext);
  const urls = context ? [...new Set(photoUrls.filter((url): url is string => Boolean(url)))] : [];
  const results = useQueries({ queries: urls.map((url) => photoQuery(context ?? inertClient, api, url)) }, context ?? inertClient);
  const entries = useRef(new Map<string, { blob: Blob; src: string }>());
  const [photos, setPhotos] = useState<ReadonlyMap<string, string>>(() => new Map());
  useEffect(() => {
    const previous = entries.current;
    const next = new Map<string, { blob: Blob; src: string }>();
    urls.forEach((url, index) => {
      const blob = results[index]?.data;
      if (!(blob instanceof Blob)) return;
      const existing = previous.get(url);
      next.set(url, existing?.blob === blob ? existing : { blob, src: URL.createObjectURL(blob) });
    });

    let changed = previous.size !== next.size;
    for (const [url, entry] of previous) {
      if (next.get(url) === entry) continue;
      URL.revokeObjectURL(entry.src);
      changed = true;
    }
    if (!changed) return;

    entries.current = next;
    setPhotos(new Map([...next].map(([url, { src }]) => [url, src])));
  });
  useEffect(() => () => {
    for (const { src } of entries.current.values()) URL.revokeObjectURL(src);
    entries.current.clear();
  }, []);
  return photos;
}

/** For surfaces whose data names people by employee key: the small photo is looked up by the key alone. */
export function usePhotoByKey(employeeKey: string | null | undefined): string | null {
  return usePhoto(employeeKey ? `/corehr/employees/people/${encodeURIComponent(employeeKey)}/photo` : null);
}

/** For surfaces whose data names people by employee ID instead of supplying a photo address. */
export function usePersonPhoto(employeeId: string | null | undefined): string | null {
  const api = usePhotoApi();
  const context = useContext(QueryClientContext);
  const client = context ?? inertClient;
  const id = employeeId?.toLowerCase() ?? "";
  const { data: address } = useQuery({
    queryKey: corePeopleQueryKeys.photoAddress(id),
    queryFn: () => loadPhotoAddress(client, api, id),
    enabled: Boolean(context && id),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: false,
    placeholderData: undefined,
  }, client);
  return usePhoto(id ? address : null);
}
