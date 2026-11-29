"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { Slider } from "../components/ui/slider";
import { ZoomIn, ZoomOut } from "../icons";

/** The crop window, in CSS pixels. */
export const CROP_VIEW = 280;
const MAX_ZOOM = 4;
const KEY_STEP = 8;

export interface Crop {
  zoom: number;
  /** The image centre's offset from the window's centre, in window pixels. */
  x: number;
  y: number;
}

/** The image's scale in the window: it covers the window at zoom 1. */
const scaleOf = (image: HTMLImageElement, zoom: number) =>
  (CROP_VIEW / Math.min(image.naturalWidth, image.naturalHeight)) * zoom;

/** How far a logo may zoom out: to half the size at which it fits whole, leaving room around it. A photo always covers the window. */
export const minZoom = (image: HTMLImageElement, fit: boolean) =>
  fit
    ? (0.5 * Math.min(image.naturalWidth, image.naturalHeight)) /
      Math.max(image.naturalWidth, image.naturalHeight)
    : 1;

/** Keeps the image where it belongs: covering the window, or (zoomed out) inside it. */
export function clampCrop(
  image: HTMLImageElement,
  crop: Crop,
  fit = false
): Crop {
  const zoom = Math.max(minZoom(image, fit), Math.min(MAX_ZOOM, crop.zoom));
  const scale = scaleOf(image, zoom);
  const maxX = Math.abs(image.naturalWidth * scale - CROP_VIEW) / 2;
  const maxY = Math.abs(image.naturalHeight * scale - CROP_VIEW) / 2;
  return {
    zoom,
    x: Math.max(-maxX, Math.min(maxX, crop.x)),
    y: Math.max(-maxY, Math.min(maxY, crop.y)),
  };
}

/**
 * A square from (at, at) with `size` sides and squircle corners of radius `r`, matching the app's
 * `corner-shape: squircle`: each corner a cubic fitted to the quartic superellipse (handles at 0.909 r).
 */
function squircle(at: number, size: number, r: number): string {
  const end = at + size;
  const h = r * (1 - 0.909);
  return [
    `M ${at + r} ${at}`,
    `H ${end - r}`,
    `C ${end - h} ${at} ${end} ${at + h} ${end} ${at + r}`,
    `V ${end - r}`,
    `C ${end} ${end - h} ${end - h} ${end} ${end - r} ${end}`,
    `H ${at + r}`,
    `C ${at + h} ${end} ${at} ${end - h} ${at} ${end - r}`,
    `V ${at + r}`,
    `C ${at} ${at + h} ${at + h} ${at} ${at + r} ${at}`,
    "Z",
  ].join(" ");
}

/** Draws the window onto a square canvas of `output` pixels and encodes it; what the window leaves empty stays clear. */
export function renderCrop(
  image: HTMLImageElement,
  crop: Crop,
  output: number,
  type: "image/webp" | "image/png"
): Promise<Blob> {
  const ratio = output / CROP_VIEW;
  const scale = scaleOf(image, crop.zoom) * ratio;
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  const canvas = document.createElement("canvas");
  canvas.width = output;
  canvas.height = output;
  const context = canvas.getContext("2d");
  if (!context) return Promise.reject(new Error("Canvas unavailable"));
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    output / 2 + crop.x * ratio - width / 2,
    output / 2 + crop.y * ratio - height / 2,
    width,
    height
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Encoding failed"))),
      type,
      0.9
    )
  );
}

/** The image as the window shows it, at any size: the crop window itself and the small previews. */
export function Framed({
  image,
  crop,
  size,
}: {
  image: HTMLImageElement;
  crop: Crop;
  size: number;
}) {
  const ratio = size / CROP_VIEW;
  const scale = scaleOf(image, crop.zoom) * ratio;
  return (
    <img
      src={image.src}
      alt=""
      draggable={false}
      className="pointer-events-none absolute max-w-none select-none"
      style={{
        width: image.naturalWidth * scale,
        height: image.naturalHeight * scale,
        left: size / 2 + crop.x * ratio - (image.naturalWidth * scale) / 2,
        top: size / 2 + crop.y * ratio - (image.naturalHeight * scale) / 2,
      }}
    />
  );
}

