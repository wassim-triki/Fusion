import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { WorkforceChangeDto } from "@repo/api";
import { expect, it, vi } from "vitest";
import { organizationChange } from "../test/fixtures";
import { OrganizationPlan } from "./organization-plan";

it("dates planned and approved changes and opens the person or chart on the effective day", () => {
  const direct: WorkforceChangeDto = {
    id: "direct",
    kind: "JobChange",
    effectiveDate: "2027-01-11",
    status: "Scheduled",
    canCancel: true,
    canEdit: true,
    person: { employeeId: "salma", employeeKey: "SALMA", displayName: "Salma Daoud" },
    createdBy: "Nadia Ferjani",
    createdAt: "2026-12-20T12:00:00Z",
    note: null,
    details: {
      managerFrom: null, managerTo: null, managerChanged: false,
      unitFromId: null, unitFrom: null, unitToId: null, unitTo: null, unitChanged: false,
      titleFrom: "Software Engineer", titleTo: "Senior Software Engineer", titleChanged: true,
      locationFrom: null, locationTo: null, locationChanged: false,
      teamOutcome: null, teamCount: 0, teamManager: null, reassigned: null, dottedLinesEnded: null,
      lastDay: null, isHire: false, employmentType: null, isReportingOnly: false,
    },
  };
  const approved: WorkforceChangeDto = {
    ...direct,
    id: "approved",
    effectiveDate: "2027-02-01",
    person: { employeeId: "yasmine", employeeKey: "YASMINE", displayName: "Yasmine Hamdi" },
    createdBy: "Karim Belhadj",
    approvedAt: "2026-12-21T12:00:00Z",
  };
  const onSeeDay = vi.fn();

  render(
    <OrganizationPlan
      people={[direct, approved]}
      units={[organizationChange({ effectiveDate: "2027-03-01", createdAt: "2026-12-19T12:00:00Z" })]}
      today="2026-12-21"
      loading={false}
      query=""
      chart={undefined}
      canPlan={false}
      canCancel={false}
      canCancelUnits={false}
      onSeeDay={onSeeDay}
      onPlan={vi.fn()}
    />,
  );

  expect(screen.getByText("Planned 20 Dec")).toBeInTheDocument();
  expect(screen.getByText("Approved 21 Dec")).toBeInTheDocument();
  expect(screen.getByText("Planned 19 Dec")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /See Yasmine on 1 Feb/ })).toHaveAttribute("href", "/people/YASMINE?asOf=2027-02-01");
  fireEvent.click(screen.getByRole("button", { name: /See the chart on 1 Mar/ }));
  expect(onSeeDay).toHaveBeenCalledWith("2027-03-01");
});
