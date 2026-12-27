import { beforeEach, describe, expect, it, vi } from "vitest";

const address = vi.hoisted(() => ({ company: null as string | null }));
vi.mock("@repo/auth", () => ({ SignInPage: () => null }));
vi.mock("@repo/auth/company-address", () => ({ readAddressCompany: async () => address.company }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));

import Page from "./page";

const open = (callbackUrl?: string) => Page({ searchParams: Promise.resolve({ callbackUrl }) });

describe("which sign-in Fusion's address shows (B-878)", () => {
  beforeEach(() => {
    address.company = null;
  });

  it.each([undefined, "/", "/platform", "/platform/companies/1", "https://elsewhere.test/core"])(
    "is the Fusion team's for %s",
    async (callbackUrl) => {
      expect((await open(callbackUrl)).props).toMatchObject({ team: true });
    }
  );

  it("is the companies' for someone on their way to a company page", async () => {
    await expect(open("/core/people?tab=all")).rejects.toThrow(
      "redirect /auth/company?callbackUrl=%2Fcore%2Fpeople%3Ftab%3Dall"
    );
  });

  it("stays the company's own on its address", async () => {
    address.company = "carthage";
    expect((await open("/core/people")).props).toMatchObject({ company: "carthage", team: false });
  });
});
