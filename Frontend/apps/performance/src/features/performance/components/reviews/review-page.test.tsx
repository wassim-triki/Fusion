import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PerformanceReviewDto, ReviewYearItemDto } from "@repo/api";
import { toast } from "@repo/ds/toast";
import { ReviewPage } from "./review-page";

const m = vi.hoisted(() => ({
  record: null as PerformanceReviewDto | null,
  year: [] as ReviewYearItemDto[],
  picks: [] as { kind: "Goal" | "Question"; id: string; keys: string[] }[],
  look: null as { flag: { kind: string; managerAverage: number; everyoneAverage: number } } | null,
  saveSelf: vi.fn(), submitSelf: vi.fn(), saveManager: vi.fn(), submitManager: vi.fn(), close: vi.fn(),
  addGoal: vi.fn(), acknowledge: vi.fn(), draft: vi.fn(), takeBack: vi.fn(), nudge: vi.fn(), talk: vi.fn(), comment: vi.fn(), change: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useParams: () => ({ reviewId: "review-1" }) }));
vi.mock("@repo/ds/toast", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() } }));
vi.mock("@repo/api/react", () => ({ useRecentRecord: () => undefined }));
vi.mock("../content-unavailable", () => ({ ContentUnavailable: () => <div>Unavailable</div> }));
vi.mock("../conversations/colleague-picker", () => ({ ColleaguePicker: () => null }));
vi.mock("./calibrated-outcome", () => ({ CalibratedOutcome: () => null }));
vi.mock("../../api/use-workspace", () => ({
  RecordCycleScope: ({ children }: React.PropsWithChildren) => children,
  useWorkspaceContext: () => ({ data: { selected: { id: "cycle-1" }, capabilities: { aiReviewDrafts: true } }, isLoading: false, error: null, refetch: vi.fn() }),
}));
vi.mock("../../api/use-reviews", () => ({
  useReview: () => ({ data: m.record, isLoading: false, error: null, refetch: vi.fn() }),
  useReviewAssessmentMutations: () => ({
    saveSelf: { mutateAsync: m.saveSelf, isLoading: false }, submitSelf: { mutateAsync: m.submitSelf, isLoading: false },
    saveManager: { mutateAsync: m.saveManager, isLoading: false }, submitManager: { mutateAsync: m.submitManager, isLoading: false },
    close: { mutateAsync: m.close, isLoading: false },
  }),
}));
vi.mock("../../api/use-conversations", () => ({
  useOneOnOnes: () => ({ data: { withManager: { with: { employeeId: "mariam" }, nextMeetingAt: "2099-04-13T09:00:00Z" } } }),
}));
vi.mock("../../api/use-performance", () => ({
  useMyPlan: () => ({ data: undefined, isLoading: false }),
  useObjectiveProgress: () => ({ data: { history: [
    { id: "p2", recordedAt: "2026-09-20T10:00:00Z", resultingProgress: 71, deltaProgress: 41, contextNote: "Nightly runs are green.", milestoneChanges: [] },
    { id: "p1", recordedAt: "2026-06-10T10:00:00Z", resultingProgress: 30, deltaProgress: 30, contextNote: "The smoke tests run alone.", milestoneChanges: [] },
  ] }, isLoading: false }),
  useDevelopmentPlan: () => ({ data: { version: 5, room: 3, canEdit: true, goals: [] } }),
  useDevelopmentMutations: () => ({ add: { mutateAsync: m.addGoal } }),
}));
vi.mock("../../api/use-review-work", () => ({
  useAcknowledge: () => ({ mutateAsync: m.acknowledge, isLoading: false }),
  useDownloadReviewPdf: () => vi.fn(),
  usePeerCommands: () => ({ change: { mutateAsync: m.change, isLoading: false } }),
  useScheduleCommands: () => ({ moveReview: { mutateAsync: vi.fn(), isLoading: false } }),
  useReviewsApi: () => ({ draft: m.draft }),
  useReviewYear: () => ({ data: m.year, isLoading: false }),
  useReviewYearPicks: () => ({ data: m.picks, isLoading: false }),
  useCalibrationLook: () => ({ data: m.look }),
  useReviewActions: () => ({
    takeBack: { mutateAsync: m.takeBack, isLoading: false }, nudge: { mutateAsync: m.nudge, isLoading: false },
    talkItOver: { mutateAsync: m.talk, isLoading: false }, comment: { mutateAsync: m.comment, isLoading: false },
  }),
}));

