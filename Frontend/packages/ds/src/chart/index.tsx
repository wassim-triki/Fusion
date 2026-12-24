"use client";

import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent, type RefCallback } from "react";
import { useTranslations } from "next-intl";
import { cn } from "../lib/utils";
import { Minus, Plus } from "../icons";

export interface DragHandlers {
  /** Every move past the click threshold. */
  move: (event: PointerEvent) => void;
  /** Once, however the press ends. `released`: the button came up; false when the press was lost, so nothing may be dropped. */
  end: (released: boolean) => void;
}

/**
 * Follows a press until it ends. The release isn't always reported: another window can take it, a context menu or the
 * browser's own drag can take the press over. So losing any of those ends it too, and so does a move with the button up.
 * Returns a function that drops the press.
 */
export function trackDrag(event: ReactPointerEvent, { move, end }: DragHandlers): () => void {
  const { pointerId, clientX, clientY } = event;
  const listeners = new AbortController();
  let past = false;
  const finish = (released: boolean) => {
    if (listeners.signal.aborted) return;
    listeners.abort();
    end(released);
  };
  const on = <K extends keyof WindowEventMap>(type: K, handle: (e: WindowEventMap[K]) => void) =>
    window.addEventListener(type, handle, { signal: listeners.signal });
  on("pointermove", (e) => {
    if (e.pointerId !== pointerId) return;
    if (!(e.buttons & 1)) return finish(false);
    past ||= Math.hypot(e.clientX - clientX, e.clientY - clientY) > 5;
    if (past) move(e);
  });
  on("pointerup", (e) => { if (e.pointerId === pointerId) finish(true); });
  on("pointercancel", (e) => { if (e.pointerId === pointerId) finish(false); });
  on("contextmenu", () => finish(false));
  on("blur", () => finish(false));
  return () => finish(false);
}

/**
 * A chart canvas (B-183, shared since B-709 by the org chart and Performance's Who's in): a stage that pans on drag and zooms around the pointer, and a world
 * moved by a camera straight on the element, not through React. The people chart and the structure both draw on it.
 * `panelWidth` is the room a side panel takes on the right, so fits centre in what stays visible.
 */
