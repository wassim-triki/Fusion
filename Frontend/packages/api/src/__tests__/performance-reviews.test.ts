import { describe, expect, it, vi } from "vitest";
import { createReviewsApi } from "../performance-reviews";
import { createPerformanceApi } from "../performance";
import type { ApiClient } from "../types";

function client() {
  const calls = { get: vi.fn(async () => ({})), post: vi.fn(async () => ({})), put: vi.fn(async () => ({})), delete: vi.fn(async () => ({})) };
  return { calls, api: createReviewsApi(calls as unknown as ApiClient), performance: createPerformanceApi(calls as unknown as ApiClient) };
}

describe("schedule, release and peer input", () => {

  it("reads the review's year and acts on it: take back, nudge, talk it over, comment", async () => {
    const { calls, api } = client();
    await api.getYear("v1");
    await api.takeBack("v1");
    await api.nudge("v1", "peers");
    await api.talkItOver("v1");
    await api.commentOnAcknowledgement("v1", "Thanks");
    expect(calls.get).toHaveBeenCalledWith("/performance/reviews/v1/year", { signal: undefined });
    expect(calls.post).toHaveBeenCalledWith("/performance/reviews/v1/self-assessment/take-back", {});
    expect(calls.post).toHaveBeenCalledWith("/performance/reviews/v1/nudge", { who: "peers" });
    expect(calls.post).toHaveBeenCalledWith("/performance/reviews/v1/talk-it-over", {});
    expect(calls.post).toHaveBeenCalledWith("/performance/reviews/v1/acknowledgement-comment", { comment: "Thanks" });
  });
});
