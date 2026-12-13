import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FeedbackDto, FeedbackRequestDto, PraiseDto } from "@repo/api";
import { FeedbackComposer } from "./composers";
import { PraiseDrawer } from "./drawers";
import { FeedbackWorkspace } from "./feedback-workspace";
import { RequestRecord } from "./request-record";

const state = vi.hoisted(() => ({
  params: new URLSearchParams(),
  feedback: [] as unknown[],
  requests: { toAnswer: [], mine: [] } as unknown,
  request: null as unknown,
  praiseDetail: null as unknown,
  summary: undefined as unknown,
  give: { mutateAsync: vi.fn(async () => ({})), isLoading: false, error: null },
  givePraise: { mutateAsync: vi.fn(async () => ({ id: "p9" })), isLoading: false, error: null },
  praiseItems: [] as unknown[],
  answer: { mutate: vi.fn(), isLoading: false, error: null },
  decline: { mutate: vi.fn(), isLoading: false, error: null },
  close: { mutate: vi.fn(), isLoading: false, error: null },
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => state.params,
  usePathname: () => "/feedback",
  useRouter: () => ({ replace: state.replace, push: vi.fn() }),
}));
vi.mock("@repo/auth", () => ({ useAuth: () => ({ user: { employeeId: "me", fullName: "Rim Mahjoub" } }) }));
vi.mock("../../api/use-performance", () => ({ usePersonSummary: () => ({ data: undefined, isLoading: false, error: null }) }));
vi.mock("@repo/api/query", () => ({
  useReactToPraise: () => ({ mutate: vi.fn(), isLoading: false }),
  useCompanyValues: () => ({ data: [{ id: "v1", name: "One team" }] }),
  useTenantSummary: () => ({ data: { name: "Carthage" } }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../../api/use-conversations", () => ({
  useOneOnOnes: () => ({ data: { reports: [{ with: { employeeId: "x" } }], startWithReports: [], withManager: null } }),
  useOneOnOne: () => ({ data: undefined }),
  useOneOnOneCommands: () => ({ addAgendaItem: { mutateAsync: vi.fn(), isLoading: false } }),
  useFeedbackSummary: () => ({ data: state.summary }),
  useFeedbackList: () => ({ data: { items: state.feedback, next: null }, isLoading: false, error: null, refetch: vi.fn() }),
  useFeedbackItem: () => ({ data: state.feedback[0], error: null }),
  useFeedbackRequests: () => ({ data: state.requests, error: null, refetch: vi.fn() }),
  useFeedbackRequest: () => ({ data: state.request, error: null, refetch: vi.fn() }),
  useFeedbackRequestCommands: () => ({ answer: state.answer, decline: state.decline, close: state.close }),
  usePraisePage: () => ({ data: { items: state.praiseItems, next: null }, error: null, refetch: vi.fn() }),
  usePraiseItem: () => ({ data: state.praiseDetail, error: null }),
  useDeletePraise: () => ({ mutateAsync: vi.fn(), isLoading: false }),
  useGiveFeedback: () => state.give,
  useAskForFeedback: () => ({ mutateAsync: vi.fn(), isLoading: false, error: null }),
  useGivePraise: () => state.givePraise,
  useNearPeople: () => ({ data: [{ employeeId: "leila", displayName: "Leila Baccouche", jobTitle: null, orgUnitName: null }] }),
  useCompanyValues: () => ({ data: [{ id: "v1", name: "One team" }] }),
  useDirectory: () => ({ data: [], isLoading: false, error: null }),
}));

function feedback(overrides: Partial<FeedbackDto> = {}): FeedbackDto {
  return {
    id: "f1", author: { id: "leila", name: "Leila Baccouche" }, receiver: { id: "me", name: "Rim Mahjoub" }, visibility: "Shared",
    addressedManager: null, subject: null, message: "Your API review comments were specific and kind.", requestId: null,
    requestQuestion: null, sentAt: "2026-10-03T08:00:00Z", ...overrides,
  };
}

function request(overrides: Partial<FeedbackRequestDto> = {}): FeedbackRequestDto {
  return {
    id: "r1", version: 1, requester: { id: "leila", name: "Leila Baccouche" }, question: "How did the launch go?", subject: null,
    dueDate: "2026-10-01", state: "Open", requestedAt: "2026-09-20T08:00:00Z", closedAt: null, closeReason: null, overdue: true,
    viewerRole: "Invitee", invitees: null, answers: null, mine: { person: { id: "me", name: "Rim" }, status: "Waiting", respondedAt: null, declineReason: null },
    myAnswer: null, can: { answer: true, decline: true, close: false }, ...overrides,
  };
}

const praise: PraiseDto = {
  id: "p1", author: { id: "amine", name: "Amine Jaziri" }, recipients: [{ id: "nour", name: "Nour Trabelsi" }], value: { id: "v", name: "Ownership" },
  message: "Zero downtime.", givenAt: "2026-10-17T08:00:00Z", reactions: [], canDelete: false,
};

beforeEach(() => {
  state.params = new URLSearchParams();
  state.feedback = [];
  state.summary = undefined;
  state.give.mutateAsync.mockClear();
  state.givePraise.mutateAsync.mockClear();
  state.praiseItems = [];
  state.requests = { toAnswer: [], mine: [] };
  state.answer.mutate.mockClear();
  state.replace.mockClear();
});

describe("Feedback workspace", () => {
  it("answers a question asked of you in place, with what you got grouped under your own question", () => {
    state.requests = {
      toAnswer: [{ ...request(), myStatus: "Waiting", subject: null, invitees: null, latestAnswer: null, answered: 0, declined: 0, invited: 0 }],
      mine: [{ ...request({ id: "r2", question: "How are the reviews working?", viewerRole: "Requester" }), requester: { id: "me", name: "Rim Mahjoub" }, myStatus: null, answered: 1, declined: 0, invited: 2, invitees: [
        { person: { id: "leila", name: "Leila Baccouche" }, status: "Answered", respondedAt: null, declineReason: null },
        { person: { id: "nour", name: "Nour Trabelsi" }, status: "Waiting", respondedAt: null, declineReason: null },
      ], latestAnswer: null }],
    };
    state.feedback = [feedback({ requestId: "r2", requestQuestion: "How are the reviews working?" })];
    render(<FeedbackWorkspace />);
    expect(screen.getByRole("heading", { name: "To answer" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "What you got" })).toBeTruthy();
    expect(screen.getByText("Nour hasn't answered yet")).toBeTruthy();
    const send = screen.getByRole("button", { name: "Send answer" });
    expect((send as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Your feedback for Leila Baccouche"), { target: { value: "It landed well." } });
    fireEvent.click(send);
    expect(state.answer.mutate).toHaveBeenCalledWith({ feedbackId: expect.any(String), message: "It landed well." });
  });
});

describe("feedback composer", () => {
  it("sends once a person and a message are set, with one id across retries", async () => {
    render(<FeedbackComposer receiver={{ employeeId: "rim", displayName: "Rim Mahjoub", subtitle: null }} onClose={vi.fn()} />);
    const send = screen.getByRole("button", { name: "Send to Rim" });
    expect((send as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Feedback"), { target: { value: "Clear and kind." } });
    fireEvent.click(screen.getByRole("radio", { name: /Manager only/ }));
    expect(screen.getByRole("radio", { name: /Manager only/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(send);
    fireEvent.click(send);
    const calls = state.give.mutateAsync.mock.calls as unknown as [{ id: string; visibility: string }][];
    expect(calls.length).toBeGreaterThan(0);
    expect(new Set(calls.map(([args]) => args.id)).size).toBe(1);
    expect(calls[0]![0].visibility).toBe("ManagerOnly");
  });
});

describe("praise drawer", () => {
  it("offers Delete only to those allowed and says when praise was removed", () => {
    state.praiseDetail = { removed: false, praise };
    const { rerender } = render(<PraiseDrawer praiseId="p1" onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Delete praise" })).toBeNull();
    state.praiseDetail = { removed: false, praise: { ...praise, canDelete: true } };
    rerender(<PraiseDrawer praiseId="p1" onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Delete praise" })).toBeTruthy();
    state.praiseDetail = { removed: true, praise: null };
    rerender(<PraiseDrawer praiseId="p1" onClose={vi.fn()} />);
    expect(screen.getByText("This praise was removed.")).toBeTruthy();
  });
});

describe("request record", () => {
  it("lets an invitee answer an overdue request without seeing anyone else", () => {
    state.request = request();
    render(<RequestRecord requestId="r1" />);
    expect(screen.getByText("Overdue")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /Answers/ })).toBeNull();
    fireEvent.change(screen.getByLabelText(/Your feedback for/), { target: { value: "It landed well." } });
    fireEvent.click(screen.getByRole("button", { name: "Send answer" }));
    expect(state.answer.mutate).toHaveBeenCalledWith(expect.objectContaining({ message: "It landed well." }));
  });

  it("shows the requester every invitee and answer, and hides the composer once closed", () => {
    state.request = request({
      viewerRole: "Requester", mine: null, can: { answer: false, decline: false, close: true },
      invitees: [
        { person: { id: "rim", name: "Rim" }, status: "Answered", respondedAt: null, declineReason: null },
        { person: { id: "khaled", name: "Khaled" }, status: "Declined", respondedAt: null, declineReason: "Not close enough" },
      ],
      answers: [feedback({ id: "a1", message: "It landed well." })],
    });
    render(<RequestRecord requestId="r1" />);
    expect(screen.getByText("It landed well.")).toBeTruthy();
    expect(screen.getByText(/Khaled declined/)).toBeTruthy();
    expect(screen.queryByLabelText(/Your feedback for/)).toBeNull();
    expect(screen.getByRole("button", { name: "Close request" })).toBeTruthy();
  });
});
