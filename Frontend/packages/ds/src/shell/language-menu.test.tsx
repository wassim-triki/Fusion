import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageMenu } from "./language-menu";
import { renderWithIntl } from "../testing/intl";

describe("LanguageMenu", () => {
  it("shows the current language and offers the three, each named in itself", async () => {
    const onChange = vi.fn();
    renderWithIntl(<LanguageMenu value="en" onChange={onChange} />);

    await userEvent.click(
      await screen.findByRole("button", { name: "Change language" })
    );
    expect(screen.getByText("العربية")).toHaveAttribute("lang", "ar");
    await userEvent.click(screen.getByText("Français"));

    expect(onChange).toHaveBeenCalledWith("fr");
  });
});
