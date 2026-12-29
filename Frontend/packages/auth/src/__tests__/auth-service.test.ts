// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ApiClient } from "@repo/api";
import { persistAuth, loadAuth, clearAuth } from "../auth-service";
import { makeStoredAuth } from "./helpers";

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
