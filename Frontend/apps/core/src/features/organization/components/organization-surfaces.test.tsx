import { describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { RootEstablishment } from "./organization-surfaces";

// The panels internally read a temporal hierarchy only for non-Today dates; all
// tests use Today so the passed model is used and no real query runs.
vi.mock("../api/use-organization", () => ({
  useOrganizationHierarchy: () => ({
    data: undefined,
    isFetching: false,
    error: null,
  }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...props}>{children}</a>
  ),
}));
vi.mock("@repo/ds/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const TODAY = "2026-08-09";

type MutationStub = {
  mutateAsync: ReturnType<typeof vi.fn>;
  isLoading: boolean;
  error: unknown;
};
function stub(resolved: unknown = { id: "new", version: 2 }): MutationStub {
  return { mutateAsync: vi.fn().mockResolvedValue(resolved), isLoading: false, error: null };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function makeMutations(): any {
  return {
    createRoot: stub(),
    createUnit: stub({ id: "created", version: 1 }),
    changeUnit: stub({ id: "technology", version: 2 }),
    moveUnit: stub({ id: "technology", version: 2 }),
    inactivateUnit: stub(),
    correctUnit: stub({ id: "technology", version: 2 }),
    correctCode: stub({ id: "technology", version: 2 }),
    cancelChange: stub(),
    createType: stub(),
    renameType: stub(),
    deleteType: stub(),
  };
}

describe("RootEstablishment", () => {
  it("does not expose root-establishment actions to View-only callers", () => {
    render(
      <RootEstablishment
        canManage={false}
        today={TODAY}
        tenantName="Asteria"
        mutations={makeMutations()}
        onCreated={vi.fn()}
      />
    );
    expect(screen.getByText("Organization has not been established")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Import an existing structure" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create organization" })).not.toBeInTheDocument();
  });
});
