import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { AlignmentMapNodeDto, TeamYearDto, TeamYearPersonDto } from "@repo/api";
import { goalTree } from "./goals-company";
import { TeamGoals } from "./goals-team";

vi.mock("../../api/use-workspace", () => ({ useYearCommands: () => ({ nudge: { mutateAsync: vi.fn(), isLoading: false } }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const node = (id: string, kind: AlignmentMapNodeDto["kind"], parentId: string | null, orgUnitId: string | null, title = id): AlignmentMapNodeDto => ({
  id, kind, parentId, title, orgUnitName: null, ownerName: "Karim Mansour", isOwn: false, status: null, statusSince: null,
  hasProgress: false, progress: 0, personal: null, measure: null, orgUnitId, line: [], ownerEmployeeId: "karim", measurement: null, people: 4,
});

const person = (id: string, name: string, planStatus: TeamYearPersonDto["planStatus"], since: string | null, planId: string | null): TeamYearPersonDto => ({
  employeeId: id, name, jobTitle: null, stableEmployeeKey: id, photoUrl: null, planStatus, planId, since,
  goals: planId ? [{ weight: 60, progress: 0, status: null, parentObjectiveId: "team" }, { weight: 40, progress: 0, status: null, parentObjectiveId: null }] : [],
  nextOneOnOneAt: null, lastUpdateAt: null, due: null,
});

describe("Goals, the team's tab", () => {
  it("puts the plans waiting on the manager first, the oldest to open, and counts the approved ones", () => {
    const tree = goalTree([node("co", "Company", null, null, "Grow recurring revenue"), node("team", "OrgUnit", "co", "sales", "Sign 12 new accounts")], "sales");
    const team: TeamYearDto = {
      cycleId: "c", branches: [], elsewhere: [],
      people: [
        person("amira", "Amira Khelifi", "Approved", "2027-01-08T00:00:00Z", "p1"),
        person("fatma", "Fatma Jaziri", "Submitted", "2027-01-11T00:00:00Z", "p2"),
        person("yasmine", "Yasmine Haddad", "Submitted", "2027-01-09T00:00:00Z", "p3"),
        person("sami", "Sami Ben Ali", "NotStarted", null, null),
      ],
    };
    render(<TeamGoals tree={tree} unitId="sales" cycleId="c" team={team} onOpen={vi.fn()} onOpenCompany={vi.fn()} />);

    expect(screen.getByRole("link", { name: "Open Yasmine's first" })).toHaveAttribute("href", "/cycles/c/plans/p3");
    expect(screen.getByText("1 of 4")).toBeInTheDocument();
    expect(screen.getByText("Sign 12 new accounts")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Nudge/ })).toBeInTheDocument();
  });
});
