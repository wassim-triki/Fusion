import { describe, it, expect, vi } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { createElement, type PropsWithChildren } from "react";
import { ApiError } from "../types";
import {
  ApiQueryProvider,
  createApiQueryClient,
  createApiQueryDefaultOptions,
  useApiMutation,
  useApiQuery,
} from "../query";

function createWrapper() {
  const client = createApiQueryClient();

  return {
    client,
    wrapper: ({ children }: PropsWithChildren) =>
      createElement(ApiQueryProvider, { client }, children),
  };
}

describe("query layer", () => {
  it("uses conservative default query and mutation behavior", () => {
    const defaults = createApiQueryDefaultOptions();
    const queryRetry = defaults.queries?.retry;

    expect(defaults.queries?.refetchOnWindowFocus).toBe(false);
    expect(defaults.mutations?.retry).toBe(false);
    expect(typeof queryRetry).toBe("function");
    const retry = queryRetry as (
      failureCount: number,
      error: unknown
    ) => boolean;

    // Business/validation errors are never retried.
    expect(retry(0, new ApiError(400, "Bad Request", ["invalid"], null))).toBe(
      false
    );
    // A bare 500 is an unexpected application error, not a transient upstream
    // outage: it is NOT retried, so a crashing endpoint is not hammered.
    expect(retry(0, new ApiError(500, "Server Error", ["down"], null))).toBe(
      false
    );
    // An attributed upstream-unavailable (503) is transient: retried once only.
    expect(retry(0, new ApiError(503, "Unavailable", ["down"], null))).toBe(
      true
    );
    expect(retry(1, new ApiError(503, "Unavailable", ["down"], null))).toBe(
      false
    );
  });

  it("invalidates configured query keys after a mutation succeeds", async () => {
    const fetchValue = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce("first")
      .mockResolvedValueOnce("second");
    const mutateValue = vi
      .fn<() => Promise<string>>()
      .mockResolvedValue("done");
    const { wrapper } = createWrapper();

    const queryHook = renderHook(
      () => useApiQuery(["example"], () => fetchValue()),
      { wrapper }
    );

    await waitFor(() => expect(queryHook.result.current.data).toBe("first"));

    const mutationHook = renderHook(
      () =>
        useApiMutation(mutateValue, {
          invalidateQueries: [{ queryKey: ["example"] }],
        }),
      { wrapper }
    );

    await act(async () => {
      await mutationHook.result.current.mutateAsync(undefined as void);
    });

    await waitFor(() => expect(fetchValue).toHaveBeenCalledTimes(2));
    expect(queryHook.result.current.data).toBe("second");
  });
});
