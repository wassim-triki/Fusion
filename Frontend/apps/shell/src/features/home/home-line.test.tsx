// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CompanyMomentDto, FusionWorkItem } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import { shellMessages } from "@/test/intl";
import { HomeLine, linePins } from "./home-line";

const iso = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const moment = (kind: CompanyMomentDto["kind"], name: string, offset: number, extra: Partial<CompanyMomentDto> = {}): CompanyMomentDto => ({
  kind, date: iso(offset), employeeId: name, employeeKey: `E-${name.split(" ")[0]}`, displayName: name, jobTitle: null, photoUrl: null, years: null, daysOff: null, ...extra,
});
const m = vi.hoisted(() => ({ around: { data: [] as CompanyMomentDto[], isLoading: false, error: null as Error | null, refetch: vi.fn() } }));
vi.mock("@repo/api/photo", () => ({ usePersonPhoto: () => null }));
vi.mock("@repo/auth", () => ({ PageFailure: ({ title }: { title: string }) => <p>{title}</p> }));
vi.mock("@repo/api/query", () => ({
  usePhoto: () => null,
  useTenantSummary: () => ({ data: { name: "Carthage" } }),
  useAroundTheCompany: (_enabled: boolean, days: number) => (days === 30 ? m.around : { data: [] }),
}));
afterEach(cleanup);

const change = (offset: number): FusionWorkItem => ({
  id: "core:change-request:1", module: "core", kind: "change-request", title: "Meriem Hamrouni asks to change", context: "Senior Software Engineer",
  dueOn: iso(offset), href: "/core/changes", subject: { displayName: "Meriem Hamrouni", employeeId: "mh" },
});
const words = { years: (n: number) => `${n} years`, back: "Back from leave", joins: "Joins" };

describe("HR's next 30 days (D-149)", () => {
  it("puts the month's people and the changes waiting for the viewer on one line, in date order", () => {
    const pins = linePins(
      [moment("Anniversary", "Tarek Ayari", 3, { years: 4 }), moment("Back", "Khaled Sassi", 22), moment("Joins", "Late Joiner", 40)],
      [change(13), { ...change(5), id: "other", kind: "plan-decision" }],
      words,
      iso(0)
    );
    expect(pins.map((pin) => [pin.name, pin.what, Boolean(pin.waits)])).toEqual([
      ["Tarek Ayari", "4 years", false],
      ["Meriem Hamrouni", "Senior Software Engineer", true],
      ["Khaled Sassi", "Back from leave", false],
    ]);
  });

  it("draws each pin with its first name, what it is and its day, amber where it waits", () => {
    m.around.data = [moment("Anniversary", "Tarek Ayari", 3, { years: 4 }), moment("Back", "Khaled Sassi", 22)];
    render(
      <IntlTestProvider locale="en" messages={shellMessages.en}>
        <HomeLine work={[change(13)]} />
      </IntlTestProvider>
    );
    expect(screen.getByRole("heading", { name: "The next 30 days" })).toBeTruthy();
    expect(screen.getByText("People at Carthage")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Tarek/ }).getAttribute("href")).toBe("/core/people/E-Tarek");
    expect(screen.getByText("4 years")).toBeTruthy();
    expect(screen.getByText("Back from leave")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Meriem/ }).textContent).toMatch(/waits for you$/);
  });

  it("says when nobody has anything in the month", () => {
    m.around.data = [];
    render(
      <IntlTestProvider locale="en" messages={shellMessages.en}>
        <HomeLine work={[]} />
      </IntlTestProvider>
    );
    expect(screen.getByText("Nobody's anniversary, return or start in the next 30 days")).toBeTruthy();
  });
});
