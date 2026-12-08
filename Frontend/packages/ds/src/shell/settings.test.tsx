import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { FusionSidebar } from "./fusion-sidebar";
import { LastChange, SettingsPage, SettingsSaveBar } from "./settings";
import type { FusionSidebarProps, FusionSidebarSettings } from "./types";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

const settings: FusionSidebarSettings = {
  groups: [
    {
      key: "you",
      // As @repo/api serves them: message keys, which the sidebar shows in the person's language.
      label: "settings.you",
      status: "ready",
      sections: [
        { id: "preferences", label: "settings.preferences", path: "/settings", access: "manage" },
        { id: "notifications", label: "settings.notifications", path: "/settings/notifications", access: "manage" },
      ],
    },
    {
      key: "core",
      label: "Core HR",
      status: "ready",
      viewOnly: true,
      sections: [
        { id: "employee-fields", label: "Employee fields", path: "/core/settings/employee-fields", access: "view" },
        // A section the server added before the catalogue knew it: shown as the module named it.
        { id: "payroll-export", label: "Payroll export", path: "/core/settings/payroll-export", access: "view" },
      ],
    },
    { key: "performance", label: "Performance", status: "error", sections: [], retry: vi.fn() },
  ],
};

function renderSettings(props: Partial<FusionSidebarProps> = {}) {
  return render(
    <FusionSidebar
      mode="settings"
      showSettings
      settings={settings}
      tenantName="Carthage Digital Group"
      modules={[{ key: "core", label: "Core HR", href: "/core" }]}
      currentModuleKey="core"
      basePath="/core"
      activePath="/settings/employee-fields"
      {...props}
    />,
  );
}

describe("FusionSidebar's Settings group (B-605)", () => {
  it("lists Settings' groups under the modules, in order, the modules still there", () => {
    renderSettings();
    const nav = screen.getByRole("complementary", { name: "Fusion navigation" });
    expect(within(nav).getAllByRole("group").map((group) => group.getAttribute("aria-label"))).toEqual([
      "You",
      "Core HR, view only",
      "Performance",
    ]);
    expect(within(nav).getByRole("link", { name: /^Home/ })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
    expect(within(nav).queryByRole("link", { name: /^Back to/ })).not.toBeInTheDocument();
  });

  it("marks the open section, links within the app by path and across apps by document", () => {
    renderSettings();
    const fields = screen.getByRole("link", { name: "Fields" });
    expect(fields).toHaveAttribute("aria-current", "page");
    expect(fields).toHaveAttribute("href", "/settings/employee-fields");
    expect(screen.getByRole("link", { name: "Preferences" })).toHaveAttribute("href", "/settings");
  });
});

describe("Settings page parts", () => {
  it("names who changed the section last, or when it was set up", () => {
    const now = new Date("2026-10-24T10:00:00Z");
    const { rerender } = render(
      <LastChange change={{ actorName: "Amira Khelifi", at: "2026-09-01T09:00:00Z" }} now={now} />,
    );
    expect(screen.getByText(/changed it/)).toHaveTextContent("Amira changed it");
    expect(screen.getByText(/1 Sept?/)).toBeInTheDocument();
    rerender(<LastChange setUpAt="2026-10-20T09:00:00Z" now={now} />);
    expect(screen.getByText(/Set up on 20 Oct 2026/)).toBeInTheDocument();
  });

  it("marks a view-only page and renders the title before values load", () => {
    const { rerender } = render(<SettingsPage title="Employee fields" viewOnly>rows</SettingsPage>);
    expect(screen.getByRole("heading", { level: 1, name: "Employee fields" })).toBeInTheDocument();
    expect(screen.getByText("View only")).toBeInTheDocument();
    rerender(<SettingsPage title="Rating scale" loading>rows</SettingsPage>);
    expect(screen.getByRole("heading", { name: "Rating scale" })).toBeInTheDocument();
    expect(screen.getByLabelText("Loading settings")).toBeInTheDocument();
    expect(screen.queryByText("rows")).not.toBeInTheDocument();
  });
});

describe("SettingsSaveBar", () => {
  const handlers = { onDiscard: vi.fn(), onSave: vi.fn(), onReload: vi.fn() };

  it("counts the changes, names the consequence and offers Discard and Save", () => {
    render(
      <SettingsSaveBar
        changes={1}
        consequence="New review rounds give managers 10 days. Rounds already created keep their dates."
        {...handlers}
      />,
    );
    expect(screen.getByText("1 change")).toBeInTheDocument();
    expect(screen.getByText(/New review rounds give managers 10 days/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(handlers.onDiscard).toHaveBeenCalled();
    expect(handlers.onSave).toHaveBeenCalled();
  });

  it("names who saved first and offers Reload instead", () => {
    render(
      <SettingsSaveBar
        changes={1}
        conflict={{ actorName: "Amira Khelifi", section: "Reviews", at: new Date(Date.now() - 60_000).toISOString() }}
        {...handlers}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Amira Khelifi saved Reviews 1 min ago.");
    expect(screen.getByRole("alert")).toHaveTextContent("Reload to see their version; your change is lost.");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(handlers.onReload).toHaveBeenCalled();
  });
});
