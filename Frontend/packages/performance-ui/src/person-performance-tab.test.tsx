import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PersonPerformanceSummaryDto } from "@repo/api";
import { PersonPerformanceTab } from "./person-performance-tab";
import type { RenderSummaryLink } from "./summary-lib";

const renderLink: RenderSummaryLink = ({ href, className, children }) => (
  <a href={href} className={className}>
    {children}
  </a>
);

const lane = { startDate: "2027-01-01", endDate: "2027-12-31", measure: null, current: null, statusSince: null, grade: null };

const aicha: PersonPerformanceSummaryDto = {
  employeeId: "aicha",
  displayName: "Aicha Bouazizi",
  jobTitle: "QA Automation Engineer",
  orgUnitName: "Engineering",
  stableEmployeeKey: "EMP-7",
  relation: "Manager",
  currentCycle: {
    cycleId: "c",
    grade: null,
    cycleName: "FY2027",
    cycleState: "Active",
    phase: "Execution",
    isParticipant: true,
    planId: "p",
    planStatus: "Approved",
    overallProgress: 38,
    planHref: "/performance/cycles/c/plans/p",
    startDate: "2027-01-01",
    endDate: "2027-12-31",
    planSince: "2027-05-09T09:00:00Z",
    objectives: [
      { objectiveId: "o1", number: 1, title: "Automate the regression suite", alignedTo: null, weight: 40, progress: 34,
        href: "/performance/cycles/c/objectives/o1", status: "AtRisk", lastProgressAt: "2027-10-07T09:00:00Z",
        line: [{ at: "2027-06-01T09:00:00Z", progress: 20 }, { at: "2027-10-07T09:00:00Z", progress: 34 }], ...lane },
      { objectiveId: "o2", number: 2, title: "First release", alignedTo: null, weight: 60, progress: null,
        href: "/performance/cycles/c/objectives/o2", status: null, lastProgressAt: null, line: [], ...lane },
    ],
  },
  reviews: {
    current: null,
    history: [
      { reviewId: "h", cycleName: "FY2026", reviewRoundName: "Year-end", finalRatingLabel: "Strong", finalizedAt: "2027-01-20T10:00:00Z",
        href: "/performance/reviews/h", reviewerName: "Mariam Gharbi", acknowledgedAt: "2027-01-22T10:00:00Z" },
    ],
  },
  development: null,
  praise: {
    items: [{ id: "p1", author: { id: "salah", name: "Salah Mejri" }, recipients: [], value: { id: "v", name: "Ownership" },
      message: "The incident drill was the best we have run.", givenAt: "2027-10-05T08:00:00Z", reactions: [], canDelete: false }],
    total: 9,
    href: "/performance/feedback?tab=praise&employee=aicha",
  },
  feedback: null,
  oneOnOne: null,
  oneOnOneBooking: { slots: ["2027-11-12T09:00:00Z", "2027-11-12T14:30:00Z", "2027-11-13T09:00:00Z"], path: "/one-on-ones/with/aicha/book" },
};

describe("PersonPerformanceTab", () => {
  it("books the first one-on-one at the time picked from those both are free", async () => {
    const onBook = vi.fn().mockResolvedValue(undefined);
    render(<PersonPerformanceTab state={{ status: "ready", summary: aicha }} renderLink={renderLink} onBook={onBook} />);
    expect(screen.getByText("No one-on-ones with Aicha yet")).toBeInTheDocument();
    const times = within(screen.getByRole("group", { name: "Times you're both free" })).getAllByRole("button");
    expect(times).toHaveLength(3);
    await userEvent.click(times[2]!);
    await userEvent.click(screen.getByRole("button", { name: "Book it" }));
    expect(onBook).toHaveBeenCalledWith("/one-on-ones/with/aicha/book", "2027-11-13T09:00:00Z");
  });

  it("opens on where Performance starts when there's nothing the viewer may see", () => {
    render(
      <PersonPerformanceTab state={{ status: "ready", summary: { ...aicha, relation: "Other", currentCycle: null, reviews: null, praise: null, oneOnOneBooking: null } }}
        renderLink={renderLink} />,
    );
    expect(screen.getByText("Performance starts with the first cycle")).toBeInTheDocument();
  });
});
