import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CheckDto, CompanyImportDto } from "@repo/api";
import en from "../../../../messages/en/companyImport.json";
import { Settle } from "./review";

afterEach(cleanup);

const offer: CheckDto = {
  key: "firstStart|person", kind: "firstPersonStart", subject: "person", title: "Amira Khelifi", detail: null,
  options: [
    { key: "file", label: "2020-01-02", from: "file", lean: true },
    { key: "keep", label: "2026-11-03", from: "current", lean: false },
  ], answer: "file", count: 1,
};
const unit: CheckDto = {
  key: "unit|pgc", kind: "unitMissing", subject: "hiba", title: "PGC", detail: "units.csv",
  options: [
    { key: "u:pg", label: "People & Growth", from: "closest", lean: true },
    { key: "add", label: "PGC", from: "new", lean: false },
  ], answer: null, count: 1,
};
const people = [{ key: "person", name: "Amira Khelifi", from: "people.csv · 2", you: true }, { key: "hiba", name: "Hiba Mejri", from: "people.csv · 7", you: false }];
const importOf = (checks: CheckDto[]) => ({ id: "session", companyName: "Carthage", checks, chart: { people, units: [] } }) as unknown as CompanyImportDto;

function view(checks: CheckDto[], onGo: (check: CheckDto) => void) {
  return (
    <NextIntlClientProvider locale="en" messages={{ companyImport: en }} timeZone="UTC">
      <Settle data={importOf(checks)} onGo={onGo} />
    </NextIntlClientProvider>
  );
}

describe("things to settle", () => {
  it("lists every item, done ones with their answer, and a row goes to where it's answered (B-601, B-756)", () => {
    const onGo = vi.fn();
    render(view([unit, offer], onGo));
    expect(screen.getByRole("heading", { name: "Before they come in" })).toBeInTheDocument();
    expect(screen.getByText(/from the file/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add PGC as a new unit" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Hiba Mejri's unit, PGC, isn't in units.csv/ }));
    expect(onGo).toHaveBeenCalledWith(unit);
  });
});
