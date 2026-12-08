import { describe, expect, it, vi } from "vitest";
import { createConversationsApi, newClientId } from "../performance-conversations";
import type { ApiClient } from "../types";

function client() {
  const calls = { get: vi.fn(async () => ({})), post: vi.fn(async () => ({})), put: vi.fn(async () => ({})), delete: vi.fn(async () => ({})) };
  return { calls, api: createConversationsApi(calls as unknown as ApiClient) };
}

describe("1:1 contracts", () => {
  it("starts a series and makes a calendar feed link", async () => {
    const { calls, api } = client();
    await api.startOneOnOne({ withEmployeeId: "e1", cadence: null, firstMeetingAt: "2026-10-20T10:00:00Z" });
    await api.createCalendarFeed();
    expect(calls.post).toHaveBeenCalledWith("/performance/one-on-ones", {
      withEmployeeId: "e1",
      cadence: null,
      firstMeetingAt: "2026-10-20T10:00:00Z",
    });
    expect(calls.post).toHaveBeenCalledWith("/performance/one-on-ones/calendar-feed", {});
  });
});

describe("feedback, request and praise contracts", () => {
  it("gives feedback with a client id and lists a view", async () => {
    const { calls, api } = client();
    const id = newClientId();
    await api.giveFeedback({ id, receiverEmployeeId: "e2", visibility: "ManagerOnly", message: "Thanks" });
    await api.listFeedback({ view: "team", limit: 20 });
    expect(calls.post).toHaveBeenCalledWith("/performance/feedback", { id, receiverEmployeeId: "e2", visibility: "ManagerOnly", message: "Thanks" });
    expect(calls.get).toHaveBeenCalledWith("/performance/feedback", {
      params: { view: "team", cycleId: undefined, objectiveId: undefined, before: undefined, limit: 20 },
      signal: undefined,
    });
  });
});
