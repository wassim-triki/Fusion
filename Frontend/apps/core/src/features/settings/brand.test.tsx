import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { FusionSettingsSection, FusionTenantSummaryDto } from "@repo/api";
import type * as Api from "@repo/api";
import type * as ApiQuery from "@repo/api/query";

const mocks = vi.hoisted(() => ({
  summary: undefined as FusionTenantSummaryDto | undefined,
  save: vi.fn(),
  message: { text: null as string | null, authorName: null as string | null, at: null as string | null },
  saveMessage: vi.fn(),
}));

vi.mock("@repo/api/query", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiQuery>();
  return {
    ...actual,
    useTenantSummary: () => ({ data: mocks.summary, error: null, refetch: vi.fn() }),
    useWelcomeMessage: () => ({ data: mocks.message, error: null, refetch: vi.fn() }),
  };
});

vi.mock("@repo/auth", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useAuth: () => ({ user: { fullName: "Amira Khelifi" } }),
}));

vi.mock("@repo/api", async (importOriginal) => {
  const actual = await importOriginal<typeof Api>();
  return {
    ...actual,
    createCompanyBrandApi: () => ({ save: mocks.save, company: vi.fn() }),
    createCompanyHomeApi: () => ({ saveWelcomeMessage: mocks.saveMessage }),
  };
});

import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import { loadCoreMessages } from "@/i18n/messages";
import { BrandSettings } from "./sections/brand";

const en = await loadCoreMessages("en");

class Observer {
  observe() {}
  disconnect() {}
}

const SUMMARY: FusionTenantSummaryDto = {
  tenantId: "t-carthage",
  name: "Carthage Digital Group",
  slug: "carthage",
  brandColor: null,
  logoUrl: null,
  language: "en",
};

/** What a company that changed nothing sends: Fusion's look, every text Fusion's. */
const FUSION_LOOK = {
  sidebarStyle: "graphite",
  cover: "none",
  coverPattern: null,
  coverLayout: "beside",
  emailHeader: "left",
  signInHeadline: null,
  joinHeading: null,
  emailSender: null,
  invitationSubject: null,
  invitationHeading: null,
  invitationIntro: null,
  invitationButton: null,
  emailFooter: null,
};

function section(access: "view" | "manage"): FusionSettingsSection {
  return { id: "brand", label: "Brand", order: 1, path: "/core/settings/brand", access, lastChange: null };
}

function renderStudio(access: "view" | "manage") {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <IntlTestProvider messages={{ ...dsEn, ...en }}>
        <BrandSettings section={section(access)} />
      </IntlTestProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", Observer);
  mocks.summary = SUMMARY;
  mocks.save.mockReset();
  mocks.saveMessage.mockReset();
  mocks.message = { text: null, authorName: null, at: null };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Brand editor", () => {
  it("saves the panel's name, colour and language with the welcome line typed on the sign-in page", async () => {
    mocks.save.mockResolvedValue({ ...SUMMARY, name: "Carthage", brandColor: "#2f5fd0", language: "ar" });
    const user = userEvent.setup();
    renderStudio("manage");

    const name = screen.getByRole("textbox", { name: "Company name" });
    await user.clear(name);
    await user.type(name, "Carthage");
    await user.click(screen.getByRole("button", { name: "#2f5fd0" }));

    // The preview is the editor (B-591): the welcome line is typed where it shows.
    await user.click(screen.getByRole("radio", { name: "Sign-in" }));
    await user.click(screen.getByRole("button", { name: "Welcome line" }));
    await user.type(screen.getByRole("textbox", { name: "Welcome line" }), "Good to see you. ");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("img", { name: "Sign-in" })).toHaveTextContent("Good to see you.");

    await user.click(screen.getByRole("radio", { name: "العربية" }));
    expect(screen.getByRole("img", { name: "Sign-in" })).toHaveAttribute("dir", "rtl");
    expect(mocks.save).not.toHaveBeenCalled();
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith({
        name: "Carthage",
        color: "#2f5fd0",
        language: "ar",
        logo: "keep",
        logoPng: null,
        welcomeLine: "Good to see you.",
        look: FUSION_LOOK,
        coverPhoto: "keep",
        coverPhotoData: null,
      }),
    );
  }, 20_000);

  it("picks styles in the menu beside each part and types the invitation's words on the email, names as pills", async () => {
    mocks.save.mockResolvedValue(SUMMARY);
    const user = userEvent.setup();
    renderStudio("manage");

    await user.click(screen.getByRole("button", { name: "Sidebar" }));
    await user.click(screen.getByRole("radio", { name: "Tinted" }));
    await user.click(screen.getByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("radio", { name: "Sign-in" }));
    await user.click(screen.getByRole("button", { name: "Cover" }));
    await user.click(screen.getByRole("radio", { name: "Waves" }));
    await user.click(screen.getByRole("radio", { name: "On top" }));
    await user.click(screen.getByRole("button", { name: "Sign-in heading" }));
    const heading = screen.getByRole("textbox", { name: "Sign-in heading" });
    await user.clear(heading);
    await user.type(heading, "Hello, ");
    await user.click(screen.getByRole("button", { name: "Company" }));
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("radio", { name: "Invitation email" }));
    await user.click(screen.getByRole("button", { name: "Subject" }));
    const subject = screen.getByRole("textbox", { name: "Subject" });
    await user.clear(subject);
    await user.type(subject, "Join us, ");
    await user.click(screen.getByRole("button", { name: "First name" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("img", { name: "Invitation email" })).toHaveTextContent("Join us, Lina");
    await user.click(screen.getByRole("button", { name: "Email top" }));
    await user.click(screen.getByRole("radio", { name: "Colour band" }));

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith(
        expect.objectContaining({
          look: {
            ...FUSION_LOOK,
            sidebarStyle: "tinted",
            cover: "pattern",
            coverPattern: "waves",
            coverLayout: "behind",
            signInHeadline: "Hello, {company}",
            emailHeader: "band",
            invitationSubject: "Join us, {first}",
          },
          coverPhoto: "keep",
        }),
      ),
    );
  }, 20_000);

  it("writes the welcome message on the welcome itself and saves only the message to Core HR", async () => {
    mocks.message = { text: "Start with your photo.", authorName: "Amira Khelifi", at: "2026-11-17T08:00:00Z" };
    mocks.saveMessage.mockResolvedValue({ text: "Start with your photo. Ask me anything.", authorName: "Amira Khelifi", at: null });
    const user = userEvent.setup();
    renderStudio("manage");
    await user.click(screen.getByRole("radio", { name: "Welcome" }));
    const welcome = screen.getByRole("img", { name: "Welcome" });
    expect(welcome).toHaveTextContent("“Start with your photo.”");
    expect(welcome).toHaveTextContent("Amira Khelifi");
    await user.click(screen.getByRole("button", { name: "Welcome message" }));
    await user.type(screen.getByRole("textbox", { name: "Welcome message" }), " Ask me anything.");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(mocks.saveMessage).toHaveBeenCalledWith("Start with your photo. Ask me anything."));
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("shows a view-only reader the brand without anything to change", () => {
    renderStudio("view");
    expect(screen.getByText("View only")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Home" })).toHaveTextContent("Carthage Digital Group");
    expect(screen.queryByRole("button", { name: "Sidebar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
  });
});
