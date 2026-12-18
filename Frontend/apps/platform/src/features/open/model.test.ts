import { describe, expect, it } from "vitest";
import type { CompanySummary } from "@/features/companies/api";
import {
  isTaken,
  nameFromEmail,
  slugOf,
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

const draft = (changes: Partial<OpenDraft>): OpenDraft => ({
  name: "Sfax Ceramics",
  colour: "#f4c414",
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
});

describe("checking the form", () => {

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
});

describe("nameFromEmail", () => {
  it("reads the administrator's name from a work email", () => {
    expect(nameFromEmail("nadia.ferjani@r1.tms-consult.test")).toBe("Nadia Ferjani");
    expect(nameFromEmail("ahmed.ben_slimane2@x.test")).toBe("Ahmed Ben Slimane");
  });
});
