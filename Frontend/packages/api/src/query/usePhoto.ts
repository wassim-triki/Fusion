"use client";

import { QueryClient, QueryClientContext, useQueries, useQuery } from "@tanstack/react-query";
import { useContext, useEffect, useMemo, useState } from "react";
import { createPlatformApiClient } from "../platform";
import { corePeopleQueryKeys, createCorePeopleApi } from "../core-people";

/** Stands in where a face renders outside any query client (a test, a static preview): nothing is fetched. */
const inertClient = new QueryClient();

/**
 * A person's photo, ready for `<img src>`: the API needs the bearer token, so the photo loads as a blob through
 * the client. Cached per versioned `photoUrl` for the session (a new upload is a new address); null while it
 * loads, without a photo, or when it fails, so the initials stay in place.
 */
export function usePhoto(photoUrl: string | null | undefined): string | null {
  const api = useMemo(() => createCorePeopleApi(createPlatformApiClient()), []);
  // A face is decoration: outside a query client (a test, a preview) it stays initials.
  const context = useContext(QueryClientContext);
  const { data } = useQuery({
    queryKey: corePeopleQueryKeys.photo(photoUrl ?? ""),
    queryFn: ({ signal }) => api.photo(photoUrl!, signal),
    enabled: Boolean(context) && Boolean(photoUrl),
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: false,
  }, context ?? inertClient);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!photoUrl || !(data instanceof Blob)) {
      setSrc(null);
      return;
    }
    const url = URL.createObjectURL(data);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [data, photoUrl]);
  return src;
}

/**
 * Photos for faces in a list, by the `photoUrl` the server gave each person (null for someone without one, who is
 * never asked for): photoUrl → displayable address, absent while loading or when it fails. Shares `usePhoto`'s cache.
 */
export function usePhotos(photoUrls: readonly (string | null | undefined)[]): ReadonlyMap<string, string> {
  const api = useMemo(() => createCorePeopleApi(createPlatformApiClient()), []);
  const ids = [...new Set(photoUrls.filter((url): url is string => Boolean(url)))].sort();
  const results = useQueries({
    queries: ids.map((url) => ({
      queryKey: corePeopleQueryKeys.photo(url),
      queryFn: ({ signal }: { signal: AbortSignal }) => api.photo(url, signal),
      staleTime: Infinity,
      gcTime: 30 * 60_000,
      retry: false,
    })),
  });
  const blobs = results.map((result) => (result.data instanceof Blob ? result.data : null));
  const [photos, setPhotos] = useState<ReadonlyMap<string, string>>(new Map());
  const signature = ids.map((id, index) => `${id}:${blobs[index] ? results[index]!.dataUpdatedAt : 0}`).join(",");
  useEffect(() => {
    const next = new Map<string, string>();
    ids.forEach((id, index) => {
      const blob = blobs[index];
      if (blob) next.set(id, URL.createObjectURL(blob));
    });
    setPhotos(next);
    return () => next.forEach((url) => URL.revokeObjectURL(url));
    // The signature names every address and when its photo arrived.
  }, [signature]);
  return photos;
}

type CorePeopleApi = ReturnType<typeof createCorePeopleApi>;
type PhotoBatch = {
  ids: Set<string>;
  waiters: Map<string, ((address: string | null) => void)[]>;
  fail: ((error: unknown) => void)[];
};
let batch: PhotoBatch | null = null;

/** Every address asked for in the same tick goes out as one request (a list of faces is one call, not one per face). */
function loadPhotoAddress(api: CorePeopleApi, employeeId: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    if (!batch) {
      const current: PhotoBatch = { ids: new Set(), waiters: new Map(), fail: [] };
      batch = current;
      setTimeout(() => {
        batch = null;
        const ids = [...current.ids];
        const chunks: string[][] = [];
        for (let i = 0; i < ids.length; i += 200) chunks.push(ids.slice(i, i + 200));
        Promise.all(chunks.map((chunk) => api.photoAddresses(chunk)))
          .then((maps) => {
            const all = Object.assign({}, ...maps) as Record<string, string>;
            const lower = new Map(Object.entries(all).map(([id, url]) => [id.toLowerCase(), url]));
            current.waiters.forEach((resolvers, id) => resolvers.forEach((done) => done(lower.get(id.toLowerCase()) ?? null)));
          })
          .catch((error) => current.fail.forEach((fail) => fail(error)));
      }, 0);
    }
    batch.ids.add(employeeId);
    batch.waiters.set(employeeId, [...(batch.waiters.get(employeeId) ?? []), resolve]);
    batch.fail.push(reject);
  });
}

/**
 * A person's photo by employee id, for surfaces whose data names people by id and not by photo address
 * (Performance, B-382). Null while it loads, without a photo, or when it fails, so the initials stay in place.
 * A face is decoration: outside a query client it stays initials instead of failing.
 */
export function usePersonPhoto(employeeId: string | null | undefined): string | null {
  const api = useMemo(() => createCorePeopleApi(createPlatformApiClient()), []);
  const context = useContext(QueryClientContext);
  const client = context ?? inertClient;
  const live = Boolean(context);
  const { data: address } = useQuery({
    queryKey: corePeopleQueryKeys.photoAddress(employeeId ?? ""),
    queryFn: () => loadPhotoAddress(api, employeeId!),
    enabled: live && Boolean(employeeId),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: false,
  }, client);
  const { data: blob } = useQuery({
    queryKey: corePeopleQueryKeys.photo(address ?? ""),
    queryFn: ({ signal }) => api.photo(address!, signal),
    enabled: live && Boolean(address),
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: false,
  }, client);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!address || !(blob instanceof Blob)) {
      setSrc(null);
      return;
    }
    const url = URL.createObjectURL(blob);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [blob, address]);
  return src;
}
