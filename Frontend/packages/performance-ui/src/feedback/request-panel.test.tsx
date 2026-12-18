import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type * as Api from "@repo/api";
import type { FeedbackDto, FeedbackRequestDto } from "@repo/api";
import { RequestPanel } from "./request-panel";

const state = vi.hoisted(() => ({ request: null as unknown, mutate: vi.fn() }));

vi.mock("@repo/api", async (original) => ({
  ...(await original<typeof Api>()),
  createPlatformApiClient: () => ({}),
  createConversationsApi: () => ({}),
}));
vi.mock("@repo/api/query", () => ({
  useApiQueryClient: () => ({ setQueryData: vi.fn() }),
  useApiQuery: () => ({ data: state.request, error: null }),
  useApiMutation: () => ({
    mutate: state.mutate,
    isLoading: false,
    error: null,
  }),
}));

function request(
  overrides: Partial<FeedbackRequestDto> = {}
): FeedbackRequestDto {
  return {
    id: "r1",
    version: 1,
    requester: { id: "leila", name: "Leila Baccouche" },
    question: "How did the launch go?",
    subject: null,
    dueDate: "2026-10-01",
    state: "Open",
    requestedAt: "2026-09-20T08:00:00Z",
    closedAt: null,
    closeReason: null,
    overdue: true,
    viewerRole: "Invitee",
    invitees: null,
    answers: null,
    mine: {
      person: { id: "me", name: "Rim" },
      status: "Waiting",
      respondedAt: null,
      declineReason: null,
    },
    myAnswer: null,
    can: { answer: true, decline: true, close: false },
    goal: null,
    ...overrides,
  };
}

const answer = {
  id: "a1",
  author: { id: "rim", name: "Rim" },
  receiver: { id: "leila", name: "Leila Baccouche" },
  visibility: "Shared",
  addressedManager: null,
  subject: null,
  message: "It landed well.",
  requestId: "r1",
  requestQuestion: null,
  sentAt: "2026-10-03T08:00:00Z",
} as FeedbackDto;

beforeEach(() => state.mutate.mockClear());

describe("a feedback request in its panel", () => {
  it("lets the person asked answer in place, without seeing anyone else", () => {
    state.request = request();
    render(<RequestPanel requestId="r1" onClose={vi.fn()} />);
    expect(screen.getByText(/Overdue since/)).toBeTruthy();
    expect(screen.queryByText("Asked")).toBeNull();
    fireEvent.change(screen.getByLabelText(/Your feedback for/), {
      target: { value: "It landed well." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send to Leila" }));
    expect(state.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ message: "It landed well." })
    );
  });

  it("shows the person who asked every invitee and answer, and lets them close it", () => {
    state.request = request({
      viewerRole: "Requester",
      mine: null,
      can: { answer: false, decline: false, close: true },
      invitees: [
        {
          person: { id: "rim", name: "Rim" },
          status: "Answered",
          respondedAt: null,
          declineReason: null,
        },
        {
          person: { id: "khaled", name: "Khaled" },
          status: "Declined",
          respondedAt: null,
          declineReason: "Not close enough",
        },
      ],
      answers: [answer],
    });
    render(<RequestPanel requestId="r1" onClose={vi.fn()} />);
    expect(screen.getByText("It landed well.")).toBeTruthy();
    expect(screen.getByText("Not close enough")).toBeTruthy();
    expect(screen.queryByLabelText(/Your feedback for/)).toBeNull();
    expect(screen.getByRole("button", { name: "Close request" })).toBeTruthy();
  });
});
