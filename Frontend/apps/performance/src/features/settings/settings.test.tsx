import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type CycleSettingsDto, type FusionSettingsSection, type ReviewQuestionDto } from "@repo/api";

const m = vi.hoisted(() => ({
  settings: undefined as CycleSettingsDto | undefined,
  save: vi.fn(),
  saveScale: vi.fn(),
  conflictSaver: null as { actorName: string; at: string; section: string } | null,
  questions: [] as ReviewQuestionDto[],
  archive: vi.fn(),
  remove: vi.fn(),
  reorder: vi.fn(),
  create: vi.fn(),
}));

const LEVELS = [
  { value: 1, label: "Needs improvement", description: null },
  { value: 2, label: "Developing", description: null },
  { value: 3, label: "Effective", description: "Meets what the role expects" },
  { value: 4, label: "Strong", description: null },
  { value: 5, label: "Exceptional", description: null },
];
const VERSIONS = [
  { number: 2, createdAt: "2026-10-20T09:00:00Z", usedBy: [] },
  { number: 1, createdAt: "2025-09-01T09:00:00Z", usedBy: ["FY2026 · Year-end review"] },
];

vi.mock("@repo/api/query", () => ({
  useSettingsConflictSaver: (_module: string, _ids: string[], conflict: boolean) => (conflict ? m.conflictSaver : null),
  useSettingsSections: () => ({ data: undefined, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/features/performance/api/use-performance", () => ({
  useSettings: () => ({ data: m.settings, error: null, refetch: vi.fn() }),
  useRatingScale: () => ({ data: { version: 7, scaleVersion: 2, levels: LEVELS, versions: VERSIONS }, error: null, refetch: vi.fn() }),
}));
vi.mock("@/features/performance/api/use-review-work", () => ({
  useReviewQuestions: () => ({ data: m.questions, error: null, isLoading: false, refetch: vi.fn() }),
  useReviewQuestionCommands: () => ({
    create: { mutateAsync: m.create, isLoading: false },
    update: { mutateAsync: vi.fn(), isLoading: false },
    archive: { mutateAsync: m.archive, isLoading: false },
    remove: { mutateAsync: m.remove, isLoading: false },
    reorder: { mutateAsync: m.reorder, isLoading: false },
  }),
}));
vi.mock("./api", () => ({
  useSaveCycleSettings: () => ({ mutateAsync: m.save }),
  useSaveRatingScale: () => ({ mutateAsync: m.saveScale }),
  useRefreshSettingsSections: () => vi.fn(),
}));

import {
  ReviewsSettings,
} from "./sections/cycle-sections";

const SETTINGS: CycleSettingsDto = {
  version: 3,
  defaultMeasurementMethod: "NumericTarget",
  suggestedObjectiveCountMin: 3,
  suggestedObjectiveCountMax: 6,
  planningDeadlineOffsetDays: 30,
  planAlignmentPolicy: "AtLeastOneConnected",
  defaultSelfAssessmentEnabled: true,
  defaultObjectiveRatingsEnabled: true,
  defaultCalibrationEnabled: false,
  evidenceRetentionMonths: 36,
  aiGoalSuggestionsEnabled: true,
  aiGoalCoachEnabled: true,
  aiReviewDraftsEnabled: true,
  aiCompetencyDraftsEnabled: true,
  defaultOneOnOneCadence: "EveryTwoWeeks",
  selfAssessmentDueDays: 14,
  peerInputDueDays: 14,
  managerAssessmentDueDays: 7,
  acknowledgementReminderDays: 7,
  nineBoxBands: { lowTop: 2, midTop: 3, custom: false },
};

function section(id: string, label: string, access: "view" | "manage"): FusionSettingsSection {
  return { id, label, order: 1, path: `/performance/settings/${id}`, access, lastChange: null };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  m.conflictSaver = null;
});

describe("Reviews", () => {
  it("shows a view-only reader every value as text, with no controls or save bar", () => {
    m.settings = SETTINGS;
    render(<ReviewsSettings section={section("reviews", "Reviews", "view")} />);
    expect(screen.getByText("View only")).toBeTruthy();
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(screen.queryAllByRole("spinbutton")).toHaveLength(0);
    expect(screen.getByText("days after the self-review")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });
});
