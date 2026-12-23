import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewsWorkspaceDto } from "@repo/api";
import { ReviewsWorkspace } from "./reviews-workspace";

const state = vi.hoisted(() => ({ data: null as ReviewsWorkspaceDto | null, error: null as Error | null, remind: vi.fn(() => Promise.resolve([])) }));
vi.mock("../../api/use-workspace", () => ({ useSelectedCycleId: () => "cycle-1" }));
vi.mock("../../api/use-review-work", () => ({
  useReviewsWorkspace: () => ({ data: state.data, error: state.error, refetch: vi.fn() }),
  useDownloadReviewPdf: () => vi.fn(),
  useRemindSelfReviews: () => ({ mutateAsync: state.remind, isLoading: false }),
}));
vi.mock("../content-unavailable", () => ({ ContentUnavailable: () => <div>Unavailable</div> }));

function workspace(overrides: Partial<ReviewsWorkspaceDto>): ReviewsWorkspaceDto {
  return {
    cycleId: "cycle-1", cycleName: "FY2027", cycleEnd: "2099-09-30", canAdminister: false, own: null, notIncluded: null, year: null,
    toWrite: [], askedOfYou: [], rounds: [], cycleFacts: null, pastResults: [], sessions: [], ...overrides,
  };
}

const own: NonNullable<ReviewsWorkspaceDto["own"]> = {
  reviewId: "r-aicha", roundId: "round-1", roundName: "Year-end review", state: "SelfAssessment", reviewerName: "Mariam Gharbi", reviewerEmployeeId: "e-mariam",
  periodStart: "2098-10-01", periodEnd: "2099-08-31", dueDate: "2099-09-15", daysLate: 0, selfAssessmentDue: "2099-09-15", managerAssessmentDue: "2099-09-22",
  selfAssessmentEnabled: true, calibrationEnabled: true, selfSubmittedAt: null,
  sections: { objectivesDone: 2, objectives: 2, competenciesDone: 1, competencies: 4, questionsDone: 0, questions: 3 },
  peers: { asked: ["Fares Lachheb", "Khaled Sassi", "Leila Ben Salah"] },
  finalRating: null, finalRatingLabel: null, finalizedAt: null, acknowledgedAt: null,
};

const row = (name: string, overrides: Partial<ReviewsWorkspaceDto["toWrite"][number]> = {}): ReviewsWorkspaceDto["toWrite"][number] => ({
  reviewId: `r-${name}`, subjectEmployeeId: name, subjectDisplayName: name, jobTitle: "Engineer", roundName: "Year-end review", state: "SelfAssessment",
  peerStep: "Asked", peerCount: 3, selfStep: "Writing", selfSubmittedAt: null, peerAnswered: 1, peerTotal: 3, peerDeclined: 0,
  reviewStep: "Waiting", dueDate: "2099-09-15", daysLate: 0, nextAction: "Wait", selfOverallRating: null, selfOverallLabel: null,
  peerNames: [], planProgress: 74, atRisk: 1, feedback: 7, praise: 3,
  managerRating: null, managerPotential: null, finalRating: null, finalPotential: null, calibrationChanged: false,
  managerSavedAt: null, managerDue: "2099-09-22", managerLabel: null, finalLabel: null, ...overrides,
});

beforeEach(() => {
  state.data = null;
  state.error = null;
});

describe("Reviews workspace", () => {

  it("leads an employee's page with their own review, their year, input asked of them and past results", () => {
    state.data = workspace({
      own, year: { planProgress: 74, objectives: 2, feedback: 7, praise: 3, oneOnOnes: 19, goals: [{ objectiveId: "g1", title: "Automate the regression suite", progress: 71, status: "OnTrack" }], writers: [{ employeeId: "e-salah", displayName: "Salah Ben Hassine" }] },
      askedOfYou: [{ requestId: "p1", subjectDisplayName: "Meriem Hamrouni", subjectEmployeeId: "e-meriem", roundName: "Year-end review", questions: 3, dueDate: "2099-09-15", daysLate: 0, state: "Open", respondedAt: null }],
      pastResults: [{ reviewId: "old", cycleName: "FY2026", roundName: "Year-end", finalRating: 4, label: "Exceeds expectations", finalizedAt: "2098-09-28T10:00:00Z", acknowledgedAt: "2098-09-29T10:00:00Z" }],
    });
    render(<ReviewsWorkspace />);
    expect(screen.getByRole("link", { name: /^(Start|Continue)$/ }).getAttribute("href")).toContain("/reviews/r-aicha");
    expect(screen.getByText("Automate the regression suite")).toBeTruthy();
    expect(screen.getByText("Salah wrote to you this year")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Give input" }).getAttribute("href")).toBe("/reviews/peer-requests/p1");
    expect(screen.getByText("Exceeds expectations")).toBeTruthy();
  });

  it("heads a reviewer's page with the next review and their own, and reminds everyone still to send theirs", async () => {
    state.data = workspace({
      own: { ...own, reviewerName: "Amira Khelifi" },
      toWrite: [
        row("Aicha Bouazizi", { state: "ManagerAssessment", selfStep: "Submitted", selfSubmittedAt: "2099-09-08T10:00:00Z", reviewStep: "ReadyToWrite", nextAction: "WriteReview", peerAnswered: 3 }),
        row("Tarek Ayari"),
        row("Salma Mrad"),
      ],
    });
    render(<ReviewsWorkspace />);
    expect(screen.getByText(/^Year-end review, due /)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Write" }).getAttribute("href")).toContain("/reviews/r-Aicha%20Bouazizi");
    expect(screen.getByRole("heading", { name: "Your self-review" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remind all 2" }));
    await waitFor(() => expect(state.remind).toHaveBeenCalledWith(["r-Tarek Ayari", "r-Salma Mrad"]));
  });

  it("shows HR their own review, not the company's (B-838)", () => {
    state.data = workspace({
      canAdminister: true, own,
      sessions: [{ roundId: "round-1", roundName: "Year-end review", toLookAt: 6 }],
      rounds: [{
        roundId: "round-1", name: "Year-end review", state: "Active", launchedAt: "2099-09-01T08:00:00Z", periodStart: "2098-10-01", periodEnd: "2099-08-31",
        people: 142, components: 7, calibrationEnabled: true, selfAssessmentDue: "2099-09-15", peerInputDue: "2099-09-15", managerAssessmentDue: "2099-09-22",
        stages: [
          { stage: "SelfAssessment", done: 88, total: 142, dueDate: "2099-09-15", open: 54, late: 0, declined: 0, readyToWrite: 0 },
          { stage: "PeerInput", done: 214, total: 281, dueDate: "2099-09-15", open: 58, late: 0, declined: 9, readyToWrite: 0 },
          { stage: "ManagerAssessment", done: 11, total: 142, dueDate: "2099-09-22", open: 131, late: 0, declined: 0, readyToWrite: 38 },
          { stage: "Released", done: 0, total: 142, dueDate: null, open: 142, late: 0, declined: 0, readyToWrite: 0 },
        ],
        released: 0, acknowledged: 0, closedAt: null,
      }],
    });
    render(<ReviewsWorkspace />);
    expect(screen.queryByText("54 still open")).toBeNull();
    expect(screen.queryByText("6 ratings to check")).toBeNull();
    expect(screen.getAllByRole("link").some((link) => link.getAttribute("href")?.includes("/reviews/r-aicha"))).toBe(true);
  });
});
