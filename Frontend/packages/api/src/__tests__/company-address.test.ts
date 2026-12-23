import { describe, expect, it } from "vitest";
import { companyFromHost } from "../company-address";

describe("companyFromHost (B-542)", () => {
  it("reads the one label in front of Fusion's host, port or not", () => {
    expect(companyFromHost("carthage.localhost:3000", "localhost")).toBe(
      "carthage"
    );
    expect(companyFromHost("Midyear-14.Fusion.Example", "fusion.example")).toBe(
      "midyear-14"
    );
  });

  it("is null on Fusion's own address and on any other host", () => {
    expect(companyFromHost("localhost:3000", "localhost")).toBeNull();
    expect(companyFromHost("app.fusion.example", "fusion.example")).toBeNull();
    expect(companyFromHost("carthage.evil.example", "localhost")).toBeNull();
    expect(companyFromHost("evillocalhost:3000", "localhost")).toBeNull();
    expect(companyFromHost(null, "localhost")).toBeNull();
  });

  it("refuses anything that isn't one host label", () => {
    expect(companyFromHost("a.b.localhost", "localhost")).toBeNull();
    expect(companyFromHost("x.localhost", "localhost")).toBeNull();
    expect(companyFromHost("-bad.localhost", "localhost")).toBeNull();
  });
});