export function useChartCamera(panelWidth: number) {
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const cam = useRef<Camera>({ x: 0, y: 0, s: 1 });
  const flight = useRef(0);
  const zoomText = useRef<HTMLElement | null>(null);
  const dropPress = useRef<(() => void) | null>(null);
  /** Set once a pointer moves past the click threshold: a drag never counts as a click on what it started on. */
  const dragged = useRef(false);

  // The zoom read and the grabbing cursor are written straight on the elements: as state, each redrew every card.
  const writeZoom = useCallback(() => {
    if (zoomText.current) zoomText.current.textContent = `${Math.round(cam.current.s * 100)}%`;
  }, []);
  /** Ref for the element that reads the zoom. */
  const zoomLabel = useCallback((element: HTMLElement | null) => {
    zoomText.current = element;
    writeZoom();
  }, [writeZoom]);

  const applyCam = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    world.style.transform = `translate(${cam.current.x}px, ${cam.current.y}px) scale(${cam.current.s})`;
    writeZoom();
  }, [writeZoom]);

  /** `inOut` eases both ends, for long reveals; `out` lands softly, for jumps the person asked for. */
  const flyTo = useCallback((target: Camera, ms = 560, ease: "out" | "inOut" = "out") => {
    cancelAnimationFrame(flight.current);
    const from = { ...cam.current };
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      const e = ease === "out" ? 1 - Math.pow(1 - k, 3) : k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      cam.current = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, s: from.s + (target.s - from.s) * e };
      applyCam();
      if (k < 1) flight.current = requestAnimationFrame(step);
    };
    flight.current = requestAnimationFrame(step);
  }, [applyCam]);

  /** Places the camera at once: entry framings, which an animation frame cancelled on remount would otherwise lose. */
  const jumpTo = useCallback((target: Camera) => {
    cancelAnimationFrame(flight.current);
    cam.current = target;
    applyCam();
  }, [applyCam]);

  const viewport = useCallback((): Viewport => {
    const rect = stageRef.current?.getBoundingClientRect();
    const width = rect?.width ?? 1200, height = rect?.height ?? 700;
    // On a phone the panel lies along the bottom: the room left is above it, not beside it.
    if (window.innerWidth < 640) return { width, height: panelWidth ? height * 0.36 : height, panel: 0 };
    return { width, height, panel: panelWidth };
  }, [panelWidth]);

  const zoomBy = useCallback((factor: number, cx?: number, cy?: number) => {
    const v = viewport();
    const px = cx ?? (v.width - v.panel) / 2;
    const py = cy ?? v.height / 2;
    const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cam.current.s * factor));
    const k = s / cam.current.s;
    cancelAnimationFrame(flight.current);
    cam.current = { s, x: px - (px - cam.current.x) * k, y: py - (py - cam.current.y) * k };
    applyCam();
  }, [applyCam, viewport]);

  // Wheel zooms around the pointer; overlays (panels, menus) keep their own scroll.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      if ((event.target as HTMLElement).closest("[data-oc-overlay]")) return;
      event.preventDefault();
      const rect = stage.getBoundingClientRect();
      zoomBy(event.deltaY < 0 ? 1.12 : 0.89, event.clientX - rect.left, event.clientY - rect.top);
    };
    // Two fingers zoom around the point between them.
    let apart = 0;
    const onTouch = (event: TouchEvent) => {
      const [a, b] = [event.touches[0], event.touches[1]];
      if (!a || !b || (event.target as HTMLElement).closest("[data-oc-overlay]")) { apart = 0; return; }
      const now = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const rect = stage.getBoundingClientRect();
      if (apart && now) zoomBy(now / apart, (a.clientX + b.clientX) / 2 - rect.left, (a.clientY + b.clientY) / 2 - rect.top);
      apart = now;
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) stage.addEventListener(type, onTouch, { passive: true });
    return () => {
      stage.removeEventListener("wheel", onWheel);
      for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) stage.removeEventListener(type, onTouch);
    };
  }, [zoomBy]);

  useEffect(() => () => {
    cancelAnimationFrame(flight.current);
    dropPress.current?.();
  }, []);

  /** Follows a press on the canvas, panning or carrying a card, and keeps `dragged` for the click that comes after it. */
  const startDrag = useCallback((event: ReactPointerEvent, { move, end }: DragHandlers) => {
    dropPress.current?.();
    dragged.current = false;
    dropPress.current = trackDrag(event, {
      move: (e) => {
        dragged.current = true;
        move(e);
      },
      end: (released) => {
        end(released);
        // The click this press makes comes right after it, or never when it ended off the chart: the next one is a real click.
        window.setTimeout(() => { dragged.current = false; });
      },
    });
  }, []);

  /** Drag on the empty stage pans the world; the stage carries `data-panning` meanwhile. */
  const startPan = useCallback((event: ReactPointerEvent) => {
    if (event.button !== 0) return;
    cancelAnimationFrame(flight.current);
    let last = { x: event.clientX, y: event.clientY };
    const stage = stageRef.current;
    startDrag(event, {
      move: (e) => {
        stage?.setAttribute("data-panning", "");
        // From the last move, not the press: a wheel zoom on the way moves the camera too.
        cam.current = { ...cam.current, x: cam.current.x + e.clientX - last.x, y: cam.current.y + e.clientY - last.y };
        last = { x: e.clientX, y: e.clientY };
        applyCam();
      },
      end: () => stage?.removeAttribute("data-panning"),
    });
  }, [applyCam, startDrag]);

  return { stageRef, worldRef, cam, zoomLabel, dragged, flyTo, jumpTo, zoomBy, viewport, startPan, startDrag };
}