const scale = ["Needs improvement", "Developing", "Effective", "Strong", "Exceptional"].map((label, i) => ({ value: i + 1, label, description: null }));
const goal = {
  kind: "Objective" as const, itemId: "g1", title: "Automate the regression suite", description: null, behaviors: [],
  measurement: { method: "NumericTarget", baseline: 20, target: 85, unit: "%", direction: "Increase", milestones: [] } as never,
  hasProgress: true, progress: 71, evidenceCount: 0, evidenceSummary: [], selfReflection: null, selfRating: null, selfComment: null,
  managerAssessment: null, managerRating: null, grade: 0.71, weight: 40, measurementSummary: "20 → 85 %", currentActual: 66,
  selfGrade: null, selfGradeReason: null, managerGrade: null, managerGradeReason: null,
};
const competency = {
  kind: "Competency" as const, itemId: "c1", title: "Systems Thinking", description: "Identifies dependencies", behaviors: [], measurement: null,
  hasProgress: false, progress: null, evidenceCount: 0, evidenceSummary: [], selfReflection: null, selfRating: 4, selfComment: null,
  managerAssessment: null, managerRating: 4,
};
const praiseKey = "praise:aaaabbbbccccddddeeeeffff00001111";

function review(overrides: Partial<PerformanceReviewDto>): PerformanceReviewDto {
  return {
    id: "review-1", reviewRoundId: "round-1", cycleId: "cycle-1", reviewRoundName: "FY2027 year-end", periodStart: "2026-04-25", periodEnd: "2027-04-24",
    subjectDisplayName: "Aicha Bouazizi", reviewerDisplayName: "Mariam Gharbi", state: "SelfAssessment", dueDate: "2099-03-15",
    selfAssessmentEnabled: true, calibrationEnabled: false, canEditSelfAssessment: true, canEditManagerAssessment: false, version: 2,
    ratingScaleVersionId: "s1", ratingScaleVersion: 1, ratingScale: scale,
    selfAssessment: { summary: "", overallRating: null, savedAt: null, submittedAt: null }, managerAssessment: null,
    hasApprovedPlan: true, objectiveRatingsEnabled: false, items: [goal, competency], finalRating: null, finalRatingSource: null, finalizedAt: null, calibration: null,
    lens: "Subject", subjectEmployeeId: "aicha", reviewerEmployeeId: "mariam", subjectJobTitle: "QA Automation Engineer", subjectOrgUnitName: null,
    roundState: "Active", peerInputEnabled: true, questionsEnabled: true, potentialEnabled: false,
    questions: [
      { questionId: "q-keep", audience: "Person", sortOrder: 0, text: "What went well this year?", selfAnswer: null, managerAnswer: null, selfCitations: [], managerCitations: [] },
      { questionId: "q-m", audience: "Manager", sortOrder: 0, text: "What should Aicha keep doing?", selfAnswer: null, managerAnswer: null, selfCitations: [], managerCitations: [] },
    ],
    potential: null, peers: null, acknowledgement: null,
    schedule: { selfAssessmentDue: "2099-03-15", peerInputDue: null, managerAssessmentDue: "2099-03-29", daysLate: 0, selfOverridden: false, managerOverridden: false, nextReminder: null, remindersSent: [] },
    year: null, activity: [], closeReason: null, canAcknowledge: false, canDownloadPdf: false, canChangePeers: false, canTakeBack: false, talkItOverAt: null,
    canMoveDueDate: false, canClose: false, ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  m.look = null;
  m.picks = [];
  m.year = [{ number: 1, key: praiseKey, kind: "praise", at: "2026-10-05T10:00:00Z", who: "Salah Ben Hassine", title: null, body: "The incident drill was the best we have run.", path: null, private: false }];
  for (const fn of [m.saveSelf, m.submitSelf, m.saveManager, m.submitManager]) fn.mockResolvedValue({ id: "review-1", state: "ManagerAssessment", dueDate: null, version: 3 });
});

