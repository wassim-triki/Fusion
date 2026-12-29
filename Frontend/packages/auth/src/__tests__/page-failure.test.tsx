import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ApiError } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import authEn from "../messages/en.json";
import { PageFailure } from "../components/page-failure";

const mocks = vi.hoisted(() => ({
  answer: { isLoading: false, data: undefined as unknown },
  viewer: { tenantId: "t1", moduleEntitlements: ["CoreHR", "Performance"], enterableModules: ["core", "performance"] } as unknown,
}));
vi.mock("@repo/api/query", async (original) => ({
  ...(await original<object>()),
  useCompanyAdministrators: () => mocks.answer,
}));
vi.mock("@repo/api/react", async (original) => ({
  ...(await original<object>()),
  useFusionViewer: () => ({ viewer: mocks.viewer, isLoading: false }),
}));

const failure = (status: number) => new ApiError(status, "", [`secret detail ${status}`], null);

function show(node: React.ReactNode) {
  return render(
    <IntlTestProvider locale="en" messages={{ ...dsEn, ...authEn }}>
      {node}
    </IntlTestProvider>,
  );
}

beforeEach(() => {
  mocks.answer = { isLoading: false, data: undefined };
  window.history.replaceState(null, "", "/performance/reviews");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("PageFailure", () => {
  it("never shows the error's own words", () => {
    show(<PageFailure error={failure(500)} onRetry={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "This page didn't load" })).toBeTruthy();
    expect(screen.queryByText(/secret detail/)).toBeNull();
  });
});
