"use client";

import { useEffect, useRef, useState } from "react";
import { asset } from "@/content";
import { cropStyle } from "./screen";

const MIN = 20;
const MAX = 98;
const SLANT = 18;
/** The overview down to the growth timeline, above the division cards (B-555). */
const CROP = { x: 0, y: 0, w: 1440, h: 648 };

/** The top screen split diagonally between light and dark on a yellow seam the visitor can drag (D-154). */
export function HeroStage({ alt, handleLabel }: { alt: string; handleLabel: string }) {
  const [p, setPRaw] = useState(62);
  const [flat, setFlat] = useState(false);
  const splitRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const setP = (next: number) => setPRaw(Math.max(MIN, Math.min(MAX, next)));

  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > 120) setFlat(true);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const fromEvent = (e: React.PointerEvent) => {
    const r = splitRef.current?.getBoundingClientRect();
    if (!r) return;
    const y = (e.clientY - r.top) / r.height;
    setP(((e.clientX - r.left) / r.width) * 100 + SLANT * y);
  };

  return (
    <div className={flat ? "stage flat" : "stage"}>
      <div
        ref={splitRef}
        className="shot split"
        style={{ "--p": `${p}%` } as React.CSSProperties}
        onPointerDown={(e) => {
          dragging.current = true;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // An inactive pointer can't be captured; the drag still follows it.
          }
          setFlat(true);
          fromEvent(e);
        }}
        onPointerMove={(e) => dragging.current && fromEvent(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <div className="crop" style={cropStyle(CROP)}>
          <img src={asset("/screens/dark/amira-core-front.jpg")} alt={alt} fetchPriority="high" />
        </div>
        <div className="crop lit" aria-hidden="true" style={cropStyle(CROP)}>
          <img src={asset("/screens/light/amira-core-front.jpg")} alt="" />
        </div>
        <svg className="seam-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line x1={p} y1="0" x2={p - SLANT} y2="100" />
        </svg>
        <button
          className="handle"
          type="button"
          role="slider"
          aria-label={handleLabel}
          aria-valuemin={MIN}
          aria-valuemax={MAX}
          aria-valuenow={Math.round(p)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              setP(p - 4);
              e.preventDefault();
            }
            if (e.key === "ArrowRight") {
              setP(p + 4);
              e.preventDefault();
            }
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" />
          </svg>
        </button>
      </div>
    </div>
  );
}
