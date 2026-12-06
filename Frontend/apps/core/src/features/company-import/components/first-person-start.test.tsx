import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CheckDto, CompanyImportDto, CoreImportApi } from "@repo/api";
import en from "../../../../messages/en/companyImport.json";
import fr from "../../../../messages/fr/companyImport.json";
import ar from "../../../../messages/ar/companyImport.json";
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

function harness(messages: typeof en, locale: string) {
  const answer = vi.fn().mockResolvedValue(importOf([]));
  const run = vi.fn(async (_label: string, apply: (api: CoreImportApi, version: number) => Promise<CompanyImportDto>) =>
    apply({ answer } as unknown as CoreImportApi, 17));
  const change = { pending: null, error: null, clearError: vi.fn(), run };
  const view = (checks: CheckDto[]) => (
    <NextIntlClientProvider locale={locale} messages={{ companyImport: messages }} timeZone="UTC">
      <Settle data={importOf(checks)} change={change} />
    </NextIntlClientProvider>
  );
  return { answer, view };
}

describe("the first person's import start choice", () => {
  it.each([
    ["en", en, "Change", "from the account", "from the file"], ["fr", fr, "Modifier", "d'après le compte", "d'après le fichier"], ["ar", ar, "تغيير", "من الحساب", "من الملف"],
  ] as const)("takes the file's date by default and keeps the server's choice in %s", (locale, messages, changeIt, account, file) => {
    const { answer, view } = harness(messages as typeof en, locale);
    const { rerender } = render(view([offer]));
    // The file's date by default (B-601), folded to one line; Change opens both dated choices.
    expect(screen.queryByRole("button", { name: new RegExp(account) })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(changeIt) }));
    expect(screen.getByRole("button", { name: new RegExp(file) })).toHaveAttribute("data-variant", "default");
    const keep = screen.getByRole("button", { name: new RegExp(account) });
    expect(keep).toHaveAttribute("data-variant", "outline");
    fireEvent.click(keep);
    expect(answer).toHaveBeenCalledWith("session", 17, offer.key, "keep");
    rerender(view([{ ...offer, answer: "keep" }]));
    fireEvent.click(screen.getByRole("button", { name: new RegExp(changeIt) }));
    expect(screen.getByRole("button", { name: new RegExp(account) })).toHaveAttribute("data-variant", "default");
  });
});

describe("things to settle", () => {
  it("shows every item as a row, open ones with their answers, done ones folded to their answer (B-366, B-601)", () => {
    const { answer, view } = harness(en, "en");
    const { rerender } = render(view([unit, offer]));
    expect(screen.getByRole("heading", { name: "Before they come in" })).toBeInTheDocument();
    expect(screen.getByText("Hiba Mejri's unit, PGC, isn't in units.csv")).toBeInTheDocument();
    expect(screen.getByText(/from the file/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add PGC as a new unit" }));
    expect(answer).toHaveBeenCalledWith("session", 17, unit.key, "add");

    rerender(view([{ ...unit, answer: "add" }, offer]));
    expect(screen.queryByRole("button", { name: "Add PGC as a new unit" })).not.toBeInTheDocument();
    expect(screen.getByText(/Add PGC as a new unit/)).toBeInTheDocument();
    expect(screen.queryByText(/People & Growth/)).not.toBeInTheDocument();
  });
});