describe("Writing a review beside the year (H3)", () => {
  it("a self-review starts closed, opens on a goal with what the year says beside it, drafts from what she ticks and sends when done (B-764)", async () => {
    m.record = review({});
    m.picks = [{ kind: "Goal", id: goal.itemId, keys: [praiseKey] }, { kind: "Question", id: "q-keep", keys: [] }];
    m.draft.mockResolvedValue({ outcome: "Drafted", sentences: [{ text: "I ran the incident drill.", sources: [{ kind: "praise", key: praiseKey, label: "", path: null, subjectVisible: true, excerpt: "" }] }], sourceCount: 1, privateSentenceCount: 0, sourceKinds: [] });
    const page = render(<ReviewPage />);
    expect(screen.getByRole("heading", { name: "Your self-review" })).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: goal.title }));
    expect(m.draft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /The incident drill/ }));
    fireEvent.click(screen.getByRole("button", { name: "Draft from this" }));
    await waitFor(() => expect(m.draft).toHaveBeenCalledWith("review-1", "Goal", goal.itemId, [praiseKey]));
    await waitFor(() => expect(m.saveSelf).toHaveBeenCalledWith(expect.objectContaining({
      items: expect.arrayContaining([expect.objectContaining({ itemId: goal.itemId, reflection: "I ran the incident drill." })]),
    })));
    fireEvent.click(screen.getByRole("button", { name: "Change grade" }));
    expect((screen.getByRole("spinbutton", { name: "Grade" }) as HTMLInputElement).value).toBe("71");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.change(screen.getByRole("textbox", { name: "What went well this year?" }), { target: { value: "The release train." } });
    fireEvent.click(screen.getByRole("radio", { name: "Strong" }));
    fireEvent.click(screen.getByRole("button", { name: /Send to Mariam/ }));
    await waitFor(() => expect(m.submitSelf).toHaveBeenCalledWith(expect.objectContaining({ overallRating: 4 })));
    // Saving said nothing of its own on the way: the one message is that it went (B-835).
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("Mariam"));
    // Sent with that row still open: the page she lands on shows its words.
    m.record = review({ canEditSelfAssessment: false, selfAssessment: { summary: "", overallRating: 4, savedAt: null, submittedAt: "2099-03-10T10:00:00Z" } });
    page.rerender(<ReviewPage />);
    expect(screen.getByText("The release train.", { ignore: "textarea" })).toBeTruthy();
  // The longest journey here: past the default 5 s on a loaded machine.
  }, 20_000);

  it("a failed save offers Retry, and leaving right after a change still saves it (B-835)", async () => {
    m.record = review({});
    m.saveSelf.mockRejectedValueOnce(new Error("Couldn't reach Fusion"));
    const page = render(<ReviewPage />);
    fireEvent.click(screen.getByRole("radio", { name: "Strong" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't reach Fusion", expect.objectContaining({ duration: Infinity })));
    vi.mocked(toast.error).mock.calls[0]![1]!.action!.onClick();
    await waitFor(() => expect(m.saveSelf).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("radio", { name: "Effective" }));
    page.unmount();
    await waitFor(() => expect(m.saveSelf).toHaveBeenCalledTimes(3));
  });

  it("a sent self-review reads back and can be taken back until the manager sends theirs", async () => {
    m.record = review({ state: "ManagerAssessment", canEditSelfAssessment: false, canTakeBack: true,
      selfAssessment: { summary: "", overallRating: 4, savedAt: null, submittedAt: "2099-03-10T10:00:00Z" } });
    m.takeBack.mockResolvedValue({ id: "review-1", state: "SelfAssessment", dueDate: null, version: 4 });
    render(<ReviewPage />);
    expect(screen.getByRole("heading", { name: "Mariam has your self-review" })).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Take it back" }));
    await waitFor(() => expect(m.takeBack).toHaveBeenCalled());
  });

  it("the manager's review waits on the self-review with a reminder, and his colleagues' faces carry their own (D-60)", async () => {
    m.record = review({ lens: "Reviewer", canEditSelfAssessment: false, canEditManagerAssessment: true,
      peers: { nominatedAt: null, questions: [], people: [
        { employeeId: "leila", displayName: "Leila Ben Salah", source: "Fusion", requestId: "p1", state: "Open", declineNote: null, respondedAt: null, answers: [] },
        { employeeId: "rim", displayName: "Rim Mahjoub", source: "Fusion", requestId: "p2", state: "Answered", declineNote: null, respondedAt: null, answers: [] },
      ] } });
    m.nudge.mockResolvedValue({ nudged: 1 });
    render(<ReviewPage />);
    expect(screen.getByText("Waiting on Aicha's self-review")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Submit review" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remind Aicha" }));
    await waitFor(() => expect(m.nudge).toHaveBeenCalledWith("self"));
    fireEvent.click(screen.getByRole("button", { name: "Remind Leila" }));
    await waitFor(() => expect(m.nudge).toHaveBeenCalledWith("peers"));
  });

  it("the manager's review reads her words, drafts his answer from what he ticks of her year and submits (B-764)", async () => {
    m.record = review({ lens: "Reviewer", state: "ManagerAssessment", canEditSelfAssessment: false, canEditManagerAssessment: true,
      selfAssessment: { summary: "", overallRating: 4, savedAt: null, submittedAt: "2099-03-10T10:00:00Z" },
      items: [{ ...goal, selfReflection: "I automated most of the suite." }, competency],
      questions: [
        { questionId: "q-keep", audience: "Person", sortOrder: 0, text: "What went well this year?", selfAnswer: "The release train.", managerAnswer: null, selfCitations: [], managerCitations: [] },
        { questionId: "q-m", audience: "Manager", sortOrder: 0, text: "What should Aicha keep doing?", selfAnswer: null, managerAnswer: null, selfCitations: [], managerCitations: [] },
      ] });
    m.picks = [{ kind: "Question", id: "q-m", keys: [praiseKey] }];
    m.draft.mockResolvedValue({ outcome: "Drafted", sentences: [{ text: "Keep running the drills.", sources: [{ kind: "praise", key: praiseKey, label: "", path: null, subjectVisible: true, excerpt: "" }] }], sourceCount: 1, privateSentenceCount: 0, sourceKinds: [] });
    // Before sending, he learns calibration will look at this one and why (D-185).
    m.look = { flag: { kind: "ratesHigh", managerAverage: 4.4, everyoneAverage: 3.6 } };
    render(<ReviewPage />);
    expect(screen.getByText("I automated most of the suite.")).toBeTruthy();
    expect(screen.getByText("The release train.")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "What should Aicha keep doing?" }));
    expect(m.draft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /The incident drill/ }));
    fireEvent.click(screen.getByRole("button", { name: "Draft from this" }));
    await waitFor(() => expect(m.draft).toHaveBeenCalledWith("review-1", "Question", "q-m", [praiseKey]));
    await waitFor(() => expect(m.saveManager).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("radio", { name: "Strong" }));
    expect(screen.getByText("you rate higher than most managers, 4.4 against 3.6")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
    await waitFor(() => expect(m.submitManager).toHaveBeenCalledWith(expect.objectContaining({ overallRating: 4 })));
  });
});

