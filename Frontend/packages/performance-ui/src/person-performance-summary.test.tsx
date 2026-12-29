import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { PersonPerformanceSummaryDto } from "@repo/api";
import { PersonPerformanceSummary } from "./person-performance-summary";
import type { RenderSummaryLink } from "./summary-lib";

vi.mock("@repo/api/query", () => ({ useCompanyValues: () => ({ data: [] }) }));

const renderLink: RenderSummaryLink = ({ href, className, children }) => (
  <a href={href} className={className}>
    {children}
  </a>
);

const lane = { startDate: "2027-01-01", endDate: "2027-12-31", measure: null, current: null, lastProgressAt: null, statusSince: null, line: [], grade: null };

const full: PersonPerformanceSummaryDto = {
  employeeId: "nour",
  displayName: "Nour Ben Ali",
  jobTitle: "Learning lead",
  orgUnitName: "Learning",
  stableEmployeeKey: "EMP-1",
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
    overallProgress: 30,
    planHref: "/performance/cycles/c/plans/p",
    startDate: "2027-01-01",
    endDate: "2027-12-31",
    planSince: "2027-02-01T09:00:00Z",
    objectives: [
      { objectiveId: "o1", number: 1, title: "Ship the playbook", alignedTo: "Grow retention", weight: 60, progress: 50, href: "/performance/cycles/c/objectives/o1", status: "AtRisk", ...lane },
      { objectiveId: "o2", number: 2, title: "Learn Spanish", alignedTo: null, weight: 40, progress: null, href: "/performance/cycles/c/objectives/o2", status: null, ...lane },
    ],
  },
  reviews: {
    current: {
      reviewId: "r",
      reviewRoundName: "Mid-year",
      state: "ManagerAssessment",
      dueDate: "2026-10-30",
      selfAssessmentEnabled: true,
      calibrationEnabled: true,
      href: "/performance/reviews/r",
    },
    history: [
      { reviewId: "h2", cycleName: "FY2026", reviewRoundName: "Year-end", finalRatingLabel: "Strong", finalizedAt: "2026-01-20T10:00:00Z", href: "/performance/reviews/h2", reviewerName: "Karim Haddad", acknowledgedAt: null },
      { reviewId: "h1", cycleName: "FY2025", reviewRoundName: "Year-end", finalRatingLabel: "Solid", finalizedAt: "2025-01-20T10:00:00Z", href: "/performance/reviews/h1", reviewerName: "Karim Haddad", acknowledgedAt: null },
    ],
  },
  development: {
    href: "/performance/cycles/c/plans/p#development",
    goals: [
      { title: "Lead a design review", competencyName: "Collaboration", status: "InProgress", targetDate: "2027-03-31" },
      { title: "Present the migration", competencyName: null, status: "Done", targetDate: "2026-09-01" },
    ],
  },
  praise: null,
  feedback: null,
  oneOnOne: null,
  oneOnOneBooking: null,
};

describe("PersonPerformanceSummary", () => {
  it("shows each reported status and never invents one", () => {
    render(<PersonPerformanceSummary state={{ status: "ready", summary: full }} renderLink={renderLink} />);
    expect(within(screen.getByRole("link", { name: /Ship the playbook/ })).getByText("At risk")).toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: /Learn Spanish/ })).queryByText(/track|risk/i)).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "At a glance" })).getByText("1 at risk")).toBeInTheDocument();
  });
});
