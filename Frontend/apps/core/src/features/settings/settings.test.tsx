import { afterEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { EmployeeFieldSettingsDto, FusionSettingsSection } from "@repo/api";

const mocks = vi.hoisted(() => ({
  sections: undefined as FusionSettingsSection[] | undefined,
  fields: undefined as EmployeeFieldSettingsDto | undefined,
}));

vi.mock("@repo/api/query", () => ({
  useSettingsSections: () => ({ data: mocks.sections, isError: false, refetch: vi.fn() }),
  useSettingsConflictSaver: () => null,
}));

vi.mock("@/features/settings/api/use-tenant-settings", () => ({
  useOrganizationSettings: () => ({ data: undefined, error: null }),
  useUpdateOrganizationSettings: () => ({ mutateAsync: vi.fn() }),
  useEmployeeFields: () => ({ data: mocks.fields, error: null, refetch: vi.fn() }),
  useUpdateEmployeeFields: () => ({ mutateAsync: vi.fn(), isLoading: false }),
}));
vi.mock("@repo/auth", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useAuth: () => ({ user: null }),
}));
vi.mock("@/features/people/api/use-people", () => ({
  usePeople: () => ({ data: { items: [] } }),
  usePeopleProfile: () => ({ data: undefined }),
  usePeopleFields: () => ({ data: [] }),
}));

import { CoreSettingsSectionHost } from "./section-host";

const replace = vi.fn();
Object.defineProperty(window, "location", { value: { ...window.location, replace }, writable: true });

afterEach(() => {
  cleanup();
  replace.mockReset();
});

function section(id: string, access: "view" | "manage"): FusionSettingsSection {
  return { id, label: id === "employee-fields" ? "Employee fields" : "Company", order: 1, path: `/core/settings/${id}`, access, lastChange: null };
}

describe("Opening a section", () => {
  it("sends a person who can't view the section to their first allowed one", () => {
    mocks.sections = [section("employee-fields", "view")];
    render(<CoreSettingsSectionHost id="roles" render={() => <p>Roles content</p>} />);
    expect(replace).toHaveBeenCalledWith("/core/settings/employee-fields");
    expect(screen.queryByText("Roles content")).not.toBeInTheDocument();
  });
});
