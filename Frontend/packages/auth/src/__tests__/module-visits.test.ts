import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.fn(() => Promise.resolve(undefined));
const readViewAs = vi.fn(() => null as unknown);
vi.mock("@repo/api", () => ({ createPlatformApiClient: () => ({ post }), readViewAs: () => readViewAs() }));

import { moduleForPath, reportModuleVisit } from "../module-visits";
import type { AuthUser } from "../types";

const amira = {
  userId: "user-1",
  tenantId: "tenant-1",
  moduleEntitlements: ["CoreHR", "Performance"],
} as AuthUser;

describe("reportModuleVisit", () => {
  beforeEach(() => {
    post.mockClear();
    readViewAs.mockReturnValue(null);
  });

  it("names the module from the app's path", () => {
    expect(moduleForPath("/core/people")).toBe("CoreHR");
    expect(moduleForPath("/performance")).toBe("Performance");
    expect(moduleForPath("/")).toBeNull();
    expect(moduleForPath("/platform/companies")).toBeNull();
  });

  it("reports a module the company has", () => {
    reportModuleVisit(amira, "/performance/goals");
    expect(post).toHaveBeenCalledWith("/identity/module-visits", { module: "Performance" });
  });

  it("stays quiet outside a module, for a module the company hasn't, without a company, and while viewing as someone", () => {
    reportModuleVisit(amira, "/");
    reportModuleVisit(amira, "/learning");
    reportModuleVisit({ ...amira, tenantId: null }, "/core");
    readViewAs.mockReturnValue({ sessionId: "view-1" });
    reportModuleVisit(amira, "/core");
    expect(post).not.toHaveBeenCalled();
  });
});
