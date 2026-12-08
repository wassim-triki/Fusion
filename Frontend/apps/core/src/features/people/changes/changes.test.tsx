import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { PeopleProfileDto, WorkforceChangeDetails, WorkforceChangeDto } from "@repo/api";

const { rights, draft, createJob, coming, approvalTypes } = vi.hoisted(() => ({
  rights: { people: true, lines: true, seeComing: true, propose: false, approve: false, jobs: true, employeeId: "me" },
  draft: vi.fn(),
  createJob: vi.fn(),
  coming: { current: [] as unknown[] },
  approvalTypes: { current: [{ type: "job", required: true }, { type: "leave", required: true }] },
}));

vi.mock("./use-changes", () => ({
  useChangeRights: () => rights,
  useChangeMutations: () => ({
    changeJob: { isLoading: false, mutateAsync: vi.fn() },
    editChange: { isLoading: false, mutateAsync: vi.fn() },
    endEmployment: { isLoading: false, mutateAsync: vi.fn() },
    startEmployment: { isLoading: false, mutateAsync: vi.fn() },
    dottedLine: { isLoading: false, mutateAsync: vi.fn() },
  }),
  useCancelChange: () => ({ isLoading: false, mutateAsync: vi.fn() }),
  useLineEffects: () => ({ data: undefined }),
  useManagerOptions: () => ({ data: [], isLoading: false }),
  useEndEmploymentPreview: () => ({ data: undefined, isLoading: false }),
  useApprovalSettings: () => ({ data: { types: approvalTypes.current, approvers: [{ employeeId: "amira-id", displayName: "Amira Khelifi" }], canManage: false } }),
  useChangeDraft: () => ({ isLoading: false, mutateAsync: draft }),
  useProposeChange: () => ({ isLoading: false, mutateAsync: vi.fn() }),
}));
vi.mock("@/features/catalog/api/use-catalog", () => ({
  useJobs: () => ({ data: [] }),
  useJobMutations: () => ({ create: { isLoading: false, mutateAsync: createJob } }),
  usePlaces: () => ({ data: [] }),
  useCompanyLists: () => ({ data: [
    { id: "change-reasons", values: [{ id: "promo", key: "promotion", label: "Promotion", sortOrder: 0, isRetired: false, usageCount: 0, inUse: false }] },
    { id: "employment-types", values: [{ id: "full", key: "full-time", label: "Full-time", sortOrder: 0, isRetired: false, usageCount: 0, inUse: false }] },
    { id: "leave-types", values: [{ id: "annual", key: "annual-leave", label: "Annual leave", sortOrder: 0, isRetired: false, usageCount: 0, inUse: false }] },
  ] }),
}));
vi.mock("@repo/api/query", async (original) => ({
  ...(await original<typeof import("@repo/api/query")>()),
  useCompanyWorkWeek: () => ({ data: { workingDays: [1, 2, 3, 4, 5] } }),
}));
vi.mock("../api/use-people", () => ({ usePeopleProfile: () => ({ data: { ...person(), comingUp: coming.current } }) }));
vi.mock("@/features/organization/api/use-organization", () => ({ useOrganizationHierarchy: () => ({ data: { roots: [] }, isLoading: false }) }));

import { setWriteLock } from "@repo/ds";
import { ComingUpCard } from "./coming-up";
import { ChangePanel } from "./change-panel";

function person(): PeopleProfileDto {
  return {
    identity: { employeeKey: "HELA", employeeNumber: "CDG-015", displayName: "Hela Ben Amor", firstName: "Hela", lastName: "Ben Amor",
      preferredName: null, workEmail: null, phone: null, employeeId: "hela-id", photoUrl: null },
    employment: { state: "Active", start: "2023-01-01", end: null, employmentType: null },
    work: { orgUnitId: "eng-a", jobTitle: "Cybersecurity Manager", organizationName: "Engineering A Platform", organizationPath: "", location: "Tunis",
      effectiveFrom: "2023-01-01", isHistorical: false },
    primaryManager: { employeeKey: "OMAR", displayName: "Omar Mansour", employeeNumber: "CDG-006" },
    directReportCount: 5,
    directReports: [{ employeeKey: "LEILA", employeeNumber: "CDG-021", displayName: "Leila Baccouche", jobTitle: "Project Manager" }],
    completeness: "Complete", version: 1, viewedDate: "2026-10-27", isAsOf: false, comingUp: [], dottedLineManagers: [],
  };
}

