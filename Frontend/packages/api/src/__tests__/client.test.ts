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

// Simulates a response with no body (e.g. DELETE returning 204, or a logout endpoint).
// Content-Length: 0 tells the client there's nothing to parse.
function emptyResponse(status = 204): Response {
  return new Response(null, {
    status,
    statusText: status === 204 ? "No Content" : "",
    headers: new Headers({ "Content-Length": "0" }),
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

    it("POST sends JSON body and returns unwrapped data", async () => {
      const created = { id: 5, title: "New Course" };
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({ data: created, errors: [], isSuccess: true })
      );

      const api = createApiClient({ baseUrl: "/api" });
      const result = await api.post("/training/courses", {
        title: "New Course",
      });

      expect(result).toEqual(created);

      const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(init.method).toBe("POST");
      expect(init.body).toBe(JSON.stringify({ title: "New Course" }));

      const headers = init.headers as Record<string, string>;
      expect(headers["Content-Type"]).toBe("application/json");
    });
  });

  // ── Empty responses ────────────────────────────────────────────
  // The client must return undefined for empty bodies without crashing on JSON.parse.
  // Critically, this early-return only applies to SUCCESSFUL empty responses —
  // a 404 with an empty body must still throw ApiError, not silently return undefined.

  describe("empty responses", () => {
    it("returns undefined for 204 No Content", async () => {
      fetchSpy.mockResolvedValueOnce(emptyResponse(204));

      const api = createApiClient();
      const result = await api.delete("/items/1");

      expect(result).toBeUndefined();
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

    it("omits Authorization when getToken returns null", async () => {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({ data: {}, errors: [], isSuccess: true })
      );

      const api = createApiClient({
        getToken: () => null,
      });
      await api.get("/public");

      const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      const headers = init.headers as Record<string, string>;
      expect(headers["Authorization"]).toBeUndefined();
    });

    it("skips auth when skipAuth option is set", async () => {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({ data: {}, errors: [], isSuccess: true })
      );

      const api = createApiClient({
        getToken: () => "my-jwt-token",
      });
      await api.get("/public", { skipAuth: true });

      const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      const headers = init.headers as Record<string, string>;
      expect(headers["Authorization"]).toBeUndefined();
    });

    it("calls getToken on every request (no stale closure)", async () => {
      // This test proves getToken is called at request time, not config time.
      // If someone refactors to cache the token at createApiClient() time,
      // this test fails — catching a real bug.
      let callCount = 0;
      const getToken = () => {
        callCount++;
        return `token-${callCount}`;
      };

      fetchSpy.mockImplementation(() =>
        Promise.resolve(jsonResponse({ data: {}, errors: [], isSuccess: true }))
      );
      const api = createApiClient({ getToken });

      await api.get("/first");
      await api.get("/second");

      const headers1 = (fetchSpy.mock.calls[0] as [string, RequestInit])[1]
        .headers as Record<string, string>;
      const headers2 = (fetchSpy.mock.calls[1] as [string, RequestInit])[1]
        .headers as Record<string, string>;

      expect(headers1["Authorization"]).toBe("Bearer token-1");
      expect(headers2["Authorization"]).toBe("Bearer token-2");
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

    it.each([null, ""])(
      "omits X-Tenant-Id when getTenantId returns %p",
      async (tenantId) => {
        fetchSpy.mockResolvedValueOnce(
          jsonResponse({ data: {}, errors: [], isSuccess: true })
        );

        const api = createApiClient({
          getTenantId: () => tenantId,
        });
        await api.get("/tenant-scoped");

        const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
        const headers = init.headers as Record<string, string>;
        expect(headers["X-Tenant-Id"]).toBeUndefined();
      }
    );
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

    it("extracts errors from ASP.NET ProblemDetails validation format", async () => {
      // ASP.NET model validation returns errors as Record<string, string[]>,
      // not string[]. The client must flatten them into ApiError.errors.
      fetchSpy.mockResolvedValueOnce(
        jsonResponse(
          {
            type: "https://tools.ietf.org/html/rfc9110#section-15.5.1",
            title: "One or more validation errors occurred.",
            status: 400,
            errors: {
              Email: [
                "The Email field is required.",
                "The Email field is not a valid e-mail address.",
              ],
              Password: ["The Password field is required."],
            },
            traceId: "00-abc-def-00",
          },
          { status: 400, statusText: "Bad Request" }
        )
      );

      const api = createApiClient();
      const err = await api
        .post("/identity/auth/login", { email: "", password: "" })
        .catch((e: unknown) => e);

      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(400);
      expect(apiErr.errors).toEqual([
        "The Email field is required.",
        "The Email field is not a valid e-mail address.",
        "The Password field is required.",
      ]);
      expect(apiErr.message).toBe("The Email field is required.");
    });
  });

  // ── Headers ────────────────────────────────────────────────────
  // Every request automatically gets Accept, X-Correlation-Id, and (if a body
  // is present) Content-Type. Per-request headers override config defaults.

  describe("headers", () => {
    it("sends X-Correlation-Id on every request", async () => {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({ data: {}, errors: [], isSuccess: true })
      );

      const api = createApiClient();
      await api.get("/test");

      const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      const headers = init.headers as Record<string, string>;
      expect(headers["X-Correlation-Id"]).toBeDefined();
      expect(headers["X-Correlation-Id"]).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      );
    });
  });

  // ── Configuration ──────────────────────────────────────────────

  // ── Network & abort errors ─────────────────────────────────────
  // These errors must propagate as-is — NOT wrapped in ApiError.
  // Callers distinguish them with instanceof:
  //   TypeError    → offline / DNS failure (fetch never got a response)
  //   DOMException → request was cancelled via AbortController
  // Wrapping them in ApiError would make it impossible to tell the difference.

  // ── Correlation IDs ────────────────────────────────────────────
  // Each request gets a unique X-Correlation-Id UUID. The backend stamps this
  // on its logs so you can trace a specific request end-to-end. Two concurrent
  // requests must never share the same ID — that would make tracing useless.

  // ── Body handling ─────────────────────────────────────────────
  // POST/PUT/PATCH with no body should behave like GET — no Content-Type header
  // and no body in the fetch call. Sending Content-Type: application/json with
  // no body confuses some servers.

  // ── Query params ──────────────────────────────────────────────

  // ── Non-JSON response types ───────────────────────────────────
  describe("responseType", () => {
    it("responseType 'blob' returns blob without envelope unwrapping", async () => {
      const blobContent = new Blob(["file-content"], {
        type: "application/pdf",
      });
      fetchSpy.mockResolvedValueOnce(
        new Response(blobContent, { status: 200, statusText: "OK" })
      );

      const api = createApiClient();
      const result = await api.get<Blob>("/files/1", {
        responseType: "blob",
      });

      expect(result).toBeInstanceOf(Blob);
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

describe("Performance command failures", () => {
  it("preserves typed envelope details without changing RFC error precedence", async () => {
    fetchSpy.mockResolvedValueOnce(
      jsonResponse(
        {
          isSuccess: false,
          data: null,
          errors: ["Changed"],
          details: { code: "Performance.Stale", kind: "Stale", extra: null },
        },
        { status: 409 }
      )
    );
    const error = await createApiClient()
      .post("/performance/command")
      .catch((error) => error);
    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw error;
    expect(error.code).toBe("Performance.Stale");
    expect(error.failureKind).toBe("Stale");
    expect(
      new ApiError(
        403,
        "Forbidden",
        [],
        null,
        { code: "Legacy", kind: "Forbidden" },
        "RFC.Code"
      ).code
    ).toBe("RFC.Code");
    expect(
      new ApiError(400, "Bad Request", ["Legacy"], null).failureKind
    ).toBeNull();
  });

  it("sends an expected version in DELETE without changing ordinary DELETE calls", async () => {
    fetchSpy.mockResolvedValue(emptyResponse());
    const api = createApiClient();
    await api.delete("/performance/objectives/one", {
      body: { expectedVersion: 27 },
    });
    await api.delete("/ordinary/resource");
    expect(fetchSpy.mock.calls[0]?.[1]).toMatchObject({
      method: "DELETE",
      body: '{"expectedVersion":27}',
    });
    expect(fetchSpy.mock.calls[1]?.[1].body).toBeUndefined();
  });
});
