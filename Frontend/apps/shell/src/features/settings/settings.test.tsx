import {
  cleanup,
  fireEvent,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NotificationPreferences } from "@repo/api";
import { renderWithIntl as render } from "@/test/intl";
import { Notifications } from "./notifications";
import { Preferences } from "./preferences";

const mocks = vi.hoisted(() => ({
  theme: "light",
  setTheme: vi.fn(),
  language: "en" as "en" | "fr",
  setLanguage: vi.fn<(next: "en" | "fr") => Promise<void>>(),
  preferences: undefined as NotificationPreferences | undefined,
  corePreferences: undefined as NotificationPreferences | undefined,
  mutate: vi.fn(),
  invalidateQueries: vi.fn(),
  alerts: { popups: true, sound: true },
  saveAlerts: vi.fn<(change: { popups?: boolean; sound?: boolean }) => Promise<void>>(async () => {}),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));

vi.mock("@repo/ds/shell", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useTheme: () => ({ theme: mocks.theme, setTheme: mocks.setTheme }),
}));

vi.mock("@repo/auth", () => ({
  useLanguage: () => [mocks.language, mocks.setLanguage, false],
  useNotificationAlerts: () => ({ alerts: mocks.alerts, save: mocks.saveAlerts, saving: false }),
}));

vi.mock("@repo/api/query", () => ({
  useNotificationPreferences: (module: "core" | "performance") =>
    module === "core"
      ? { data: mocks.corePreferences, isPending: false, isError: false, error: null, refetch: vi.fn() }
      : {
          data: mocks.preferences,
          isPending: !mocks.preferences,
          isError: false,
          error: null,
          refetch: vi.fn(),
        },
  useUpdateNotificationPreferences: () => ({
    mutate: mocks.mutate,
    isPending: false,
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.corePreferences = undefined;
});

/**
 * Preferences as the app runs it: a saved language becomes the account's, and the next render (router.refresh)
 * reads the new language's catalogue.
 */
describe("Preferences", () => {
  afterEach(() => {
    mocks.language = "en";
  });

  it("binds appearance to the device theme and confirms with Saved", () => {
    render(<Preferences />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Preferences" })
    ).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "Light" }).getAttribute("aria-checked")
    ).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(mocks.setTheme).toHaveBeenCalledWith("dark");
    expect(screen.getByRole("status").textContent).toContain("Saved");
  });
});

const PREFERENCES: NotificationPreferences = {
  emailAddress: "aicha.bouazizi@example.test",
  version: 4,
  groups: [
    {
      key: "plans-and-goals",
      label: "Plans and goals",
      summary:
        "Your plan approved or returned, updates asked of you, development goals added",
      email: true,
      locked: false,
      count: 4,
      items: [
        {
          label: "Your plan approved or returned",
          team: false,
          always: false,
          count: 2,
        },
      ],
    },
    {
      key: "one-on-ones",
      label: "1:1s",
      summary: "A 1:1 started or moved, actions assigned to you",
      email: false,
      locked: false,
      count: 3,
      items: [
        {
          label: "A 1:1 started or moved",
          team: false,
          always: false,
          count: 2,
        },
      ],
    },
    {
      key: "reviews-and-calibration",
      label: "Reviews and calibration",
      summary: "Reviews to write, peers to approve, your own review",
      email: true,
      locked: false,
      count: 13,
      items: [
        {
          label: "A review to write opens",
          team: true,
          always: false,
          count: 1,
        },
        {
          label: "A review of yours is due tomorrow or late",
          team: false,
          always: true,
          count: 1,
        },
      ],
    },
    {
      key: "deadline-reminders",
      label: "Deadline reminders",
      summary: "Something of yours is due soon or late",
      email: true,
      locked: true,
      count: 1,
      items: [
        {
          label: "A review of yours is due tomorrow or late",
          team: false,
          always: true,
          count: 1,
        },
      ],
    },
  ],
};

describe("Notifications", () => {
  it("shows where email goes, a switch per group and what the company requires", () => {
    mocks.preferences = PREFERENCES;
    render(<Notifications />);
    expect(screen.getByText("aicha.bouazizi@example.test")).toBeTruthy();
    expect(
      screen
        .getByRole("switch", { name: "Email for Plans and goals" })
        .getAttribute("aria-checked")
    ).toBe("true");
    expect(
      screen
        .getByRole("switch", { name: "Email for 1:1s" })
        .getAttribute("aria-checked")
    ).toBe("false");
    expect(
      screen.queryByRole("switch", { name: "Email for Deadline reminders" })
    ).not.toBeTruthy();
    expect(screen.getAllByText("Required").length).toBeGreaterThan(0);
  });

  it("turns pop-ups and their sound on and off on the account", () => {
    mocks.preferences = PREFERENCES;
    render(<Notifications />);
    expect(screen.getByRole("switch", { name: "Pop-ups" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("switch", { name: "Sound" }));
    expect(mocks.saveAlerts).toHaveBeenCalledWith({ sound: false });
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  });

  it("saves the whole set of groups turned off when one switch changes", () => {
    mocks.preferences = PREFERENCES;
    render(<Notifications />);
    fireEvent.click(
      screen.getByRole("switch", { name: "Email for Plans and goals" })
    );
    expect(mocks.mutate).toHaveBeenCalledWith(
      { expectedVersion: 4, emailOff: ["plans-and-goals", "one-on-ones"] },
      expect.anything()
    );
  });
});
