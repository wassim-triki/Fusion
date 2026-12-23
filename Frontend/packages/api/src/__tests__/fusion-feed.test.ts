import { describe, expect, it, vi } from "vitest";
import { connectFusionFeed, readStreamEvents } from "../fusion-feed";

function streamResponse(chunks: string[], status = 200): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/event-stream" },
  });
}

describe("readStreamEvents", () => {
  it("reads complete events and keeps a split one for the next chunk", () => {
    const first = readStreamEvents(
      "retry: 5000\nevent: ready\ndata: {}\n\n: ping\n\nevent: chan"
    );
    expect(first.events).toEqual(["ready"]);
    const second = readStreamEvents(`${first.rest}ged\ndata: {}\n\n`);
    expect(second.events).toEqual(["changed"]);
    expect(second.rest).toBe("");
  });
});

describe("connectFusionFeed", () => {
  it("refetches on each change, and once after it reconnects, but not on the first open", async () => {
    const responses = [
      streamResponse([
        "event: ready\ndata: {}\n\n",
        "event: changed\ndata: {}\n\n",
      ]),
      streamResponse(["event: ready\ndata: {}\n\n"]),
    ];
    const opened: AbortSignal[] = [];
    let stop: () => void = () => {};
    const onChange = vi.fn();
    const connected: boolean[] = [];
    const done = new Promise<void>((resolve) => {
      stop = connectFusionFeed(
        async (signal) => {
          opened.push(signal);
          const next = responses.shift();
          if (!next) {
            resolve();
            return new Promise<Response>(() => {});
          }
          return next;
        },
        { onChange, onConnected: (value) => connected.push(value) },
        { sleep: async () => {} }
      );
    });

    await done;
    stop();
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(connected).toEqual([true, false, true, false]);
    expect(opened.at(-1)?.aborted).toBe(true);
  });

  it("lets go of its connection while the tab is hidden, and catches up when it is back in view", async () => {
    const tab = Object.assign(new EventTarget(), { hidden: false });
    vi.stubGlobal("document", tab);
    const show = (visible: boolean) => {
      tab.hidden = !visible;
      tab.dispatchEvent(new Event("visibilitychange"));
    };
    const opened: AbortSignal[] = [];
    const onChange = vi.fn();
    const stop = connectFusionFeed(
      async (signal) => {
        opened.push(signal);
        return new Response(new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("event: ready\ndata: {}\n\n"));
            signal.addEventListener("abort", () => controller.error(new Error("aborted")));
          },
        }));
      },
      { onChange, onConnected: () => {} },
      { sleep: async () => {} }
    );
    await vi.waitFor(() => expect(opened).toHaveLength(1));
    show(false);
    await vi.waitFor(() => expect(opened[0]!.aborted).toBe(true));
    expect(opened).toHaveLength(1);
    expect(onChange).not.toHaveBeenCalled();
    show(true);
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(opened).toHaveLength(2);
    stop();
    vi.unstubAllGlobals();
  });

  it("backs off while the module refuses or is down", async () => {
    const waits: number[] = [];
    let calls = 0;
    let stop: () => void = () => {};
    await new Promise<void>((resolve) => {
      stop = connectFusionFeed(
        async () => {
          calls += 1;
          if (calls === 4) resolve();
          if (calls === 2) throw new TypeError("network");
          return streamResponse([], 401);
        },
        { onChange: vi.fn(), onConnected: vi.fn() },
        {
          sleep: async (ms) => {
            waits.push(ms);
          },
        }
      );
    });
    stop();
    expect(waits.slice(0, 3)).toEqual([1_000, 2_000, 4_000]);
  });

  it("stops asking when the module says there is no feed (204)", async () => {
    let calls = 0;
    const sleep = vi.fn(async () => {});
    connectFusionFeed(
      async () => {
        calls += 1;
        return new Response(null, { status: 204 });
      },
      { onChange: vi.fn(), onConnected: vi.fn() },
      { sleep }
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toBe(1);
    expect(sleep).not.toHaveBeenCalled();
  });
});
