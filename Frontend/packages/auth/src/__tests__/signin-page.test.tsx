import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SignInPage } from "../components/signin-page";
import { AuthProvider } from "../auth-context";
import * as authService from "../auth-service";
import { makeAuthResponse, makeApiError, makeStoredAuth } from "./helpers";
import { ApiError } from "@repo/api";

// Mock next/navigation
const mockSearchParamGet = vi.fn<(key: string) => string | null>();
vi.mock("next/navigation", () => ({
  useSearchParams: () => ({
    get: mockSearchParamGet,
  }),
}));

// Mock auth-service
vi.mock("../auth-service", async () => {
  const actual = await vi.importActual<typeof authService>("../auth-service");
  return {
    ...actual,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshToken: vi.fn(),
    persistAuth: vi.fn(),
    loadAuth: vi.fn(),
    clearAuth: vi.fn(),
  };
});

const mockedService = vi.mocked(authService);
let mockLocationAssign: ReturnType<typeof vi.spyOn>;
let mockLocationReplace: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  mockLocationAssign = vi
    .spyOn(window.location, "assign")
    .mockImplementation(() => undefined);
  mockLocationReplace = vi
    .spyOn(window.location, "replace")
    .mockImplementation(() => undefined);
  mockedService.loadAuth.mockReturnValue(null);
  mockSearchParamGet.mockReturnValue(null);
  window.sessionStorage.clear();
  answerDiscover({ password: true, passwordForAdministratorsOnly: false, providers: [] });
});

const fetchMock = vi.fn();

/** What Identity answers for the address's domain, and to a request to start a provider round trip. */
function answerDiscover(ways: unknown, flow: { status: number; body: unknown } = { status: 200, body: { authorizeUrl: "https://login.example/authorize?state=x" } }) {
  fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
    const url = String(input);
    const envelope = (status: number, data: unknown) =>
      new Response(JSON.stringify(status < 300 ? { isSuccess: true, data, errors: [] } : { isSuccess: false, data: null, errors: ["No"], details: data }), {
        status,
        headers: { "Content-Type": "application/json" },
      });
    if (url.includes("/identity/sso/discover")) return envelope(200, ways);
    if (url.includes("/identity/sso/flows")) return envelope(flow.status, flow.body);
    return envelope(404, null);
  });
  vi.stubGlobal("fetch", fetchMock);
}

/** Step 1: the address, then Continue. */
async function continueAs(email: string, labels = { email: /email/i, next: "Continue" }) {
  await userEvent.type(screen.getByLabelText(labels.email), email);
  await userEvent.click(screen.getByRole("button", { name: labels.next }));
}

function renderSignInPage(props = {}) {
  return render(
    <AuthProvider>
      <SignInPage {...props} />
    </AuthProvider>
  );
}

