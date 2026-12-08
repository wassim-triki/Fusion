// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ApiClient } from "@repo/api";
import {
  login,
  refreshToken,
  logout,
  persistAuth,
  loadAuth,
  clearAuth,
} from "../auth-service";
import { makeAuthResponse, makeStoredAuth } from "./helpers";

// ── Mock the API client returned by createPlatformApiClient ──────────

const { mockPost } = vi.hoisted(() => ({
  mockPost: vi.fn(),
}));

vi.mock("@repo/api", async () => {
  const actual = await vi.importActual<typeof import("@repo/api")>("@repo/api");
  return {
    ...actual,
    createPlatformApiClient: () => ({ post: mockPost }) as unknown as ApiClient,
  };
});

beforeEach(() => {
  mockPost.mockReset();
});

// ═════════════════════════════════════════════════════════════════════
// API functions
// ═════════════════════════════════════════════════════════════════════

describe("login", () => {
  it("calls POST /identity/auth/login and returns AuthResponse", async () => {
    const authRes = makeAuthResponse();
    mockPost.mockResolvedValueOnce(authRes);

    const result = await login({
      email: "john@example.com",
      password: "P@ss1",
    });

    expect(mockPost).toHaveBeenCalledWith(
      "/identity/auth/login",
      {
        email: "john@example.com",
        password: "P@ss1",
      },
      { skipAuth: true }
    );
    expect(result.accessToken).toBe("access-token-123");
  });
});

describe("refreshToken", () => {
  it("calls POST /identity/auth/refresh and returns new tokens", async () => {
    const newAuth = makeAuthResponse({
      accessToken: "new-access",
      refreshToken: "new-refresh",
    });
    mockPost.mockResolvedValueOnce(newAuth);

    const result = await refreshToken({ refreshToken: "old-refresh" });

    expect(mockPost).toHaveBeenCalledWith(
      "/identity/auth/refresh",
      { refreshToken: "old-refresh" },
      { skipAuth: true }
    );
    expect(result.accessToken).toBe("new-access");
  });
});

describe("logout", () => {
  it("calls POST /identity/auth/logout with Authorization header", async () => {
    mockPost.mockResolvedValueOnce(undefined);

    await logout("my-token");

    expect(mockPost).toHaveBeenCalledWith(
      "/identity/auth/logout",
      {},
      { skipAuth: true, headers: { Authorization: "Bearer my-token" } }
    );
  });
});

// ═════════════════════════════════════════════════════════════════════
// Token storage
// ═════════════════════════════════════════════════════════════════════

describe("persistAuth / loadAuth / clearAuth", () => {
  it("round-trips stored auth through localStorage", () => {
    const stored = makeStoredAuth();
    persistAuth(stored);

    const loaded = loadAuth();
    expect(loaded).toEqual(stored);
  });

  it("clearAuth removes localStorage entry and cookie", () => {
    persistAuth(makeStoredAuth());
    clearAuth();

    expect(loadAuth()).toBeNull();
    // jsdom processes max-age=0 immediately, so the cookie is gone
    expect(document.cookie).not.toContain("ey_hr_authenticated=true");
  });
});
