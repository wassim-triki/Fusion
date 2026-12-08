import { describe, expect, it } from "vitest";
import { ApiError } from "../types";
import {
  classifyApiError,
  isRetriableErrorKind,
  UPSTREAM_UNAVAILABLE_CODE,
} from "../error-classification";
import {
  createApiQueryDefaultOptions,
} from "../query/provider";

function apiError(status: number, code: string | null = null): ApiError {
  return new ApiError(status, "", ["boom"], null, null, code);
}

describe("classifyApiError", () => {
  it("classifies auth failures", () => {
    expect(classifyApiError(apiError(401))).toBe("auth");
    expect(classifyApiError(apiError(403))).toBe("auth");
  });

  it("classifies validation/business failures", () => {
    for (const status of [400, 404, 409, 422]) {
      expect(classifyApiError(apiError(status))).toBe("validation");
    }
  });

  it("classifies upstream-unavailable by status and by code", () => {
    for (const status of [502, 503, 504]) {
      expect(classifyApiError(apiError(status))).toBe("upstream-unavailable");
    }
    // A proxy 503 carrying the machine-readable code is upstream-unavailable.
    expect(classifyApiError(apiError(503, UPSTREAM_UNAVAILABLE_CODE))).toBe(
      "upstream-unavailable",
    );
  });

  it("classifies network and abort failures", () => {
    expect(classifyApiError(new TypeError("failed to fetch"))).toBe("network");
    expect(
      classifyApiError(new DOMException("aborted", "AbortError")),
    ).toBe("network");
  });
});

describe("isRetriableErrorKind", () => {
  it("retries only transient classes", () => {
    expect(isRetriableErrorKind("upstream-unavailable")).toBe(true);
    expect(isRetriableErrorKind("network")).toBe(true);
    expect(isRetriableErrorKind("auth")).toBe(false);
    expect(isRetriableErrorKind("validation")).toBe(false);
    expect(isRetriableErrorKind("unexpected")).toBe(false);
  });
});

describe("query retry policy", () => {
  const retry = createApiQueryDefaultOptions().queries?.retry;

  it("is a bounded, error-class-aware function", () => {
    expect(typeof retry).toBe("function");
    const fn = retry as (count: number, error: unknown) => boolean;

    // Transient: retried once, never twice (no storm).
    expect(fn(0, apiError(503))).toBe(true);
    expect(fn(1, apiError(503))).toBe(false);
    expect(fn(0, new TypeError("x"))).toBe(true);

    // Business and auth: never retried.
    expect(fn(0, apiError(400))).toBe(false);
    expect(fn(0, apiError(401))).toBe(false);
    expect(fn(0, apiError(500))).toBe(false);
  });
});
