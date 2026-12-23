import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Toaster } from "../components/ui/sonner";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import { toast, WORKING_AFTER_MS } from "./toast";

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
/** The messages on screen, leaving the ones on their way out. */
const said = () => [...document.querySelectorAll("[data-sonner-toast][data-removed='false'][data-visible='true']")].map((el) => el.querySelector("[data-tone]")?.textContent);

beforeEach(() => void vi.useFakeTimers());
afterEach(async () => {
  toast.dismiss("kept");
  await pass(20_000);
  cleanup();
  vi.useRealTimers();
});

describe("Fusion's one message", () => {
  it("shows one at a time: a new one takes the place of the last, then leaves by itself", async () => {
    render(<Toaster />);
    toast.success("Saved");
    await pass(50);
    toast.success("Sent to Karim");
    await pass(50);
    expect(said()).toEqual(["Sent to Karim"]);
    await pass(3000);
    expect(said()).toEqual([]);
  });

  it("brings back a message that needs an answer, and its answer can speak under the same name", async () => {
    render(<Toaster />);
    const again = vi.fn(() => void toast.success("Saved", { id: "kept" }));
    toast.error("Couldn't save", { id: "kept", duration: Infinity, action: { label: "Retry", onClick: again } });
    await pass(50);
    toast.success("Copied");
    await pass(50);
    expect(said()).toEqual(["Copied"]);
    await pass(3000);
    expect(said()).toEqual(["Couldn't saveRetry"]);

    const retry = screen.getByRole("button", { name: "Retry" });
    fireEvent.click(retry);
    fireEvent.click(retry);
    expect(again).toHaveBeenCalledTimes(1);
    await pass(400);
    expect(said()).toEqual(["Saved"]);
  });

  it("says work is under way only once it takes a moment", async () => {
    render(<Toaster />);
    toast.loading("Saving…", { id: "work" });
    await pass(WORKING_AFTER_MS / 2);
    toast.success("Saved", { id: "work" });
    await pass(WORKING_AFTER_MS);
    expect(said()).toEqual(["Saved"]);
    toast.loading("Saving…", { id: "work" });
    await pass(WORKING_AFTER_MS + 50);
    expect(said()).toEqual(["Saving…"]);
    toast.dismiss("work");
    await pass(300);
    expect(said()).toEqual([]);
  });

  it("keeps an open dialog open while its button is pressed", async () => {
    const onOpenChange = vi.fn();
    const undo = vi.fn();
    render(<><Dialog open onOpenChange={onOpenChange}><DialogContent aria-describedby={undefined}><DialogTitle>Goal</DialogTitle></DialogContent></Dialog><Toaster /></>);
    toast.success("Goal removed", { action: { label: "Undo", onClick: undo } });
    await pass(50);
    const button = screen.getByText("Undo");
    fireEvent.pointerDown(button);
    fireEvent.click(button);
    await pass(50);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
    await pass(50);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
