import "@testing-library/jest-dom/vitest";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderInFrench, sayInFrench } from "@/test/intl";
import { EmploymentStatus } from "@/features/people/components/workforce-ui";
import { formatEmploymentType } from "@/features/people/components/worker-profile/worker-profile-view";

describe("Core HR in French", () => {
  it("names an employment state and a worker type in French", () => {
    renderInFrench(<EmploymentStatus state="Scheduled" />);
    expect(screen.getByText("À venir")).toBeInTheDocument();
    expect(formatEmploymentType("PartTime", { say: sayInFrench("profile") })).toBe("Temps partiel");
  });

  it("says who the import leaves out in French", () => {
    expect(sayInFrench("companyImport")("understood.stayOut.left", { count: 12, company: "Carthage" })).toBe("12 ont quitté Carthage et restent de côté.");
  });
});
