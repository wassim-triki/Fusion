import { render } from "@testing-library/react";
import { useSelectedLayoutSegment } from "next/navigation";
import { expect, it, vi } from "vitest";
import { ShellBrandStyle } from "./shell-brand-style";

vi.mock("next/navigation", () => ({ useSelectedLayoutSegment: vi.fn() }));

it.each(["auth", "activate-invitation", "recover-administrator-access"])(
  "removes saved company colours when navigating to %s",
  (segment) => {
    const selectedSegment = vi.mocked(useSelectedLayoutSegment);
    selectedSegment.mockReturnValue(null);
    const { container, rerender } = render(<ShellBrandStyle cookie="008080" />);
    const styles = () => container.querySelector("#fusion-brand")?.textContent;
    expect(styles()).toContain("--primary:#008080");

    selectedSegment.mockReturnValue(segment);
    rerender(<ShellBrandStyle cookie="008080" />);
    expect(styles()).toBe("");

    selectedSegment.mockReturnValue("settings");
    rerender(<ShellBrandStyle cookie="008080" />);
    expect(styles()).toContain("--primary:#008080");
  },
);