/**
 * The photo editor's window (B-342 reuses it for logos): drag or arrow keys to position, a slider to zoom. A round
 * window for a person's photo; a rounded square over a checkerboard for a logo, which may zoom out to fit whole.
 */
export function CropWindow({
  image,
  crop,
  onCrop,
  shape,
  label,
  zoomLabel,
}: {
  image: HTMLImageElement;
  crop: Crop;
  onCrop: (crop: Crop) => void;
  shape: "round" | "square";
  label: string;
  zoomLabel: string;
}) {
  const fit = shape === "square";
  const drag = useRef<{
    pointer: number;
    x: number;
    y: number;
    crop: Crop;
  } | null>(null);
  const move = (next: Crop) => onCrop(clampCrop(image, next, fit));
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      crop,
    };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || start.pointer !== event.pointerId) return;
    move({
      ...start.crop,
      x: start.crop.x + event.clientX - start.x,
      y: start.crop.y + event.clientY - start.y,
    });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    }[event.key];
    if (!step) return;
    event.preventDefault();
    move({ ...crop, x: crop.x + step[0]!, y: crop.y + step[1]! });
  };
  const inset = 4;
  // Concentric with the frame's `rounded-surface` (36px in the squircle tier), drawn 1:1 at 280px.
  const corner = 36 - inset;
  return (
    <div className="grid justify-items-center gap-4">
      <div
        role="group"
        tabIndex={0}
        aria-label={label}
        className="relative cursor-grab touch-none overflow-hidden rounded-surface bg-inlay outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
        style={{
          width: CROP_VIEW,
          height: CROP_VIEW,
          ...(fit
            ? {
                background:
                  "repeating-conic-gradient(var(--inlay) 0 25%, var(--card) 0 50%) 0 0 / 20px 20px",
              }
            : {}),
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={onKeyDown}
      >
        <Framed image={image} crop={crop} size={CROP_VIEW} />
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full text-background/65"
          viewBox={`0 0 ${CROP_VIEW} ${CROP_VIEW}`}
        >
          <defs>
            <mask id={`crop-window-${shape}`}>
              <rect width={CROP_VIEW} height={CROP_VIEW} fill="white" />
              {fit ? (
                <path d={squircle(inset, CROP_VIEW - inset * 2, corner)} fill="black" />
              ) : (
                <circle
                  cx={CROP_VIEW / 2}
                  cy={CROP_VIEW / 2}
                  r={CROP_VIEW / 2 - inset}
                  fill="black"
                />
              )}
            </mask>
          </defs>
          <rect
            width={CROP_VIEW}
            height={CROP_VIEW}
            fill="currentColor"
            mask={`url(#crop-window-${shape})`}
          />
          {fit ? (
            <>
              <path
                d={squircle(inset, CROP_VIEW - inset * 2, corner)}
                fill="none"
                className="stroke-foreground/50"
                strokeWidth={1.5}
              />
              {[1, 2].map((third) => (
                <g key={third} className="stroke-foreground/25" strokeWidth={1}>
                  <line
                    x1={(CROP_VIEW * third) / 3}
                    x2={(CROP_VIEW * third) / 3}
                    y1={inset}
                    y2={CROP_VIEW - inset}
                  />
                  <line
                    y1={(CROP_VIEW * third) / 3}
                    y2={(CROP_VIEW * third) / 3}
                    x1={inset}
                    x2={CROP_VIEW - inset}
                  />
                </g>
              ))}
            </>
          ) : (
            <circle
              cx={CROP_VIEW / 2}
              cy={CROP_VIEW / 2}
              r={CROP_VIEW / 2 - inset}
              fill="none"
              className="stroke-foreground/50"
              strokeWidth={1.5}
            />
          )}
        </svg>
      </div>
      <div className="flex w-full max-w-[280px] items-center gap-3">
        <ZoomOut
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
        <Slider
          aria-label={zoomLabel}
          min={minZoom(image, fit)}
          max={MAX_ZOOM}
          step={0.01}
          value={[crop.zoom]}
          onValueChange={([zoom]) => move({ ...crop, zoom: zoom ?? 1 })}
        />
        <ZoomIn className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </div>
    </div>
  );
}
