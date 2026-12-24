import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DateRangePicker, type DateRangeValue } from "./date-range-picker";

function Picker({ initial = { from: "2026-01-10", to: "2026-01-20" } }: { initial?: DateRangeValue }) {
  const [value, setValue] = useState<DateRangeValue>(initial);
  return <><DateRangePicker aria-label="Dates" numberOfMonths={1} value={value} onChange={setValue} /><output data-testid="value">{JSON.stringify(value)}</output></>;
}

const day = (date: string) => document.querySelector<HTMLButtonElement>(`button[data-day="${date}"]`)!;

describe("Date range interaction", () => {
  it("moves each end on its own and never clears the other", async () => {
    const user = userEvent.setup();
    render(<Picker />);
    await user.click(screen.getByRole("button", { name: "Dates" }));
    await user.click(day("1/5/2026"));
    expect(screen.getByTestId("value")).toHaveTextContent('{"from":"2026-01-05","to":"2026-01-20"}');
    await user.click(day("1/25/2026"));
    expect(screen.getByTestId("value")).toHaveTextContent('{"from":"2026-01-05","to":"2026-01-25"}');
    // Inside the range, the nearer end moves.
    await user.click(day("1/8/2026"));
    expect(screen.getByTestId("value")).toHaveTextContent('{"from":"2026-01-08","to":"2026-01-25"}');
    await user.click(day("1/22/2026"));
    expect(screen.getByTestId("value")).toHaveTextContent('{"from":"2026-01-08","to":"2026-01-22"}');
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
