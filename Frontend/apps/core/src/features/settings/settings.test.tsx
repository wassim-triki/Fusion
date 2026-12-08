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
vi.mock("@/features/people/api/use-people", () => ({
  usePeople: () => ({ data: { items: [] } }),
  usePeopleProfile: () => ({ data: undefined }),
  usePeopleFields: () => ({ data: [] }),
}));

import { CoreSettingsSectionHost } from "./section-host";
import { EmployeeFieldsSettings } from "./sections/employee-fields";

const replace = vi.fn();
Object.defineProperty(window, "location", { value: { ...window.location, replace }, writable: true });

afterEach(() => {
  cleanup();
  replace.mockReset();
});

function section(id: string, access: "view" | "manage"): FusionSettingsSection {
  return { id, label: id === "employee-fields" ? "Employee fields" : "Company", order: 1, path: `/core/settings/${id}`, access, lastChange: null };
}

const FIELDS: EmployeeFieldSettingsDto = {
  version: 3,
  fields: [
    { id: "1", key: "about-me", label: "About me", area: "About", type: "Text", changedBy: "Employee", visible: true, visibleToEmployee: true, visibleToManager: true, required: false, builtIn: true, sortOrder: 10, sourceKey: "about", galleryKey: null },
    { id: "2", key: "phone", label: "Phone", area: "Personal", type: "Phone", changedBy: "Employee", visible: true, visibleToEmployee: true, visibleToManager: false, required: false, builtIn: true, sortOrder: 20, sourceKey: "phone", galleryKey: null },
    { id: "3", key: "job-title", label: "Job", area: "Job", type: "Text", changedBy: "DatedChange", visible: true, visibleToEmployee: true, visibleToManager: true, required: false, builtIn: true, sortOrder: 20, sourceKey: "jobTitle", galleryKey: null },
  ],
  gallery: [{ key: "skills", label: "Skills", description: "Tags", area: "About", type: "Tags", changedBy: "Employee" }],
  recordsToComplete: [],
};

describe("Employee fields", () => {
  it("shows a view-only reader every value as text, with no inputs or save bar", () => {
    mocks.fields = FIELDS;
    render(<EmployeeFieldsSettings section={section("employee-fields", "view")} />);
    expect(screen.getByText("View only")).toBeInTheDocument();
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(screen.getByText("Phone")).toBeInTheDocument();
    expect(screen.getByText("You and HR")).toBeInTheDocument();
    expect(screen.getByText("Change through Make a change, with a date")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("groups fields, exposes audiences, and keeps job facts dated", () => {
    mocks.fields = FIELDS;
    render(<EmployeeFieldsSettings section={section("employee-fields", "manage")} />);
    expect(screen.getAllByRole("heading", { name: "About" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Personal" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Job" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New field" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(screen.getByText("Change through Make a change, with a date")).toBeInTheDocument();
  });
});

describe("Opening a section", () => {
  it("sends a person who can't view the section to their first allowed one", () => {
    mocks.sections = [section("employee-fields", "view")];
    render(<CoreSettingsSectionHost id="roles" render={() => <p>Roles content</p>} />);
    expect(replace).toHaveBeenCalledWith("/core/settings/employee-fields");
    expect(screen.queryByText("Roles content")).not.toBeInTheDocument();
  });

  it("sends someone with no Core HR section to Preferences", () => {
    mocks.sections = [];
    render(<CoreSettingsSectionHost id="company" render={() => <p>Company</p>} />);
    expect(replace).toHaveBeenCalledWith("/settings");
  });
});
