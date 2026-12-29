import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { AssistantEvent, AssistantStartDto, CoreSearchDto } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import authEn from "../messages/en.json";
import { AskFusion } from "../components/ask-fusion";
import { canAskFusion } from "../components/ask-fusion-model";

const grant = (permissionKey: string, scope: string) => ({ permissionKey, scope, label: "", group: "", helperText: null, allowedScopes: [] });

const state = vi.hoisted(() => ({
  user: null as unknown,
  start: undefined as AssistantStartDto | undefined,
  events: [] as AssistantEvent[],
  asked: [] as { question: string; page: string }[],
  core: undefined as CoreSearchDto | undefined,
  posts: [] as { path: string; body: unknown }[],
  around: [] as unknown[],
}));

vi.mock("../auth-context", () => ({ useAuth: () => ({ user: state.user, isLoading: false }) }));
vi.mock("../view-as", () => ({ useViewAs: () => null }));
vi.mock("../module-navigation", () => ({
  useCorePages: () => ({ items: [{ href: "/" }, { href: "/people" }], pending: false, settings: false }),
  usePerformancePages: () => ({ items: [{ href: "/" }, { href: "/goals" }], pending: false, settings: false }),
}));
vi.mock("@repo/api/react", async (original) => ({
  ...(await original<object>()),
  useFusionViewer: () => ({
    viewer: { userId: "u-1", tenantId: "t-1", fullName: "Amira Khelifi", employeeId: "e-amira", accountLabel: "", moduleEntitlements: ["CoreHR", "Performance", "Assistant"], enterableModules: ["core", "performance"], canOpenOwnProfile: true },
    isLoading: false,
  }),
}));
vi.mock("@repo/api", async (original) => ({
  ...(await original<object>()),
  createPlatformApiClient: () => ({
    get: async () => null,
    put: async () => null,
    delete: async () => null,
    post: async (path: string, body: unknown) => {
      state.posts.push({ path, body });
      return path.endsWith("/propose") ? { change: { id: `c-${state.posts.length}` }, request: null } : null;
    },
  }),
  askAssistant: async (request: { question: string; page: string }, onEvent: (event: AssistantEvent) => void) => {
    state.asked.push(request);
    for (const event of state.events) onEvent(event);
  },
}));
vi.mock("@repo/api/query", async (original) => ({
  ...(await original<object>()),
  useApiQuery: () => ({ data: state.start, isLoading: !state.start, error: null }),
  useAroundTheCompany: () => ({ data: state.around }),
  useGuidance: () => ({ guidance: { guideHidden: false, toursOff: false, tours: {}, active: null }, pending: false, update: () => {} }),
  useFusionSearch: () => {
    const result = <T,>(data: T | undefined) => ({ data, error: null, isLoading: false, isFetching: false });
    return { core: result(state.core), performance: result(undefined) };
  },
}));

const admin = {
  userId: "u-1",
  tenantId: "t-1",
  moduleEntitlements: ["CoreHR", "Performance"],
  roles: [] as string[],
  employeeId: "e-amira",
  effectivePermissions: [grant("core.employee.view", "Tenant"), grant("core.overview.view", "Tenant"), grant("core.settings.view", "Tenant"), grant("core.settings.manage", "Tenant")],
};

const wrap = (node: React.ReactNode) => render(<IntlTestProvider locale="en" messages={{ ...dsEn, ...authEn }}>{node}</IntlTestProvider>);

beforeEach(() => {
  state.user = admin;
  state.start = { answers: "on", context: null };
  state.events = [];
  state.asked = [];
  state.core = undefined;
  state.posts = [];
  state.around = [];
});

describe("Ask Fusion's rules", () => {
  it("is there only in a company that has it, and never while seeing as someone", () => {
    const viewer = (moduleEntitlements: string[], tenantId: string | null = "t-1") => ({ tenantId, moduleEntitlements });
    expect(canAskFusion(viewer(["CoreHR", "Assistant"]), false)).toBe(true);
    expect(canAskFusion(viewer(["CoreHR", "Performance"]), false)).toBe(false);
    expect(canAskFusion(viewer(["CoreHR", "Assistant"]), true)).toBe(false);
    expect(canAskFusion(viewer(["Assistant"], null), false)).toBe(false);
    expect(canAskFusion(null, false)).toBe(false);
  });
});

describe("Ask Fusion", () => {
  it("confirms a drafted change once, sending only the checked people to Core HR, and undoes it", async () => {
    const person = (key: string, name: string) => ({ employeeKey: key, employeeId: `e-${key}`, name, photoUrl: null, jobTitle: "Engineer", unit: null, relation: null, moment: null, date: null, years: null, status: null, progress: null });
    const request = { job: { effectiveDate: "2099-12-01", managerEmployeeId: "e-tarek" }, throughAssistant: true };
    state.events = [
      {
        type: "answer", text: "Ready to confirm. Sofiene isn't on your team.", pages: [], followups: [], asOf: "2026-11-16", lookedAt: [],
        blocks: [{
          kind: "change", date: "2099-12-01", to: person("tarek", "Tarek Ayari"), from: person("mariam", "Mariam Gharbi"),
          items: [
            { person: person("meriem", "Meriem Haddad"), state: "ready", message: null, canUndo: true, request },
            { person: person("sofiene", "Sofiene Jaziri"), state: "refused", message: "Sofiene Jaziri isn't on your team.", canUndo: false, request: null },
          ],
          reach: [{ name: "Tarek Ayari", faces: [], joining: [{ name: "Meriem Haddad", photoUrl: null }], before: 4, after: 5 }],
        }],
      },
    ];
    wrap(<AskFusion />);
    fireEvent.click(screen.getByRole("button", { name: "Ask Fusion, Ctrl J" }));
    fireEvent.change(await screen.findByRole("textbox", { name: "Your question" }), { target: { value: "Move Meriem and Sofiene to Tarek" } });
    fireEvent.submit(screen.getByRole("textbox", { name: "Your question" }).closest("form")!);

    // Nothing is sent before the click; the refused person stays out of it, in Core HR's words.
    expect(await screen.findByText("Sofiene Jaziri isn't on your team.")).toBeInTheDocument();
    expect(state.posts).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /^Move 1 person on/ }));

    expect(await screen.findByText(/1 change, made through Ask Fusion/)).toBeInTheDocument();
    expect(state.posts).toEqual([{ path: "/corehr/changes/people/meriem/propose", body: request }]);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByText("Undone. Nothing changed.")).toBeInTheDocument();
    expect(state.posts.at(-1)?.path).toBe("/corehr/employees/people/changes/c-1/cancel");
  });
});
