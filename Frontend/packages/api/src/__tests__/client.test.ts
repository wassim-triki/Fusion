import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createApiClient } from "../client";
import { ApiError } from "../types";

// ── Test helpers ─────────────────────────────────────────────────────
// These helpers build fake fetch() responses so we can test the client
// without making real network requests.

// Simulates a standard backend response with a JSON body.
// The backend always wraps responses in { data, errors, isSuccess }.
function jsonResponse(
  body: unknown,
  init?: {
    status?: number;
    statusText?: string;
    headers?: Record<string, string>;
  }
): Response {
  const status = init?.status ?? 200;
  const headers = new Headers({
    "Content-Type": "application/json",
    ...init?.headers,
  });

  return new Response(JSON.stringify(body), {
    status,
    statusText: init?.statusText ?? "OK",
    headers,
  });
}

// ── Setup ────────────────────────────────────────────────────────────
// We replace the global fetch() with a spy before each test so we can
// control what the "server" returns and assert what the client sent.

let fetchSpy: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// ── Tests ────────────────────────────────────────────────────────────

describe("createApiClient", () => {
  // ── Successful requests ────────────────────────────────────────

  describe("successful requests", () => {
    it("GET unwraps ApiResponse envelope and returns data", async () => {
      const courses = [{ id: 1, title: "TypeScript" }];
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({ data: courses, errors: [], isSuccess: true })
      );

      const api = createApiClient({ baseUrl: "/api" });
      const result = await api.get("/training/courses");

      expect(result).toEqual(courses);
      expect(fetchSpy).toHaveBeenCalledOnce();

      // Verify the actual fetch call
      const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url).toBe("/api/training/courses");
      expect(init.method).toBe("GET");
      expect(init.body).toBeUndefined();
    });
  });

  // ── Authorization header ───────────────────────────────────────
  // getToken is called on every request (not cached at client creation time).
  // This matters because tokens expire — stale closure bugs would send old tokens.

  describe("authorization header", () => {
    it("attaches Bearer token from getToken callback", async () => {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({ data: {}, errors: [], isSuccess: true })
      );

      const api = createApiClient({
        getToken: () => "my-jwt-token",
      });
      await api.get("/protected");

      const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      const headers = init.headers as Record<string, string>;
      expect(headers["Authorization"]).toBe("Bearer my-jwt-token");
    });
  });

  describe("tenant header", () => {
    it("attaches X-Tenant-Id from getTenantId callback", async () => {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({ data: {}, errors: [], isSuccess: true })
      );

      const api = createApiClient({
        getTenantId: () => "tenant-123",
      });
      await api.get("/tenant-scoped");

      const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      const headers = init.headers as Record<string, string>;
      expect(headers["X-Tenant-Id"]).toBe("tenant-123");
    });
  });

  // ── Error handling ─────────────────────────────────────────────
  // All API failures must throw ApiError. The backend can signal failure two ways:
  //   1. A non-2xx HTTP status (e.g. 401, 404, 500)
  //   2. HTTP 200 with isSuccess: false (e.g. validation errors)
  // Both must result in ApiError being thrown.

  describe("error handling", () => {
    it("throws ApiError on non-2xx response", async () => {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse(
          { data: null, errors: ["Unauthorized"], isSuccess: false },
          { status: 401, statusText: "Unauthorized" }
        )
      );

      const api = createApiClient();

      const err = await api.get("/protected").catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ApiError);

      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(401);
      expect(apiErr.statusText).toBe("Unauthorized");
      expect(apiErr.errors).toEqual(["Unauthorized"]);
      expect(apiErr.name).toBe("ApiError");
      expect(apiErr.message).toBe("Unauthorized");
    });

    it("throws ApiError when isSuccess is false even on HTTP 200", async () => {
      // The backend can return 200 with isSuccess: false for validation errors.
      // Our client must treat this as a failure.
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({
          data: null,
          errors: ["Validation failed"],
          isSuccess: false,
        })
      );

      const api = createApiClient();

      const err = await api
        .post("/items", { bad: "data" })
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ApiError);

      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(200);
      expect(apiErr.errors).toEqual(["Validation failed"]);
    });
  });

  // ── onAuthError callback ──────────────────────────────────────
  describe("onAuthError", () => {
    it("calls onAuthError on 401 before throwing ApiError", async () => {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse(
          { data: null, errors: ["Unauthorized"], isSuccess: false },
          { status: 401, statusText: "Unauthorized" }
        )
      );

      const onAuthError = vi.fn();
      const api = createApiClient({ onAuthError });

      await expect(api.get("/protected")).rejects.toThrow(ApiError);
      expect(onAuthError).toHaveBeenCalledOnce();
      expect(onAuthError.mock.calls[0]![0]).toBeInstanceOf(ApiError);
      expect(onAuthError.mock.calls[0]![0].status).toBe(401);
    });

    it("fires onAuthError at most once per client instance", async () => {
      const make401 = () =>
        jsonResponse(
          { data: null, errors: ["Unauthorized"], isSuccess: false },
          { status: 401, statusText: "Unauthorized" }
        );

      fetchSpy
        .mockResolvedValueOnce(make401())
        .mockResolvedValueOnce(make401())
        .mockResolvedValueOnce(make401());

      const onAuthError = vi.fn();
      const api = createApiClient({ onAuthError });

      await expect(api.get("/a")).rejects.toThrow(ApiError);
      await expect(api.get("/b")).rejects.toThrow(ApiError);
      await expect(api.get("/c")).rejects.toThrow(ApiError);

      expect(onAuthError).toHaveBeenCalledOnce();
    });
  });
});
