import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import type * as Invitations from "../invite/invitations";
import { afterEach, expect, it, vi } from "vitest";
import authEn from "../messages/en.json";
import { InviteBoard, InviteSend, InvitesSent, useInvite } from "../invite";

const person = (id: string, name: string, manager: string | null, state = "NotInvited") => ({
  employeeId: id, employeeKey: id, displayName: name, manager: manager ? { employeeKey: manager } : null,
  unitName: "Design", place: null, jobTitle: null, photoUrl: null, startingSoon: false, signIn: { state },
});
const mocks = vi.hoisted(() => ({ send: vi.fn(), people: [] as unknown[] }));

vi.mock("../auth-context", async (original) => ({ ...(await original<object>()), useAuth: () => ({ user: {}, isLoading: false, isAuthenticated: true }) }));
vi.mock("../roles", async (original) => ({ ...(await original<object>()), canManageWorkforceAccess: () => true }));
vi.mock("../company-setup", async (original) => ({
  ...(await original<object>()),
  useCompanySetup: () => ({
    show: true,
    guide: { steps: [{ key: "company", done: true }, { key: "organization", done: true }, { key: "roles", done: true }, { key: "invite", done: false }] },
  }),
}));
vi.mock("../invite/invitations", async (original) => ({
  ...(await original<typeof Invitations>()),
  useInvitationPlan: () => ({ data: { notSignedIn: 3, managers: 1, joinersOnFirstDay: 0, scheduled: [] }, isLoading: false, error: null }),
  useInvitationMutations: () => ({ send: { mutateAsync: mocks.send, isLoading: false }, cancel: { mutateAsync: vi.fn(), isLoading: false } }),
}));
vi.mock("@repo/api/query", async (original) => ({
  ...(await original<object>()),
  usePhotos: () => new Map(),
  useTenantSummary: () => ({ data: undefined }),
  useApiQuery: (key: readonly unknown[]) => ({ data: key.includes("directory") ? { people: mocks.people } : undefined, isLoading: false, error: null }),
}));

function Page({ onSetup }: { onSetup: () => void }) {
  const invite = useInvite();
  return (
    <IntlTestProvider locale="en" messages={{ ...dsEn, ...authEn }}>
      <InviteSend invite={invite} />
      <InviteBoard invite={invite} />
      <InvitesSent moment={invite.moment} without={invite.groups.noEmail} onSetup={onSetup} />
    </IntlTestProvider>
  );
}

afterEach(() => { cleanup(); vi.useRealTimers(); });

it("invites the people picked by face, held to send, and finishes the setup from the moment", async () => {
  mocks.people = [person("a", "Amira Khelifi", null, "SignsIn"), person("n", "Nadia Trabelsi", "a"), person("k", "Karim Mansour", "n"), person("o", "Oussama Riahi", "n"), person("x", "Lina Sassi", "n", "NoEmail")];
  mocks.send.mockResolvedValue({ invited: 2, linked: 0, notSent: 0, scheduled: null });
  const onSetup = vi.fn();
  render(<Page onSetup={onSetup} />);
  expect(screen.getByRole("button", { name: "Hold to invite 3 people" })).toBeTruthy();
  expect(screen.getByText("Lina Sassi has no work email")).toBeTruthy();

  fireEvent.click(screen.getByRole("radio", { name: /Choose people/ }));
  expect((screen.getByRole("button", { name: "Choose people" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox", { name: "Karim Mansour" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Oussama Riahi" }));

  vi.useFakeTimers();
  const send = screen.getByRole("button", { name: "Hold to invite 2 people" });
  fireEvent.pointerDown(send, { button: 0 });
  await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
  expect(mocks.send).toHaveBeenCalledWith({ audience: "Chosen", employeeIds: ["k", "o"], sendAt: null });
  expect(screen.getByText("4 of 4")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "See who's invited" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Finish the setup" }));
  expect(onSetup).toHaveBeenCalledOnce();
});
