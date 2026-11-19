import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { contentFor } from "@/content";
import { DemoForm } from "./demo-form";

const c = contentFor("en").close;

function fillAndSend(name: string, email: string) {
  fireEvent.change(screen.getByLabelText(c.name), { target: { value: name } });
  fireEvent.change(screen.getByLabelText(c.email), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: c.submit }));
}

describe("Request a demo", () => {
  afterEach(cleanup);

  it("asks for a name, then a real email, before anything else", () => {
    render(<DemoForm c={c} inbox="" />);
    fillAndSend("", "rania@carthage.tn");
    expect(screen.getByRole("alert").textContent).toBe(c.errName);
    fillAndSend("Rania Mansour", "rania");
    expect(screen.getByRole("alert").textContent).toBe(c.errEmail);
  });

  it("says nothing was sent when no inbox takes requests", () => {
    render(<DemoForm c={c} inbox="" />);
    fillAndSend("Rania Mansour", "rania@carthage.tn");
    expect(screen.getByRole("status").textContent).toContain(c.closedTitle);
    expect(screen.getByRole("status").textContent).not.toContain("Thanks");
  });

  it("writes the request into the visitor's email app when an inbox is set", () => {
    render(<DemoForm c={c} inbox="demo@fusion.test" />);
    fillAndSend("Rania Mansour", "rania@carthage.tn");
    expect(window.location.href).toMatch(/^mailto:demo@fusion\.test\?subject=/);
    expect(decodeURIComponent(window.location.href)).toContain("Work email: rania@carthage.tn");
    expect(screen.getByRole("status").textContent).toContain("Thanks, Rania.");
  });
});