describe("SignInPage", () => {
  describe("form submission", () => {
    it("calls login with email and password", async () => {
      mockedService.login.mockResolvedValue(makeAuthResponse());
      renderSignInPage();

      await continueAs("test@example.com");
      await userEvent.type(await screen.findByLabelText(/password/i), "password123");
      await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

      await waitFor(() => {
        expect(mockedService.login).toHaveBeenCalledWith({
          email: "test@example.com",
          password: "password123",
        });
      });
    });

    it("ignores an unsafe callback and uses the product fallback", async () => {
      mockedService.login.mockResolvedValue(makeAuthResponse());
      mockedService.loadAuth
        .mockReturnValueOnce(null)
        .mockReturnValue(makeStoredAuth({
          user: {
            ...makeStoredAuth().user,
            effectivePermissions: [{
              permissionKey: "access.assignments.view",
              scope: "Tenant",
              label: "View administrator access",
              group: "Access",
              helperText: null,
              allowedScopes: ["Tenant"],
            }],
          },
        }));
      mockSearchParamGet.mockImplementation((key) =>
        key === "callbackUrl" ? "/\\evil.example" : null
      );
      renderSignInPage();

      await continueAs("admin@example.com");
      await userEvent.type(await screen.findByLabelText(/password/i), "password123");
      await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

      await waitFor(() => expect(mockLocationAssign).toHaveBeenCalledWith("/"));
    });

    it("displays errors on login failure", async () => {
      mockedService.login.mockRejectedValue(
        makeApiError(["Invalid email or password"])
      );
      renderSignInPage();

      await continueAs("test@example.com");
      await userEvent.type(await screen.findByLabelText(/password/i), "wrongpassword");
      await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

      await waitFor(() => {
        expect(screen.getByText(/invalid email or password/i)).toBeInTheDocument();
      });
    });

    it("sends another company's account on to its own address, signing nothing in here", async () => {
      const address = "http://acme.localhost:3000/auth/signin?email=lina%40acme.example";
      mockedService.login.mockRejectedValue(
        new ApiError(409, "Conflict", ["This account signs in at its own address."], null, { code: "other_company", address })
      );
      renderSignInPage();

      await continueAs("lina@acme.example");
      await userEvent.type(await screen.findByLabelText(/password/i), "Member@123456");
      await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

      await waitFor(() => expect(mockLocationAssign).toHaveBeenCalledWith(address));
      expect(mockedService.persistAuth).not.toHaveBeenCalled();
    });
  });

  describe("the Fusion team's sign-in (B-878)", () => {
    it("sends someone from a company on: to its address when known, else to the companies' sign-in", async () => {
      const address = "http://acme.localhost:3000/auth/signin?email=lina%40acme.example";
      answerDiscover({ password: false, passwordForAdministratorsOnly: false, providers: [], address });
      renderSignInPage({ team: true });

      await continueAs("lina@acme.example");

      await waitFor(() => expect(mockLocationAssign).toHaveBeenCalledWith(address));
      expect(screen.getByRole("link", { name: "Sign in to your company" })).toHaveAttribute("href", "/auth/company?email=lina%40acme.example");
    });
  });

  describe("single sign-on", () => {
    it("offers only the company's provider where it is required, with the password for administrators", async () => {
      answerDiscover({ password: false, passwordForAdministratorsOnly: true, providers: [{ key: "company", label: "Carthage Digital" }] });
      renderSignInPage();
      await continueAs("aicha@carthagedigital.tn");

      expect(await screen.findByRole("button", { name: /Continue with Carthage Digital/ })).toBeInTheDocument();
      expect(screen.queryByLabelText(/password/i)).toBeNull();
      expect(screen.queryByRole("button", { name: /Microsoft/ })).toBeNull();

      await userEvent.click(screen.getByRole("button", { name: "Use your password" }));
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    });

    it("leaves for the provider and remembers where the person meant to go", async () => {
      answerDiscover({ password: true, passwordForAdministratorsOnly: false, providers: [{ key: "google", label: "Google" }] });
      mockSearchParamGet.mockImplementation((key) => (key === "callbackUrl" ? "/core/people" : null));
      renderSignInPage();
      await continueAs("nour@gmail.com");

      await userEvent.click(await screen.findByRole("button", { name: /Continue with Google/ }));

      await waitFor(() => expect(mockLocationAssign).toHaveBeenCalledWith("https://login.example/authorize?state=x"));
      const started = fetchMock.mock.calls.find(([url]) => String(url).includes("/identity/sso/flows"));
      expect(JSON.parse(String((started?.[1] as RequestInit).body))).toEqual({ purpose: "signIn", provider: "google", email: "nour@gmail.com" });
      expect(window.sessionStorage.getItem("fusion_sso_next")).toBe("/core/people");
    });

    it("says why a provider sign-in was refused, back on step 2 for the same address", async () => {
      window.sessionStorage.setItem("fusion_sso_refusal", JSON.stringify({
        code: "no_account", provider: "company", company: "Carthage Digital", email: "sami@carthagedigital.tn",
      }));
      renderSignInPage();

      expect(await screen.findByText("sami@carthagedigital.tn")).toBeInTheDocument();
      expect(screen.getByText("There's no Fusion account for sami@carthagedigital.tn.")).toBeInTheDocument();
      expect(screen.getByText("If you were invited, open the link in your invitation email.")).toBeInTheDocument();
      expect(window.sessionStorage.getItem("fusion_sso_refusal")).toBeNull();
    });
  });
});
