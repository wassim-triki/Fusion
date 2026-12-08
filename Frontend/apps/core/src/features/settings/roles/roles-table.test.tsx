import { afterEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type * as RoleWordsModule from "./role-words";
import type { FusionSettingsSection, RoleAreaDto, RoleDetailDto, RoleSummaryDto } from "@repo/api";

const mocks = vi.hoisted(() => ({ save: vi.fn(), push: vi.fn() }));

type RoleWords = typeof RoleWordsModule;

const grant = (key: string, scope: "Self" | "DirectReports" | "Tenant") => ({ key, scope });
const AREAS: RoleAreaDto[] = [
  {
    id: "job",
    group: "core",
    administratorsOnly: false,
    options: [
      { level: "see", reach: "team", defining: [grant("core.employee.view", "DirectReports")], companions: [] },
      { level: "see", reach: "everyone", defining: [grant("core.employee.view", "Tenant")], companions: [] },
    ],
  },
  {
    id: "reports",
    group: "core",
    administratorsOnly: false,
    options: [{ level: "build", reach: "team", defining: [grant("core.reports.build", "DirectReports")], companions: [] }],
  },
  { id: "roles", group: "company", administratorsOnly: true, options: [{ level: "change", reach: null, defining: [grant("identity.roles.manage", "Tenant")], companions: [] }] },
];
const role = (over: Partial<RoleSummaryDto>): RoleSummaryDto => ({
  id: "managers",
  name: "Managers",
  description: null,
  isBuiltIn: true,
  isAdministrators: false,
  isLocked: false,
  holderKind: "team",
  conditions: [],
  holderCount: 1,
  faces: [{ userId: "u1", employeeId: "e1", name: "Karim Belhadj" }],
  cells: [{ areaId: "job", level: "see", reach: "team" }],
  version: 4,
  updatedAt: null,
  ...over,
});
const MANAGERS = role({});
const ADMINS = role({ id: "admins", name: "Administrators", isAdministrators: true, holderKind: "chosen", cells: [], faces: [{ userId: "u2", employeeId: "e2", name: "Nadia Ferjani" }] });
const DETAIL: RoleDetailDto = {
  role: MANAGERS,
  areas: AREAS,
  holders: [{ userId: "u1", employeeId: "e1", name: "Karim Belhadj", email: null, isChosen: false, byRule: true, invited: false }],
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams("role=managers"),
}));
vi.mock("@/features/settings/api/use-core-access", () => ({
  useRoles: () => ({ data: { areas: AREAS, roles: [ADMINS, MANAGERS], lastChange: null }, error: null }),
  useRole: () => ({ data: DETAIL, error: null }),
  useSaveRole: () => ({ mutate: mocks.save, isLoading: false, error: null, reset: vi.fn() }),
  useDeleteRole: () => ({ mutate: vi.fn(), error: null }),
  useCreateRole: () => ({ mutate: vi.fn(), error: null, isLoading: false }),
  useRoleCandidates: () => ({ data: [] }),
}));
vi.mock("./role-words", async (actual) => ({
  ...(await actual<RoleWords>()),
  useRuleValues: () => ({ values: { department: [], job: [], place: [], unit: [] }, names: new Map() }),
}));
vi.mock("@repo/auth", () => ({
  useAuth: () => ({ user: { userId: "me" } }),
  canManageTenantAdministration: () => false,
  startViewAs: vi.fn(),
  PageFailure: () => null,
}));
vi.mock("../../people/components/workforce-ui", () => ({ PersonFace: ({ name }: { name: string }) => <span>{name[0]}</span> }));

import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import { loadCoreMessages } from "@/i18n/messages";
import { RolesSettings } from "./roles-table";

const en = await loadCoreMessages("en");
const SECTION: FusionSettingsSection = { id: "roles", label: "Roles", order: 1, path: "/core/settings/roles", access: "manage", lastChange: null };

afterEach(cleanup);

describe("Roles side by side", () => {
  it("opens a role in the panel, previews an added area in its column, and saves it", () => {
    render(
      <IntlTestProvider locale="en" messages={{ ...dsEn, ...en }}>
        <RolesSettings section={SECTION} />
      </IntlTestProvider>
    );

    // The open panel is modal, so the table behind it is hidden from the accessibility tree.
    const table = screen.getByRole("table", { hidden: true });
    const reports = within(table).getByRole("rowheader", { name: "Reports", hidden: true }).closest("tr")!;
    expect(within(reports).getByText("–")).toBeInTheDocument();
    expect(within(table).getByText("Everything")).toBeInTheDocument();

    const panel = screen.getByRole("complementary", { name: "Managers" });
    expect(within(panel).getByText("Karim Belhadj")).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: "Reports" }));

    expect(within(reports).getByText("Build")).toBeInTheDocument();
    expect(within(panel).getByText("1 change")).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: "Save for 1 person" }));
    expect(mocks.save).toHaveBeenCalledWith(
      expect.objectContaining({
        version: 4,
        input: expect.objectContaining({ holderKind: "team", cells: expect.arrayContaining([{ areaId: "reports", level: "build", reach: "team" }]) }),
      })
    );
  });
});