/** A bar floating over a chart: every control on the canvas sits in one of these. Place it with `className`. */
export const chartBar =
  // eslint-disable-next-line no-restricted-syntax -- wraps control buttons at p-1: their corner plus that padding
  "absolute z-10 flex h-11 cursor-default items-center gap-0.5 rounded-[calc(var(--corner-control)+4px)] bg-popover p-1 shadow-[0_1px_2px_rgb(20_20_45/0.06),0_8px_24px_-12px_rgb(20_20_45/0.28)] select-none";
/** A button in a chart's bar. */
export const chartBarButton =
  "inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-control px-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors hover:bg-inlay focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-inlay [&_svg]:size-4 [&_svg]:shrink-0";

/** Zoom out, the zoom itself (a press shows everything) and in: the same corner on every chart. */
export function ChartZoomControls({ label, onZoom, onFit }: {
  /** The camera's `zoomLabel`. */
  label: RefCallback<HTMLElement>;
  onZoom: (factor: number) => void;
  onFit: () => void;
}) {
  const t = useTranslations("ds.chart.zoom");
  return (
    <div data-oc-overlay className={cn(chartBar, "start-3.5 bottom-3.5")}>
      <button type="button" aria-label={t("out")} title={t("out")} onClick={() => onZoom(0.8)} className={chartBarButton}><Minus /></button>
      <button type="button" aria-label={t("fit")} title={t("fit")} onClick={onFit} className={cn(chartBarButton, "w-14 tabular-nums")}><span ref={label} /></button>
      <button type="button" aria-label={t("in")} title={t("in")} onClick={() => onZoom(1.25)} className={chartBarButton}><Plus /></button>
    </div>
  );
}

// ── Geometry ──

/** Orthogonal line with soft corners (radius 12). */
export function elbow(x1: number, y1: number, x2: number, y2: number, my: number): string {
  if (Math.abs(x2 - x1) < 1) return `M${x1},${y1}V${y2}`;
  const r = Math.min(12, Math.abs(x2 - x1) / 2, Math.abs(my - y1), Math.abs(y2 - my));
  const dx = Math.sign(x2 - x1);
  return `M${x1},${y1}V${my - r}Q${x1},${my} ${x1 + dx * r},${my}H${x2 - dx * r}Q${x2},${my} ${x2},${my + r}V${y2}`;
}

export interface Bounds { x0: number; y0: number; x1: number; y1: number }

export interface Camera { x: number; y: number; s: number }
export interface Viewport { width: number; height: number; panel: number }

export const MIN_ZOOM = 0.12;
export const MAX_ZOOM = 1.6;

/** Fit everything, centred, never above `maxS`. */
export function fitTo(b: Bounds, v: Viewport, maxS = 1, pad = 36): Camera {
  const width = v.width - v.panel;
  const s = Math.max(MIN_ZOOM, Math.min(maxS, (width - pad * 2) / (b.x1 - b.x0), (v.height - pad * 2) / (b.y1 - b.y0)));
  return { s, x: (width - (b.x1 - b.x0) * s) / 2 - b.x0 * s, y: Math.max(pad, (v.height - (b.y1 - b.y0) * s) / 2) - b.y0 * s };
}

/** Around someone opens at full size, top-aligned: pan down for the rest. */
export function fitTop(b: Bounds, v: Viewport, pad = 40): Camera {
  const width = v.width - v.panel;
  const s = Math.max(MIN_ZOOM, Math.min(1, (width - pad * 2) / (b.x1 - b.x0)));
  const tall = (b.y1 - b.y0) * s > v.height - pad * 2;
  return { s, x: (width - (b.x1 - b.x0) * s) / 2 - b.x0 * s, y: tall ? pad + 10 - b.y0 * s : (v.height - (b.y1 - b.y0) * s) / 2 - b.y0 * s };
}

export function centerOn(n: { x: number; y: number; w: number; h: number }, v: Viewport, s: number): Camera {
  return { s, x: (v.width - v.panel) / 2 - (n.x + n.w / 2) * s, y: v.height / 2 - (n.y + n.h / 2) * s };
}