describe("Results, read like a letter (D-73)", () => {
  it("leads with the overall rating, reads a peer's words, and is acknowledged or talked over in place", async () => {
    m.record = review({ state: "Finalized", canEditSelfAssessment: false, canAcknowledge: true, finalRating: 4, finalizedAt: "2099-04-09T10:00:00Z",
      selfAssessment: { summary: "", overallRating: 4, savedAt: null, submittedAt: "2099-03-10T10:00:00Z" },
      managerAssessment: { summary: "", overallRating: 4, savedAt: null, submittedAt: "2099-03-20T10:00:00Z" },
      questions: [{ questionId: "q-m", audience: "Manager", sortOrder: 0, text: "What you should keep doing", selfAnswer: null, managerAnswer: "You ran the best incident drill the team has had.", selfCitations: [], managerCitations: [] },
        { questionId: "q-g", audience: "Manager", sortOrder: 1, text: "Where would you like to see them grow?", selfAnswer: null, managerAnswer: "Leading a release. You are ready.", selfCitations: [], managerCitations: [] }],
      peers: { nominatedAt: null, questions: ["What should Aicha keep doing?"], people: [
        { employeeId: "leila", displayName: "Leila Ben Salah", source: null, requestId: null, state: null, declineNote: null, respondedAt: null,
          answers: [{ questionId: "pq", question: "What should Aicha keep doing?", text: "Calm in release week." }] },
      ] } });
    m.talk.mockResolvedValue({ meetingId: "m1", at: "2099-04-13T09:00:00Z" });
    m.acknowledge.mockResolvedValue({ at: "2099-04-12T10:00:00Z", comment: null });
    render(<ReviewPage />);
    expect(screen.getByRole("heading", { name: "FY2027 year-end" })).toBeTruthy();
    expect(screen.getAllByText("Strong").length).toBeGreaterThan(0);
    expect(screen.getByText("You ran the best incident drill the team has had.")).toBeTruthy();
    expect(screen.getByText("“Calm in release week.”")).toBeTruthy();
    // Her year opens on her best step, and a face on the line gives that person's words.
    expect(screen.getByText("Nightly runs are green.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Salah Ben Hassine/ }));
    expect(screen.getByText("The incident drill was the best we have run.")).toBeTruthy();
    m.addGoal.mockResolvedValue({ version: 6, room: 2, canEdit: true, goals: [{ title: "Leading a release" }] });
    fireEvent.click(screen.getByRole("button", { name: "Make it a goal" }));
    await waitFor(() => expect(m.addGoal).toHaveBeenCalledWith(expect.objectContaining({ expectedVersion: 5, title: "Leading a release" })));
    expect(await screen.findByText("In your growth goals")).toBeTruthy();
    expect(toast.success).toHaveBeenCalledWith("Added to your growth goals");
    fireEvent.click(screen.getByRole("button", { name: "Talk about this review" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("agenda of your next 1:1")));
    expect(m.talk).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Acknowledge" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("knows you've read it")));
    expect(m.acknowledge).toHaveBeenCalledWith(null);
  });
});
