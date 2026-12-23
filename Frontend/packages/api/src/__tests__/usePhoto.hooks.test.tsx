import { render, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePersonPhoto, usePhoto, usePhotos } from "../query/usePhoto";

const first = "/corehr/employees/people/FIRST/photo?v=1";
const second = "/corehr/employees/people/SECOND/photo?v=2";

function photoResponse() {
  return new Response(new Blob(["photo"], { type: "image/webp" }));
}

const avatarsPath = "/api/corehr/employees/people/photos/avatars";

/** The batch as the server answers it: whoever is in `people`, by key. */
function avatarsResponse(input: string, people: readonly string[], data: string | null = btoa("photo")) {
  const keys = new URL(input, "http://localhost").searchParams.getAll("keys").filter((key) => people.includes(key));
  return Response.json({ isSuccess: true, data: Object.fromEntries(keys.map((key) => [key, { contentType: "image/webp", data }])) });
}

function provider() {
  const client = new QueryClient();
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("people photos", () => {
  it("shares avatars with lists and remounts, and keeps the original in its own cache entry", async () => {
    const request = vi.fn(async (url: string, _options?: RequestInit) =>
      url.startsWith(avatarsPath) ? avatarsResponse(url, ["FIRST", "SECOND"]) : photoResponse());
    vi.stubGlobal("fetch", request);
    const wrapper = provider();

    const list = renderHook(({ urls }) => usePhotos(urls), { wrapper, initialProps: { urls: [first] } });
    await waitFor(() => expect(list.result.current.has(first)).toBe(true));
    const firstSrc = list.result.current.get(first);
    list.rerender({ urls: [first, second] });
    await waitFor(() => expect(list.result.current.has(second)).toBe(true));
    expect(list.result.current.get(first)).toBe(firstSrc);
    list.unmount();

    const single = renderHook(() => usePhoto(first), { wrapper });
    const original = renderHook(() => usePhoto(first, "original"), { wrapper });
    await waitFor(() => expect(original.result.current).toBeTruthy());
    expect(single.result.current).toBeTruthy();
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      `${avatarsPath}?keys=FIRST`, `${avatarsPath}?keys=SECOND`, `/api${first}`,
    ]);
    expect(request.mock.calls[2]?.[1]?.cache).toBe("no-cache");
  });

  it("asks for a screen's faces in one call and shows them in one update", async () => {
    const people = Array.from({ length: 40 }, (_, i) => `P${i}`);
    const urls = [...people, "NOBODY"].map((key) => `/corehr/employees/people/${key}/photo?v=1`);
    const request = vi.fn(async (url: string) => avatarsResponse(url, people));
    vi.stubGlobal("fetch", request);
    const sizes = new Set<number>();
    const list = renderHook(() => {
      const photos = usePhotos(urls);
      sizes.add(photos.size);
      return photos;
    }, { wrapper: provider() });
    await waitFor(() => expect(list.result.current.size).toBe(40));
    expect(request).toHaveBeenCalledTimes(1);
    expect([...sizes]).toEqual([0, 40]);
  });

  it("loads a photo alone when the batch can't carry it", async () => {
    const request = vi.fn(async (url: string) => url.startsWith(avatarsPath) ? avatarsResponse(url, ["FIRST"], null) : photoResponse());
    vi.stubGlobal("fetch", request);
    const single = renderHook(() => usePhoto(first), { wrapper: provider() });
    await waitFor(() => expect(single.result.current).toBeTruthy());
    expect(request.mock.calls.map(([url]) => url)).toEqual([`${avatarsPath}?keys=FIRST`, `/api${first}&avatar=true`]);
  });

  it("loads a successful address chunk even when the next chunk fails", async () => {
    const ids = Array.from({ length: 126 }, (_, i) => `00000000-0000-0000-0000-${i.toString().padStart(12, "0")}`);
    const request = vi.fn(async (input: string) => {
      const url = new URL(input, "http://localhost");
      if (url.pathname === avatarsPath) return avatarsResponse(input, ["FIRST"]);
      if (url.searchParams.has("ids", ids[125])) return new Response(null, { status: 414 });
      return Response.json({ isSuccess: true, data: { [ids[0]!]: first } });
    });
    vi.stubGlobal("fetch", request);
    // A fixed roster gives each face the hook instance it would have in the crowd.
    const Faces = ({ index }: { index: number }) => <span>{usePersonPhoto(ids[index]) ? "photo" : "initials"}</span>;
    const Wrapper = provider();
    function Crowd() {
      return <Wrapper>{ids.map((id, index) => <Faces key={id} index={index} />)}</Wrapper>;
    }
    const crowd = render(<Crowd />);
    await waitFor(() => expect(crowd.getByText("photo")).toBeTruthy());
    expect(crowd.getAllByText("initials")).toHaveLength(125);
    expect(request).toHaveBeenCalledTimes(3);
  });
});
