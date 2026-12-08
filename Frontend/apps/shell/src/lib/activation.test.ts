import { describe, expect, it } from "vitest";
import {
  type PasswordRequirements,
  BOOTSTRAP_JOURNEY,
  monogramFor,
  passwordChecks,
  scrubbedUrl,
  terminalState,
  validateForm,
} from "./activation";

const REQUIREMENTS: PasswordRequirements = {
  minimumLength: 8,
  requiresDigit: true,
  requiresLowercase: true,
  requiresUppercase: true,
  requiresSymbol: true,
};

describe("terminalState", () => {
  it("distinguishes every stopping point", () => {
    const titles = (
      [
        "invalid",
        "expired",
        "revoked",
        "superseded",
        "already_accepted",
        "existing_account",
        "session_unavailable",
      ] as const
    ).map((outcome) => terminalState(outcome).title);

    expect(new Set(titles).size).toBe(titles.length);
  });

  it("never names a service, status or identifier", () => {
    const forbidden = [/http/i, /\b\d{3}\b/, /token/i, /invitation id/i, /tenant id/i, /error/i];

    for (const outcome of [
      "invalid",
      "expired",
      "revoked",
      "superseded",
      "already_accepted",
      "existing_account",
      "session_unavailable",
      "unavailable",
    ] as const) {
      const { title, detail } = terminalState(outcome);
      for (const pattern of forbidden) {
        expect(`${title} ${detail}`).not.toMatch(pattern);
      }
    }
  });
});

describe("passwordChecks", () => {
  it("reports each rule separately", () => {
    const checks = passwordChecks("abc", REQUIREMENTS);
    expect(checks).toHaveLength(5);
    expect(checks.filter((check) => check.satisfied).map((check) => check.label)).toEqual([
      "A lowercase letter",
    ]);
  });
});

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

  it("names each missing field", () => {
    const errors = validateForm(
      { firstName: "  ", lastName: "", password: "", confirmPassword: "" },
      REQUIREMENTS
    );

    expect(errors.map((error) => error.field)).toEqual(["firstName", "lastName", "password"]);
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

describe("terminalState for a late refusal", () => {
  it("treats not_activatable as a dead end, not something to retry", () => {
    // The service revalidates under a lock, so an invitation revoked, replaced
    // or expired while the recipient was typing refuses with this reason. It
    // used to fall through to the recoverable-failure branch, which kept the
    // form and told them to try again at a link that can never work.
    const state = terminalState("not_activatable");

    expect(state.title).toBe("This invitation link does not work");
    expect(state.detail).toContain("No account was created");
    expect(state.action).toBeUndefined();
  });
});

describe("monogramFor", () => {
  it("takes the first and last significant word", () => {
    expect(monogramFor("Northwind Tunisia")).toBe("NT");
    // The middle word is skipped, so the initials stay two letters however many
    // words the tenant name has.
    expect(monogramFor("Banque Internationale Arabe")).toBe("BA");
  });
});

describe("bootstrap handoff", () => {
  it("hands the new administrator to Home, where the setup guide opens", () => {
    expect(BOOTSTRAP_JOURNEY.destination).toBe("/");
  });
});
