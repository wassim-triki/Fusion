// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/intl";
import { HomeOpen, arrivalColumns } from "./home-open";

const today = (hour: number, minute: number) => {
  const at = new Date();
  at.setHours(hour, minute, 0, 0);
  return at.toISOString();
};
const person = (
  employeeId: string,
  firstName: string,
  lastActivityAt: string | null
) => ({
  employeeId,
  firstName,
  preferredName: null,
  displayName: firstName,
  lastActivityAt,
});

const mocks = vi.hoisted(() => ({
  summary: { activeAccountCount: 3, invitePendingCount: 93 },
  people: [] as ReturnType<typeof person>[],
  cycles: [] as { name: string; startDate: string }[],
  remind: {
    mutateAsync: vi.fn(),
    isLoading: false,
    data: undefined as { reminded: number; failed: number } | undefined,
    error: null as Error | null,
  },
}));
vi.mock("@repo/api/query", () => ({
  useTenantSummary: () => ({
    data: { name: "Carthage · Fresh", logoUrl: null },
  }),
  useApiQuery: (key: readonly unknown[]) => {
    const name = String(key[1] ?? key[0]);
    if (name === "access-subjects-summary") return { data: mocks.summary };
    if (name === "access-subjects") return { data: { items: mocks.people } };
    return { data: { cycles: mocks.cycles } };
  },
  useApiMutation: () => mocks.remind,
}));
vi.mock("@repo/auth", () => ({
  useAuth: () => ({ user: { moduleEntitlements: ["CoreHR", "Performance"] } }),
  PageFailure: ({ title }: { title: string }) => <div>{title}</div>,
}));

beforeEach(() => {
  mocks.summary = { activeAccountCount: 3, invitePendingCount: 93 };
  mocks.people = [
    person("a", "Amira", today(0, 2)),
    person("b", "Aicha", today(0, 5)),
    person("c", "Tarek", "2020-01-01T09:00:00Z"),
  ];
  mocks.cycles = [{ name: "FY2027", startDate: "2099-12-01" }];
  mocks.remind.data = undefined;
  mocks.remind.error = null;
  mocks.remind.mutateAsync
    .mockReset()
    .mockResolvedValue({ reminded: 93, failed: 0 });
});
afterEach(cleanup);

it("opens on the company with who's in, today's arrivals by name and time, and the year next", () => {
  renderWithIntl(<HomeOpen onClose={vi.fn()} />);
  expect(
    screen.getByRole("heading", { level: 1, name: "Carthage · Fresh is open" })
  ).toBeTruthy();
  expect(screen.getByText("3 people are in.")).toBeTruthy();
  expect(screen.getByText("The other 93 have their invitation.")).toBeTruthy();
  // Only today's sign-ins are on the line; the two close together share a column, labelled by the first.
  expect(screen.getByText(/^Amira · /)).toBeTruthy();
  expect(screen.queryByText(/^Tarek · /)).toBeNull();
  expect(screen.getByText("93 still to come")).toBeTruthy();
  expect(
    screen.getByRole("link", { name: /FY2027 opens/ }).getAttribute("href")
  ).toBe("/performance/year");
});

it("reminds everyone still waiting and says so, and closing hides it", () => {
  const onClose = vi.fn();
  const view = renderWithIntl(<HomeOpen onClose={onClose} />);
  fireEvent.click(screen.getByRole("button", { name: "Remind the 93" }));
  expect(mocks.remind.mutateAsync).toHaveBeenCalledTimes(1);
  mocks.remind.data = { reminded: 93, failed: 0 };
  view.rerender(<HomeOpen onClose={onClose} />);
  expect(screen.getByRole("status").textContent).toBe("93 reminders sent");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalled();
});

it("says everyone is in, with nothing to remind, once no invitation waits", () => {
  mocks.summary = { activeAccountCount: 100, invitePendingCount: 0 };
  renderWithIntl(<HomeOpen onClose={vi.fn()} />);
  expect(screen.getByText("All 100 people are in.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Remind/ })).toBeNull();
});

it("stacks arrivals close in time in one column and starts a new one further on", () => {
  const at = (h: number, m: number) => new Date(2026, 10, 17, h, m);
  const columns = arrivalColumns(
    [
      { key: "b", name: "Mariam", at: at(9, 10) },
      { key: "a", name: "Amira", at: at(9, 2) },
      { key: "c", name: "Tarek", at: at(11, 8) },
    ],
    8,
    18
  );
  expect(columns.map((column) => column.people.map((p) => p.name))).toEqual([
    ["Amira", "Mariam"],
    ["Tarek"],
  ]);
});
