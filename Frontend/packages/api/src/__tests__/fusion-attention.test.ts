import { describe, expect, it, vi } from "vitest";
import {
  createFusionAttentionApi,
} from "../fusion-attention";
import type { ApiClient } from "../types";

function fakeClient(): ApiClient & { get: ReturnType<typeof vi.fn>; post: ReturnType<typeof vi.fn> } {
  return {
    get: vi.fn(async () => []),
    post: vi.fn(async () => ({ unreadCount: 0 })),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  } as never;
}

describe("createFusionAttentionApi", () => {
  it("reads a module's work items", async () => {
    const client = fakeClient();
    const signal = new AbortController().signal;
    await createFusionAttentionApi(client).getWork("performance", signal);
    expect(client.get).toHaveBeenCalledWith("/performance/work", { signal });
  });

  it("pages notifications with a cursor and a limit", async () => {
    const client = fakeClient();
    await createFusionAttentionApi(client).getNotifications("performance", { cursor: "abc", limit: 20 });
    expect(client.get).toHaveBeenCalledWith("/performance/notifications", {
      signal: undefined,
      params: { cursor: "abc", limit: 20 },
    });
  });
});