const details = (over: Partial<WorkforceChangeDetails>): WorkforceChangeDetails => ({
  managerFrom: null, managerTo: null, managerChanged: false, unitFromId: null, unitFrom: null, unitToId: null, unitTo: null,
  titleFrom: null, titleTo: null, locationFrom: null, locationTo: null, unitChanged: false, titleChanged: false, locationChanged: false,
  teamOutcome: null, teamCount: 0, teamManager: null, reassigned: null, dottedLinesEnded: null, lastDay: null, isHire: false,
  employmentType: null, isReportingOnly: true, ...over,
});

const move: WorkforceChangeDto = {
  id: "c1", kind: "JobChange", effectiveDate: "2099-12-01", status: "Scheduled", canCancel: true, canEdit: true,
  person: { employeeId: "hela-id", employeeKey: "HELA", displayName: "Hela Ben Amor" },
  createdBy: "Amira Khelifi", createdAt: "2026-10-26T09:00:00Z", note: null,
  details: details({
    managerChanged: true,
    managerFrom: { employeeId: "omar", employeeKey: "OMAR", displayName: "Omar Mansour" },
    managerTo: { employeeId: "amira", employeeKey: "AMIRA", displayName: "Amira Khelifi" },
    teamOutcome: "Stays", teamCount: 5, teamManager: { employeeId: "omar", employeeKey: "OMAR", displayName: "Omar Mansour" },
  }),
};

const leaveNow: WorkforceChangeDto = {
  ...move, id: "l1", kind: "Leave", effectiveDate: "2026-11-02", status: "InEffect", canCancel: false, canEdit: true,
  lastDay: "2099-11-20", back: "2099-11-23",
  details: details({ leaveTypeId: "annual", leaveType: "Annual leave", leaveUntil: "2099-11-20", isReportingOnly: false }),
};

/** Opens the card's ⋯ menu, the way a keyboard does. */
function openMenu() {
  fireEvent.keyDown(screen.getByRole("button", { name: "More" }), { key: "Enter" });
}

describe("people changes", () => {
  it("keeps a change greyed while seeing Fusion as someone (B-220)", () => {
    act(() => setWriteLock("You're seeing Fusion as Hela, so nothing can be changed"));
    render(<ComingUpCard change={leaveNow} canChange onEdit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "More" })).toBeDisabled();
    act(() => setWriteLock(null));
  });

  it("names leave under way by its return, and HR ends it early rather than cancelling it", () => {
    render(<ComingUpCard change={leaveNow} canChange onEdit={vi.fn()} />);
    expect(screen.getByText("Back from annual leave")).toBeInTheDocument();
    openMenu();
    expect(screen.getByRole("menuitem", { name: "End early" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Cancel leave" })).not.toBeInTheDocument();
  });

  it("sends a manager's leave for their report for approval when the company approves leave", () => {
    Object.assign(rights, { people: false, propose: true });
    render(<ChangePanel employeeKey="HELA" kind="leave" onClose={vi.fn()} />);
    expect(screen.getByText("Annual leave")).toBeInTheDocument();
    expect(screen.getByText("Waits for Amira")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send for approval" })).toBeEnabled();
    Object.assign(rights, { people: true, propose: false });
  });

  it("names a coming move from → to, opens its date, and keeps Edit and Cancel under its ⋯ (D-144)", () => {
    render(<ComingUpCard change={move} canChange onEdit={vi.fn()} seeHref="/people/HELA?asOf=2099-12-01" />);
    expect(screen.getByText("Moves to Amira Khelifi's team")).toBeInTheDocument();
    expect(screen.getByText("Omar Mansour")).toBeInTheDocument();
    expect(screen.getByText("Team of 5 stays with Omar Mansour")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See Hela on/ })).toHaveAttribute("href", "/people/HELA?asOf=2099-12-01");
    openMenu();
    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Cancel change" })).toBeInTheDocument();
  });

  it("offers no actions to someone who can't change it", () => {
    render(<ComingUpCard change={move} canChange={false} />);
    expect(screen.queryByRole("button", { name: "More" })).not.toBeInTheDocument();
  });

  it("shows a reporting admin only the line: job facts are absent, not greyed", () => {
    rights.people = false;
    render(<ChangePanel employeeKey="HELA" kind="job" onClose={vi.fn()} />);
    expect(screen.getByText(/^Change manager for /)).toBeInTheDocument();
    expect(screen.queryByText("Job")).not.toBeInTheDocument();
    rights.people = true;
  });
});
