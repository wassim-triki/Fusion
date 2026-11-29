import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Users } from "../icons";
import { AppBreadcrumb } from "./app-breadcrumb";

const navItems = [{ label: "Companies", href: "/companies", icon: Users }];

describe("AppBreadcrumb", () => {
  it("shows nothing when the trail would be the app name alone", () => {
    const { container } = render(<AppBreadcrumb appName="Platform" pathname="/" navItems={navItems} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the app and the page once there is a page", () => {
    render(<AppBreadcrumb appName="Platform" pathname="/companies" navItems={navItems} />);
    expect(screen.getByRole("link", { name: "Platform" })).toBeInTheDocument();
    expect(screen.getByText("Companies")).toBeInTheDocument();
  });
});
