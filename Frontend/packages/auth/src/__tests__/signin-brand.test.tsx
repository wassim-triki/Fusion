import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SignInPage } from "../components/signin-page";
import { AuthProvider } from "../auth-context";

const mockSearchParamGet = vi.fn<(key: string) => string | null>();
vi.mock("next/navigation", () => ({ useSearchParams: () => ({ get: mockSearchParamGet }) }));
const fetchMock = vi.fn();

const BRAND = {
  name: "Carthage Digital Group",
  slug: "carthage",
  color: "#2f5fd0",
  logoUrl: null,
  language: "en",
  welcomeLine: "Good to see you.",
  signInHeadline: null as string | null,
  joinHeading: null as string | null,
  cover: { kind: "none", pattern: null, layout: "beside", photoUrl: null } as Record<string, string | null>,
};
let brand = BRAND;
const COMPANY_WAYS = {
  password: true,
  passwordForAdministratorsOnly: false,
  providers: [
    { key: "company", label: "Carthage Login" },
    { key: "microsoft", label: "Microsoft" },
    { key: "google", label: "Google" },
  ],
};
const FUSION_WAYS = { password: true, passwordForAdministratorsOnly: false, providers: COMPANY_WAYS.providers.slice(1) };

function envelope(status: number, data: unknown) {
  return new Response(JSON.stringify(status < 300 ? { isSuccess: true, data, errors: [] } : { errors: ["Not found."] }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Identity's answers: the brand for `carthage`, and discovery (`byEmail` for a typed address). */
function answer(ways: unknown, byEmail: unknown = ways) {
  fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/identity/brand/companies/carthage")) return envelope(200, brand);
    if (url.includes("/identity/brand/companies/")) return envelope(404, null);
    if (url.includes("/identity/sso/discover")) return envelope(200, url.includes("email=") ? byEmail : ways);
    return envelope(404, null);
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  brand = BRAND;
  vi.stubGlobal("fetch", fetchMock);
  mockSearchParamGet.mockReturnValue(null);
  window.sessionStorage.clear();
  document.cookie = "NEXT_LOCALE=en; path=/";
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.getElementById("fusion-brand")?.remove();
});

function renderPage(company: string | null) {
  return render(
    <AuthProvider>
      <SignInPage company={company} />
    </AuthProvider>,
  );
}

describe("a company's own address (B-542)", () => {
  it("keeps the password behind the administrators' link when the company requires its provider", async () => {
    answer({ password: false, passwordForAdministratorsOnly: true, providers: [COMPANY_WAYS.providers[0]] });

    renderPage("carthage");

    expect(await screen.findByRole("button", { name: /Carthage Login/ })).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /password/i }));
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });
});

describe("Fusion's own address (B-542)", () => {
  it("sends an address a company proved to that company's own address", async () => {
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => undefined);
    const address = "http://carthage.localhost:3000/auth/signin?email=aicha%40carthage.example";
    answer(FUSION_WAYS, { password: false, passwordForAdministratorsOnly: false, providers: [], address });

    renderPage(null);
    await userEvent.type(screen.getByLabelText("Email"), "aicha@carthage.example");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith(address));
  });
});
