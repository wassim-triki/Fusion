import "@testing-library/jest-dom/vitest";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderInArabic, sayInArabic } from "@/test/intl";
import { EmploymentStatus } from "@/features/people/components/workforce-ui";
import { formatEmploymentType } from "@/features/people/components/worker-profile/worker-profile-view";

describe("Core HR in Arabic", () => {
  it("names an employment state and a worker type in Arabic", () => {
    renderInArabic(<EmploymentStatus state="Scheduled" />);
    expect(screen.getByText("مجدول")).toBeInTheDocument();
    expect(formatEmploymentType("PartTime", { say: sayInArabic("profile") })).toBe("دوام جزئي");
  });

  it("says who the import leaves out in Arabic", () => {
    expect(sayInArabic("companyImport")("understood.stayOut.left", { count: 12, company: "Carthage" })).toBe("12 شخصًا غادروا Carthage فيبقون خارجًا.");
  });
});
