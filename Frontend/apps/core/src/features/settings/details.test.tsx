import { afterEach, beforeEach, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IntlTestProvider } from "@repo/ds/testing";
import type * as ApiReact from "@repo/api/react";
import dsEn from "@repo/ds/messages/en.json";
import { loadCoreMessages } from "@/i18n/messages";
import { DetailsSettings } from "./sections/details";

const mocks = vi.hoisted(() => ({
  save: vi.fn(), error: null as Error | null,
  data: { version: 42, workingDays: [1, 2, 3, 4, 5], country: "TN", assistantAnswers: true },
}));
vi.mock("date-holidays", () => ({
  default: class {
    constructor(private readonly country?: string) {}
    getCountries() { return { TN: "Tunisia", FR: "France" }; }
    getHolidays(year: number) {
      return this.country === "FR" ? [{ date: `${year + 1}-07-14 00:00:00`, name: "Fête nationale", type: "public" }] : [];
    }
  },
}));
vi.mock("@repo/api/query", () => ({
  useTenantSummary: () => ({ data: { name: "Carthage", timeZone: "Africa/Tunis" }, error: null }),
  useSettingsConflictSaver: () => null,
}));
vi.mock("@repo/api/react", async (original) => ({ ...await original<typeof ApiReact>(), useFusionViewer: () => ({ viewer: null }) }));
vi.mock("./api/use-tenant-settings", () => ({
  useOrganizationSettings: () => ({ data: mocks.data, error: mocks.error, refetch: vi.fn() }),
  useUpdateOrganizationSettings: () => ({ mutateAsync: mocks.save }),
}));
const en = await loadCoreMessages("en");
function show(access: "view" | "manage" = "manage") {
  return render(<IntlTestProvider messages={{ ...dsEn, ...en }}><DetailsSettings section={{ id: "details", label: "Details", path: "/core/settings/details", order: 2, access, lastChange: null }} /></IntlTestProvider>);
}
beforeEach(() => { mocks.save.mockReset(); mocks.error = null; });
afterEach(cleanup);
it("saves the country by itself and shows its next public holidays (B-697)", async () => {
  const user = userEvent.setup(); show();
  await user.click(await screen.findByRole("combobox", { name: "Country" }));
  await user.click(screen.getByRole("option", { name: "France" }));
  expect((await screen.findAllByText("Fête nationale")).length).toBeGreaterThan(0);
  await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ expectedVersion: 42, workingDays: [1, 2, 3, 4, 5], country: "FR", assistantAnswers: true }), { timeout: 2000 });
});
it("saves Ask Fusion's switch by itself with the rest of the details (B-147)", async () => {
  const user = userEvent.setup(); show();
  expect(screen.getByText(/only what they need from Fusion go to the AI provider/)).toBeInTheDocument();
  await user.click(screen.getByRole("switch", { name: /^Answers questions with AI/ }));
  expect(screen.getByText("Ask Fusion still finds people and pages. Nothing goes to the AI provider.")).toBeInTheDocument();
  await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ expectedVersion: 42, workingDays: [1, 2, 3, 4, 5], country: "TN", assistantAnswers: false }), { timeout: 2000 });
});
it("renders a view-only work week without editing controls", () => {
  show("view"); expect(screen.getByText("Mon–Fri")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Monday" })).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Common work weeks" })).toBeNull();
});
