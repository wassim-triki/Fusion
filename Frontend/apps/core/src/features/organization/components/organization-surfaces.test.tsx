import { describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type {
  OrganizationalUnitTypeDto,
  OrganizationUnitStateDto,
} from "@repo/api";
import { buildOrganizationHierarchy } from "../model/hierarchy";
import type { MoveProposal } from "../model/workspace-state";
import { asteriaHierarchy } from "../test/fixtures";
import {
  InactivateDialog,
  MoveReviewDialog,
  RootEstablishment,
  UnitFormPanel,
} from "./organization-surfaces";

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
const model = buildOrganizationHierarchy(asteriaHierarchy);
const unit = (id: string): OrganizationUnitStateDto => model.byId.get(id)!;

const types: OrganizationalUnitTypeDto[] = [
  { id: "division", displayName: "Division", isBuiltIn: true },
  { id: "team", displayName: "Team", isBuiltIn: true },
  { id: "organization", displayName: "Organization", isBuiltIn: true },
  { id: "chapter", displayName: "Chapter", isBuiltIn: false },
];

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
  it("keeps manual root creation visible beside the prominent import alternative", () => {
    render(
      <RootEstablishment
        canManage
        today={TODAY}
        tenantName="Asteria"
        mutations={makeMutations()}
        onCreated={vi.fn()}
      />
    );
    expect(screen.getByRole("link", { name: "Import an existing structure" })).toHaveAttribute(
      "href",
      "/import"
    );
    expect(screen.getByRole("button", { name: "Create organization" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
  });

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

describe("UnitFormPanel", () => {
  it("hides the parent picker and states the parent for a contextual Add child", () => {
    render(
      <UnitFormPanel
        mode={{ kind: "add", parentId: "technology" }}
        today={TODAY}
        model={model}
        types={types}
        createdTypeId={null}
        mutations={makeMutations()}
        onClose={vi.fn()}
        onCreateType={vi.fn()}
        onSaved={vi.fn()}
      />
    );
    expect(screen.getByText("Add unit under Technology")).toBeInTheDocument();
    expect(screen.getByText("Business code")).toBeInTheDocument();
    expect(screen.queryByText("Parent")).not.toBeInTheDocument();
  });
});

describe("MoveReviewDialog", () => {
  const dragProposal: MoveProposal = {
    sourceId: "technology",
    fromParentId: "consulting",
    toParentId: "commercial",
    effectiveDate: TODAY,
    version: 1,
    subordinateCount: 1,
    entry: "drag",
    error: null,
  };

  it("keeps the dragged destination and moves the whole branch", async () => {
    const mutations = makeMutations();
    const onMoved = vi.fn();
    render(
      <MoveReviewDialog
        proposal={dragProposal}
        today={TODAY}
        model={model}
        mutations={mutations}
        onChange={vi.fn()}
        onOpenChange={vi.fn()}
        onMoved={onMoved}
      />
    );
    expect(screen.getByText("Review move")).toBeInTheDocument();
    // Destination is already known; no picker is offered.
    expect(screen.queryByText("New parent")).not.toBeInTheDocument();
    const confirm = screen.getByRole("button", { name: "Move branch" });
    fireEvent.click(confirm);
    expect(mutations.moveUnit.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "technology",
        request: expect.objectContaining({ targetParentId: "commercial" }),
      })
    );
  });
});

describe("InactivateDialog", () => {
  it("inactivates a leaf unit through the terminal confirmation", () => {
    const mutations = makeMutations();
    render(
      <InactivateDialog
        unit={unit("data-ai")}
        today={TODAY}
        model={model}
        mutations={mutations}
        onOpenChange={vi.fn()}
        onDone={vi.fn()}
        onSelectDescendant={vi.fn()}
      />
    );
    expect(screen.getByText("Inactivate Data & AI?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Inactivate unit" }));
    expect(mutations.inactivateUnit.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ id: "data-ai" })
    );
  });
});
