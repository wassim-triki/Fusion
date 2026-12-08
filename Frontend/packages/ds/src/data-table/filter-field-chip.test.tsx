import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FilterFieldChip } from "./data-table-filters";
import type { DataTableFilterValue } from "./use-data-table";

function Filter({ single = false, dates = false }: { single?: boolean; dates?: boolean }) {
  const [value, setValue] = useState<DataTableFilterValue>();
  return <><FilterFieldChip field={dates ? { id: "date", label: "Date", type: "dateRange" } : {
    id: "team", label: "Team", type: "options", single,
    options: ["Sales", "Design", "Engineering", "Support", "Finance", "People", "Legal", "Operations", "Research", "Marketing"].map(value => ({ value, label: value }))
  }} value={value} onChange={setValue} /><output>{JSON.stringify(value ?? null)}</output></>;
}

describe("Filter chip interactions", () => {
  it("applies multiple choices live and stays open when the last choice is cleared", async () => {
    const user = userEvent.setup();
    render(<Filter />);
    await user.click(screen.getByRole("button", { name: "Filter by Team" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Sales" }));
    expect(screen.getByRole("menuitemcheckbox", { name: "Sales" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Design" }));
    expect(screen.getByRole("status", { hidden: true })).toHaveTextContent('["Sales","Design"]');
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Sales" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Design" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("status", { hidden: true })).toHaveTextContent("[]");
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Engineering" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove Team filter" }));
    expect(screen.getByRole("button", { name: "Filter by Team" })).toBeInTheDocument();
  });

  it("commits single choices and closes the menu", async () => {
    const user = userEvent.setup();
    render(<Filter single />);
    await user.click(screen.getByRole("button", { name: "Filter by Team" }));
    await user.click(screen.getByRole("menuitemradio", { name: "Sales" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("status", { hidden: true })).toHaveTextContent('["Sales"]');
  });
});
