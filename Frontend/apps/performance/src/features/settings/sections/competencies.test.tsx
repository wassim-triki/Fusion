import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CompetenciesByJobDto, FusionSettingsSection } from "@repo/api";

const m = vi.hoisted(() => ({
  data: undefined as CompetenciesByJobDto | undefined,
  save: vi.fn(),
  draft: vi.fn(),
  read: vi.fn(),
}));

vi.mock("@/features/performance/api/use-performance", () => ({
  useCompetenciesByJob: () => ({ data: m.data, error: null, isLoading: false, refetch: vi.fn() }),
  useCompetencyExpectationMutations: () => ({
    save: { mutateAsync: m.save, isLoading: false },
    draft: { mutateAsync: m.draft, isLoading: false },
    read: { mutateAsync: m.read, isLoading: false },
  }),
  useCompetencyMutations: () => ({
    create: { mutateAsync: vi.fn() },
    update: { mutateAsync: vi.fn() },
    archive: { mutateAsync: vi.fn(), isLoading: false, error: null },
    remove: { mutateAsync: vi.fn(), isLoading: false, error: null },
  }),
}));
vi.mock("../api", () => ({ useRefreshSettingsSections: () => vi.fn() }));
vi.mock("@repo/api/query", () => ({
  useSettingsConflictSaver: () => null,
  useCompanyValues: () => ({ data: [] }),
  useSettingsSections: () => ({ data: undefined, isError: false, refetch: vi.fn() }),
}));

import { CompetenciesSettings } from "./competencies";

const competency = (id: string, name: string) => ({
  id, name, state: "Active" as const, firstUsedAt: null, version: 1, usedIn: [],
});

function grid(written: { competencyId: string; levelId: string; text: string }[] = []): CompetenciesByJobDto {
  return {
    families: [
      {
        id: "eng", label: "Engineering", people: 3,
        levels: [
          { id: "mid", label: "Mid-level", people: 2, faces: [{ employeeId: "a", displayName: "Aicha Ben Ali", photoUrl: null }] },
          { id: "senior", label: "Senior", people: 1, faces: [] },
        ],
      },
    ],
    competencies: [competency("own", "Ownership"), competency("craft", "Craft")],
    expectations: written.map((item) => ({ ...item, familyId: "eng", source: "Written" as const })),
    canDraft: true,
  };
}

const section = (access: "manage" | "view"): FusionSettingsSection =>
  ({ id: "competencies", module: "performance", access, lastChange: null, setUpAt: null }) as unknown as FusionSettingsSection;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Settings › Competencies by job", () => {
  it("shows the family as one matrix, each level with its people and every competency's words, the empty ones to write", () => {
    m.data = grid([{ competencyId: "own", levelId: "mid", text: "Owns a feature" }, { competencyId: "own", levelId: "senior", text: "Owns a service" }]);
    render(<CompetenciesSettings section={section("manage")} />);

    expect(screen.getByRole("heading", { name: "Engineering, level by level" })).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "Ownership" })).toBeTruthy();
    expect(screen.getByText("Owns a feature")).toBeTruthy();
    expect(screen.getByText("Owns a service")).toBeTruthy();
    expect(screen.getByText("2 people")).toBeTruthy();

    expect(screen.getByRole("rowheader", { name: "Craft" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Craft, Mid-level" })).toBeTruthy();
  });

  it("drafts one empty cell from the jobs and saves it as drafted", async () => {
    m.data = grid([{ competencyId: "own", levelId: "mid", text: "Owns a feature" }]);
    m.draft.mockResolvedValue({ cells: [{ competencyId: "craft", levelId: "mid", text: "Writes tests first" }], fileName: null, of: 0, unread: [] });
    m.save.mockResolvedValue([]);
    render(<CompetenciesSettings section={section("manage")} />);

    fireEvent.click(screen.getByRole("button", { name: "Draft Craft, Mid-level" }));

    await waitFor(() => expect(m.draft).toHaveBeenCalledWith({ familyId: "eng", cell: { competencyId: "craft", levelId: "mid" } }));
    await waitFor(() => expect(m.save).toHaveBeenCalledWith({
      familyId: "eng",
      cells: [{ competencyId: "craft", levelId: "mid", text: "Writes tests first", source: "Drafted" }],
    }));
  });

  it("lets a viewer read without writing, drafting or reading files", () => {
    m.data = grid([{ competencyId: "own", levelId: "mid", text: "Owns a feature" }]);
    render(<CompetenciesSettings section={section("view")} />);

    expect(screen.queryByRole("button", { name: "Draft Craft, Mid-level" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Use your own file" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Craft, Mid-level" })).toBeNull();
    expect(screen.queryByText("Write")).toBeNull();
  });
});
