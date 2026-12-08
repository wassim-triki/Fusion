import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.fn(() => Promise.resolve(undefined));
const readViewAs = vi.fn(() => null as unknown);
vi.mock("@repo/api", () => ({ createPlatformApiClient: () => ({ post }), readViewAs: () => readViewAs() }));

import { reportModuleVisit } from "../module-visits";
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

  it("reports a module the company has", () => {
    reportModuleVisit(amira, "/performance/goals");
    expect(post).toHaveBeenCalledWith("/identity/module-visits", { module: "Performance" });
  });
});
