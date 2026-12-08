import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { BarChart3, BookOpen, BrainCircuit, LayoutDashboard, Users, UserRoundCheck } from "../icons";
import { FusionSidebar } from "./fusion-sidebar";
import type { FusionSidebarProps } from "./types";

let narrow = false;
beforeEach(() => {
  narrow = false;
  window.localStorage.clear();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: narrow && query.includes("max-width"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => vi.unstubAllGlobals());

const modules: FusionSidebarProps["modules"] = [
  {
    key: "core",
    label: "Core HR",
    icon: BrainCircuit,
    href: "/core",
    count: 1,
    items: [
      { label: "Overview", href: "/", icon: LayoutDashboard, exact: true },
      { label: "People", href: "/people", icon: Users },
    ],
  },
  {
    key: "performance",
    label: "Performance",
    icon: BarChart3,
    href: "/performance",
    count: 2,
    items: [
      { label: "Overview", href: "/", icon: LayoutDashboard, exact: true },
      { label: "My Plan", href: "/plan", icon: UserRoundCheck },
      { label: "My Team", href: "/team", icon: Users },
    ],
  },
  { key: "learning", label: "Learning", icon: BookOpen, href: "/learning" },
];

function renderSidebar(props: Partial<FusionSidebarProps> = {}) {
  return render(
    <FusionSidebar
      tenantName="Carthage Digital Group"
      homeCount={3}
      modules={modules}
      currentModuleKey="performance"
      basePath="/performance"
      activePath="/team"
      sectionCounts={{ "/performance": 0, "/performance/plan": 0, "/performance/team": 2 }}
      {...props}
    />,
  );
}

const links = (nav: HTMLElement) => within(nav).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);

describe("FusionSidebar", () => {
  it("one sidebar: Home, then every module as a group with its pages, the other contributors' as one link (D-45)", () => {
    renderSidebar();
    const nav = screen.getByRole("complementary", { name: "Fusion navigation" });
    expect(within(nav).getByText("Carthage Digital Group")).toBeInTheDocument();
    expect(links(nav)).toEqual([
      ["Home3", "/"],
      ["Core HR", "/core"],
      ["Overview", "/core"],
      ["People", "/core/people"],
      ["Performance", "/performance"],
      ["Overview", "/"],
      ["My Plan", "/plan"],
      ["My Team2", "/team"],
      ["Learning", "/learning"],
    ]);
    expect(within(nav).getByRole("link", { name: /My Team/ })).toHaveAttribute("aria-current", "page");
    // Another module's page with the same name is not current.
    expect(within(nav).getAllByRole("link", { name: "Overview" }).map((link) => link.getAttribute("aria-current"))).toEqual([null, null]);
  });

  it("Insights sits under Home for who has it, current on its pages though Core HR serves them (D-88)", () => {
    const { unmount } = renderSidebar();
    expect(screen.queryByRole("link", { name: "Insights" })).toBeNull();
    unmount();
    renderSidebar({ insights: true, currentModuleKey: "core", basePath: "/core", activePath: "/insights/performance" });
    const nav = screen.getByRole("complementary", { name: "Fusion navigation" });
    const insights = within(nav).getByRole("link", { name: "Insights" });
    expect(insights).toHaveAttribute("href", "/core/insights");
    expect(insights).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: /Home/ })).not.toHaveAttribute("aria-current");
  });

  it("offers Settings at the end only when asked", () => {
    const { unmount } = renderSidebar();
    expect(screen.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
    unmount();
    renderSidebar({ showSettings: true });
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
  });
});
