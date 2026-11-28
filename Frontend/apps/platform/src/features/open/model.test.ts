import { describe, expect, it } from "vitest";
import type { CompanyInvitation, CompanySummary } from "@/features/companies/api";
import {
  freeVariant,
  handoverOf,
  isTaken,
  slugOf,
  splitName,
  validate,
  type OpenDraft,
} from "./model";

function company(changes: Partial<CompanySummary>): CompanySummary {
  return {
    tenantId: "t1",
    name: "Carthage Group",
    slug: "carthage-group",
    brandColor: null,
    logoVersion: null,
    stage: "WaitingOnAdministrator",
    standing: "Active",
    sandbox: false,
    marks: [],
    openedAt: "2026-11-25T09:42:00Z",
    activatedAt: null,
    firstImportAt: null,
    pausedAt: null,
    noAdministratorSince: null,
    people: null,
    lastImport: null,
    modules: ["CoreHR"],
    moduleUse: [],
    administrators: [],
    invitation: null,
    weeks: [],
    latest: null,
    comingUp: [],
    ...changes,
  };
}

const invitation = (changes: Partial<CompanyInvitation>): CompanyInvitation => ({
  invitationId: "i1",
  name: "Yasmine Trabelsi",
  email: "yasmine@sfax.example",
  state: "Pending",
  expiresAt: "2026-12-02T09:42:00Z",
  lastDeliveryOutcome: "Sent",
  allowedActions: ["resend", "replace"],
  ...changes,
});

const draft = (changes: Partial<OpenDraft>): OpenDraft => ({
  name: "Sfax Ceramics",
  colour: "#2E2E38",
  logo: null,
  modules: ["CoreHR"],
  admin: "Yasmine Trabelsi",
  email: "yasmine@sfax.example",
  ...changes,
});

const roster = [company({})];

describe("the address", () => {
  it("follows Identity's slug rule", () => {
    expect(slugOf("  Sfax Céramiques & Co. ")).toBe("sfax-ceramiques-co");
    expect(slugOf("!!!")).toBe("tenant");
  });

  it("is taken by the same name or the same address", () => {
    expect(isTaken("carthage group", roster)).toBe(true);
    expect(isTaken("Carthage-Group!", roster)).toBe(true);
    expect(isTaken("Carthage Foods", roster)).toBe(false);
  });

  it("offers the first free variant", () => {
    expect(freeVariant("Carthage Group", roster)).toBe("Carthage Group TN");
    const both = [...roster, company({ name: "Carthage Group TN", slug: "carthage-group-tn" })];
    expect(freeVariant("Carthage Group", both)).toBe("Carthage Group TN 2");
  });
});

describe("checking the form", () => {
  it("passes a complete opening", () => {
    expect(validate(draft({}), roster)).toEqual({});
  });

  it("names each problem at its field", () => {
    expect(validate(draft({ name: "Carthage Group", admin: " ", email: "nope" }), roster)).toEqual({
      name: "taken",
      admin: "adminRequired",
      email: "emailInvalid",
    });
    expect(validate(draft({ name: "S", email: "" }), roster)).toMatchObject({
      name: "nameLength",
      email: "emailRequired",
    });
  });

  it("splits the administrator's name as Identity keeps it", () => {
    expect(splitName("  Yasmine  Ben Trabelsi ")).toEqual({ first: "Yasmine", last: "Ben Trabelsi" });
    expect(splitName("Yasmine")).toEqual({ first: "Yasmine", last: "" });
  });
});

describe("the live handover", () => {
  const states = (summary: CompanySummary) => handoverOf(summary).map((step) => step.state);

  it("waits on the password once the invitation is delivered", () => {
    expect(states(company({ invitation: invitation({}) }))).toEqual(["done", "done", "now", "later"]);
  });

  it("says when the invitation didn't arrive", () => {
    expect(
      states(company({ invitation: invitation({ lastDeliveryOutcome: "Failed" }) }))
    ).toEqual(["done", "bad", "later", "later"]);
  });

  it("moves on to the people after activation, and ends when they're in", () => {
    const activated = company({ activatedAt: "2026-11-25T09:51:00Z" });
    expect(states(activated)).toEqual(["done", "done", "done", "now"]);
    expect(states({ ...activated, firstImportAt: "2026-11-26T08:00:00Z" })).toEqual([
      "done",
      "done",
      "done",
      "done",
    ]);
  });
});
