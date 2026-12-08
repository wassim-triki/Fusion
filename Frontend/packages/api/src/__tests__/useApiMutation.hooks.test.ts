// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useApiMutation } from "../react/useApiMutation";

describe("useApiMutation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("mutate triggers the mutation and sets data", async () => {
    const mutationFn = vi.fn(async (name: string) => ({ id: 1, name }));

    const { result } = renderHook(() =>
      useApiMutation<{ id: number; name: string }, string>(mutationFn)
    );

    act(() => {
      result.current.mutate("Test");
    });

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual({ id: 1, name: "Test" });
    expect(result.current.error).toBeNull();
  });

  it("sets error on failure", async () => {
    const mutationFn = vi.fn(async () => {
      throw new Error("Server error");
    });

    const { result } = renderHook(() => useApiMutation(mutationFn));

    act(() => {
      result.current.mutate(undefined as void);
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error!.message).toBe("Server error");
    expect(result.current.data).toBeUndefined();
  });

  it("calls onSuccess callback on success", async () => {
    const onSuccess = vi.fn();
    const mutationFn = vi.fn(async () => "ok");

    const { result } = renderHook(() =>
      useApiMutation(mutationFn, { onSuccess })
    );

    act(() => {
      result.current.mutate(undefined as void);
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(onSuccess).toHaveBeenCalledWith("ok");
  });

  it("ignores stale mutation results when a newer call is in flight", async () => {
    const resolvers: Array<(val: string) => void> = [];
    const mutationFn = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolvers.push(resolve);
        })
    );

    const { result } = renderHook(() =>
      useApiMutation<string, void>(mutationFn)
    );

    // Start two mutations
    act(() => {
      result.current.mutate(undefined as void);
    });
    act(() => {
      result.current.mutate(undefined as void);
    });

    expect(resolvers).toHaveLength(2);

    // Resolve the first (stale) one
    await act(async () => {
      resolvers[0]!("stale");
    });

    // The stale result should be ignored — data remains undefined
    expect(result.current.data).toBeUndefined();

    // Resolve the second (current) one
    await act(async () => {
      resolvers[1]!("fresh");
    });

    expect(result.current.data).toBe("fresh");
  });
});
