import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NotificationBell, type NotificationBellItem } from "./notification-bell";

const now = new Date("2026-10-15T12:00:00Z");
const performance = { key: "performance", label: "Performance", status: "ready" as const };

function item(id: string, readAt: string | null = null): NotificationBellItem {
  return {
    id,
    module: "performance",
    title: `Nour submitted their plan ${id}`,
    context: "Ready for your review",
    actorName: "Nour Ben Ali",
    occurredAt: "2026-10-15T11:30:00Z",
    readAt,
  };
}

describe("NotificationBell", () => {
  it("marks unread notifications on the trigger", () => {
    render(
      <NotificationBell items={[item("1")]} unreadCount={1} modules={[performance]} onOpenItem={vi.fn()} onMarkAllRead={vi.fn()} now={now} />,
    );
    expect(screen.getByRole("button", { name: "Notifications, 1 unread" })).toBeInTheDocument();
    expect(screen.getByTestId("notification-unread-mark")).toBeInTheDocument();
  });

  it("opens an entry and offers to mark all read", async () => {
    const onOpenItem = vi.fn();
    const onMarkAllRead = vi.fn();
    render(
      <NotificationBell
        items={[item("1"), item("2", "2026-10-15T11:45:00Z")]}
        unreadCount={1}
        modules={[performance]}
        onOpenItem={onOpenItem}
        onMarkAllRead={onMarkAllRead}
        now={now}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    await userEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    expect(onMarkAllRead).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByText("Nour submitted their plan 1"));
    expect(onOpenItem).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }));
  });

  it("answers what waits in its row and reacts to praise in place", async () => {
    const approve = vi.fn();
    const onReact = vi.fn();
    const praise = {
      ...item("3"),
      kind: "PraiseReceived",
      badge: "praise" as const,
      title: "Hana Belhaj praised you",
      praise: { id: "p1", message: "Thanks for the launch", mine: [] },
    };
    const { rerender } = render(
      <NotificationBell
        items={[praise]}
        unreadCount={1}
        modules={[performance]}
        waiting={[{ key: "w1", title: "Nour submitted their plan", personName: "Nour Ben Ali", buttons: [{ label: "Approve", primary: true, onClick: approve }] }]}
        onOpenItem={vi.fn()}
        onMarkAllRead={vi.fn()}
        onReact={onReact}
        now={now}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    expect(screen.getByText("Waiting on you")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(approve).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "Celebrate" }));
    expect(onReact).toHaveBeenCalledWith(expect.objectContaining({ id: "3" }), "Celebrate", true);
    rerender(
      <NotificationBell
        items={[praise]}
        unreadCount={1}
        modules={[performance]}
        waiting={[{ key: "w1", title: "Nour submitted their plan", buttons: [], done: "Plan approved" }]}
        onOpenItem={vi.fn()}
        onMarkAllRead={vi.fn()}
        now={now}
      />,
    );
    expect(screen.getByText("Plan approved")).toBeInTheDocument();
  });

  it("pops up what arrives and opens it", async () => {
    const onOpenItem = vi.fn();
    const arrived = { ...item("9"), title: "Hana Belhaj gave you feedback", actorName: "Hana Belhaj", badge: "feedback" as const };
    render(
      <NotificationBell
        items={[arrived, item("1")]}
        unreadCount={2}
        modules={[performance]}
        onOpenItem={onOpenItem}
        onMarkAllRead={vi.fn()}
        arrival={{ seq: 1, items: [arrived] }}
        sound={false}
        now={now}
      />,
    );
    const popup = await screen.findByRole("status");
    expect(popup).toHaveTextContent("Hana Belhaj gave you feedback");
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(onOpenItem).toHaveBeenCalledWith(expect.objectContaining({ id: "9" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
