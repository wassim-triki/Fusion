import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { AlignmentMapNodeDto, TeamYearDto, TeamYearPersonDto } from "@repo/api";
import { goalTree } from "./goals-company";
import { TeamGoals } from "./goals-team";

const nudge = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("../../api/use-workspace", () => ({ useYearCommands: () => ({ nudge: { mutateAsync: nudge, isLoading: false } }) }));
vi.mock("@repo/ds/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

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
  it("shows everyone once under the team's goal: plans to approve oldest first, approved, then one reminder for the rest", async () => {
    const tree = goalTree([node("co", "Company", null, null, "Grow recurring revenue"), node("team", "OrgUnit", "co", "sales", "Sign 12 new accounts"),
      { ...node("g1", "Personal", "team", null, "Call ten clients a week"), ownerEmployeeId: "yasmine", ownerName: "Yasmine Haddad" }], "sales");
    const team: TeamYearDto = {
      cycleId: "c", branches: [], elsewhere: [],
      people: [
        person("amira", "Amira Khelifi", "Approved", "2027-01-08T00:00:00Z", "p1"),
        person("fatma", "Fatma Jaziri", "Submitted", "2027-01-11T00:00:00Z", "p2"),
        person("yasmine", "Yasmine Haddad", "Submitted", "2027-01-09T00:00:00Z", "p3"),
        person("sami", "Sami Ben Ali", "NotStarted", null, null),
        person("ines", "Ines Trabelsi", "Draft", null, null),
      ],
    };
    render(<TeamGoals tree={tree} unitId="sales" cycleId="c" team={team} onOpen={vi.fn()} onOpenCompany={vi.fn()} />);

    expect(screen.getByText("Sign 12 new accounts")).toBeInTheDocument();
    expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual(["2 plans to approve", "1 plan approved", "2 people haven't sent a plan yet"]);
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/cycles/c/plans/p3", "/cycles/c/plans/p2", "/cycles/c/plans/p1"]);
    expect(screen.getByRole("button", { name: /60%\s*Call ten clients a week/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Nudge all 2" }));
    expect(await screen.findByText("All 2 are reminded")).toBeInTheDocument();
    expect(nudge).toHaveBeenCalledWith({ employeeIds: ["ines", "sami"] });
  });
});
