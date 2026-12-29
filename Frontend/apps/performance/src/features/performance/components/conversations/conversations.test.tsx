import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PraiseDto } from "@repo/api";
import { FeedbackComposer } from "./composers";
import { PraiseDrawer } from "./drawers";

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
vi.mock("@repo/performance-ui", async (original) => ({ ...(await original<object>()), RequestPanel: () => null }));
vi.mock("@repo/ds/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../../api/use-conversations", () => ({
  useOneOnOnes: () => ({ data: { reports: [{ with: { employeeId: "x" } }], startWithReports: [], withManager: null } }),
  useOneOnOne: () => ({ data: undefined }),
  useOneOnOneCommands: () => ({ addAgendaItem: { mutateAsync: vi.fn(), isLoading: false } }),
  useFeedbackSummary: () => ({ data: state.summary }),
  useFeedbackList: () => ({ data: { items: state.feedback, next: null }, isLoading: false, error: null, refetch: vi.fn() }),
  useFeedbackItem: () => ({ data: state.feedback[0], error: null }),
  useFeedbackRequests: () => ({ data: state.requests, error: null, refetch: vi.fn() }),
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
