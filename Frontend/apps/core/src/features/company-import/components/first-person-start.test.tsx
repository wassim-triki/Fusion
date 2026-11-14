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
    { key: "keep", label: "2026-11-03", from: "current", lean: true },
    { key: "file", label: "2020-01-02", from: "file", lean: false },
  ], answer: "keep", count: 1,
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
    ["en", en, "Change", "Keep", "Use"], ["fr", fr, "Modifier", "Garder", "Utiliser"], ["ar", ar, "تغيير", "الإبقاء", "استخدام"],
  ] as const)("shows both dated choices and keeps the server's choice in %s", (locale, messages, changeIt, keep, use) => {
    const { answer, view } = harness(messages as typeof en, locale);
    const { rerender } = render(view([offer]));
    // Kept by default, it sits folded as one line; Change opens both dated choices.
    expect(screen.queryByRole("button", { name: new RegExp(use) })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(changeIt) }));
    expect(screen.getByRole("button", { name: new RegExp(`^${keep}`) })).toHaveAttribute("data-variant", "default");
    const file = screen.getByRole("button", { name: new RegExp(`^${use}`) });
    expect(file).toHaveAttribute("data-variant", "outline");
    expect(answer).not.toHaveBeenCalled();
    fireEvent.click(file);
    expect(answer).toHaveBeenCalledWith("session", 17, offer.key, "file");
    rerender(view([{ ...offer, answer: "file" }]));
    fireEvent.click(screen.getByRole("button", { name: new RegExp(changeIt) }));
    expect(screen.getByRole("button", { name: new RegExp(`^${use}`) })).toHaveAttribute("data-variant", "default");
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${keep}`) }));
    expect(answer).toHaveBeenLastCalledWith("session", 17, offer.key, "keep");
  });
});

describe("things to settle", () => {
  it("shows every item, opens the first, and folds a settled one to its chosen option only (B-366)", () => {
    const { answer, view } = harness(en, "en");
    const { rerender } = render(view([unit, offer]));
    expect(screen.getByText("1 to settle")).toBeInTheDocument();
    expect(screen.getByText("Hiba Mejri's unit, PGC, isn't in units.csv")).toBeInTheDocument();
    expect(screen.getByText(/Your start date: Fusion has .*2026, the file says .*20(19|20)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add PGC as a new unit" }));
    expect(answer).toHaveBeenCalledWith("session", 17, unit.key, "add");

    rerender(view([{ ...unit, answer: "add" }, offer]));
    expect(screen.queryByRole("button", { name: "Add PGC as a new unit" })).not.toBeInTheDocument();
    expect(screen.getByText(/Add PGC as a new unit/)).toBeInTheDocument();
    expect(screen.queryByText(/People & Growth/)).not.toBeInTheDocument();
  });
});
