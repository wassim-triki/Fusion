import { afterEach, beforeEach, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import { loadCoreMessages } from "@/i18n/messages";
import { AiSettings } from "./sections/ai";

const PERFORMANCE = {
  version: 7, evidenceRetentionMonths: 36,
  aiGoalSuggestionsEnabled: true, aiGoalCoachEnabled: true, aiReviewDraftsEnabled: true, aiCompetencyDraftsEnabled: true,
};
const mocks = vi.hoisted(() => ({ saveOrg: vi.fn(), savePerformance: vi.fn() }));
vi.mock("@repo/api/query", () => ({
  useSettingsConflictSaver: () => null,
  useSettingsSections: () => ({ data: [{ id: "planning", access: "manage" }] }),
}));
vi.mock("./api/use-tenant-settings", () => ({
  useOrganizationSettings: () => ({ data: { version: 42, workingDays: [1, 2, 3, 4, 5], country: "TN", assistantAnswers: true }, error: null, refetch: vi.fn() }),
  useUpdateOrganizationSettings: () => ({ mutateAsync: mocks.saveOrg }),
}));
vi.mock("./api/use-performance-ai", () => ({
  usePerformanceAiSettings: () => ({ data: PERFORMANCE, error: null, refetch: vi.fn() }),
  useSavePerformanceAi: () => ({ mutateAsync: mocks.savePerformance }),
}));
const en = await loadCoreMessages("en");
function show() {
  return render(<IntlTestProvider messages={{ ...dsEn, ...en }}><AiSettings section={{ id: "ai", label: "AI", path: "/core/settings/ai", order: 11, access: "manage", lastChange: null }} /></IntlTestProvider>);
}
beforeEach(() => { mocks.saveOrg.mockReset(); mocks.savePerformance.mockReset(); });
afterEach(cleanup);

it("saves Ask Fusion's switch with the rest of the company details (B-147)", async () => {
  const user = userEvent.setup(); show();
  await user.click(screen.getByRole("switch", { name: "Ask Fusion" }));
  await waitFor(() => expect(mocks.saveOrg).toHaveBeenCalledWith({ expectedVersion: 42, workingDays: [1, 2, 3, 4, 5], country: "TN", assistantAnswers: false }), { timeout: 2000 });
  expect(mocks.savePerformance).not.toHaveBeenCalled();
});

it("turns the goal coach off by itself, through Performance", async () => {
  const user = userEvent.setup(); show();
  await user.click(screen.getByRole("switch", { name: "Goal coach" }));
  await waitFor(() => expect(mocks.savePerformance).toHaveBeenCalledWith({
    current: PERFORMANCE,
    switches: { aiGoalSuggestionsEnabled: true, aiGoalCoachEnabled: false, aiReviewDraftsEnabled: true, aiCompetencyDraftsEnabled: true },
  }), { timeout: 2000 });
  expect(mocks.saveOrg).not.toHaveBeenCalled();
});
