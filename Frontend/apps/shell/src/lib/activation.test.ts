import { describe, expect, it } from "vitest";
import { type PasswordRequirements, scrubbedUrl, validateForm } from "./activation";

const REQUIREMENTS: PasswordRequirements = {
  minimumLength: 8,
  requiresDigit: true,
  requiresLowercase: true,
  requiresUppercase: true,
  requiresSymbol: true,
};

describe("validateForm", () => {
  const valid = {
    firstName: "Ada",
    lastName: "Admin",
    password: "Bootstrap@1",
    confirmPassword: "Bootstrap@1",
  };

  it("accepts a complete submission", () => {
    expect(validateForm(valid, REQUIREMENTS)).toEqual([]);
  });

  it("rejects a password that fails the stated requirements", () => {
    const errors = validateForm(
      { ...valid, password: "weakness", confirmPassword: "weakness" },
      REQUIREMENTS
    );
    expect(errors.map((error) => error.field)).toEqual(["password"]);
  });
});

describe("scrubbedUrl", () => {
  it("removes the credential and keeps everything else", () => {
    expect(
      scrubbedUrl("http://localhost:3000/activate-invitation?credential=abc.def&ref=email")
    ).toBe("/activate-invitation?ref=email");
  });
});
