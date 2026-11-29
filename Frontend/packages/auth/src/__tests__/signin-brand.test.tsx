import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { SignInPage } from "../components/signin-page";
import { AuthProvider } from "../auth-context";
import { InvitationFrame, InvitationHeading } from "../components/invitation-frame";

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
  it("wears the company from the first render, never Fusion's side, then its name and colour", async () => {
    answer(COMPANY_WAYS);

    renderPage("carthage");

    expect(screen.queryByText("Sign in to Fusion")).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 2, name: "Carthage Digital Group" })).toBeInTheDocument();
    expect(screen.getByText("Good to see you.")).toBeInTheDocument();
    expect(screen.getByText("to Carthage Digital Group")).toBeInTheDocument();
    expect(document.getElementById("fusion-brand")?.textContent).toContain("--primary:#2f5fd0");
  });

  it("offers its ways in at once, with email and password below", async () => {
    answer(COMPANY_WAYS);

    renderPage("carthage");

    expect(await screen.findByRole("button", { name: /Carthage Login/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Microsoft/ })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/identity/sso/discover"))).toBe(true);
  });

  it("keeps the password behind the administrators' link when the company requires its provider", async () => {
    answer({ password: false, passwordForAdministratorsOnly: true, providers: [COMPANY_WAYS.providers[0]] });

    renderPage("carthage");

    expect(await screen.findByRole("button", { name: /Carthage Login/ })).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /password/i }));
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });

  it("takes the address Fusion's own sign-in handed over", async () => {
    answer(COMPANY_WAYS);
    mockSearchParamGet.mockImplementation((key) => (key === "email" ? "aicha@carthage.example" : null));

    renderPage("carthage");

    expect(await screen.findByLabelText("Email")).toHaveValue("aicha@carthage.example");
  });

  it("heads the form with the company's own headline and draws its photo cover (B-585)", async () => {
    brand = {
      ...BRAND,
      signInHeadline: "Welcome to {company}",
      cover: { kind: "photo", pattern: null, layout: "behind", photoUrl: "/api/identity/brand/covers/t/1" },
    };
    answer(COMPANY_WAYS);

    const { container } = renderPage("carthage");

    expect(await screen.findByRole("heading", { level: 1, name: "Welcome to Carthage Digital Group" })).toBeInTheDocument();
    expect(container.querySelector('img[src="/api/identity/brand/covers/t/1"]')).not.toBeNull();
  });

  it("keeps Fusion's heading when the company wrote none", async () => {
    answer(COMPANY_WAYS);

    renderPage("carthage");

    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
  });

  it("shows Fusion's own side for a company that doesn't sign in", async () => {
    answer(FUSION_WAYS);

    renderPage("gone");

    expect(await screen.findByRole("heading", { level: 1, name: "Sign in to Fusion" })).toBeInTheDocument();
  });
});

describe("Fusion's own address (B-542)", () => {
  it("offers Microsoft and Google directly, without asking for any company's brand", async () => {
    answer(FUSION_WAYS);

    renderPage(null);

    expect(screen.getByRole("heading", { level: 1, name: "Sign in to Fusion" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Google/ })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/identity/brand/"))).toBe(false);
  });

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

describe("the company's invitation pages (B-585)", () => {
  it("head the join form with the company's own heading, and only the join form", async () => {
    brand = { ...BRAND, joinHeading: "Come build {company} with us" };
    answer(COMPANY_WAYS);

    render(
      <InvitationFrame company="carthage">
        <InvitationHeading join title="Join Carthage Digital Group" />
        <InvitationHeading title="Restore access to Carthage Digital Group" />
      </InvitationFrame>,
    );

    expect(await screen.findByRole("heading", { level: 1, name: "Come build Carthage Digital Group with us" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Restore access to Carthage Digital Group" })).toBeInTheDocument();
  });
});
