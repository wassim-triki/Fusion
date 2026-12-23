"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog, DialogContent } from "../components/ui/dialog";
import { PersonAvatar } from "../components/ui/person-avatar";

export { HoldButton } from "./hold-button";

/**
 * The moment after a big one-way act (B-715 launch, results out, invitations sent): a dialog over a soft band where the
 * people it reached pop in around a disc and drift, confetti bursts in the company's colours, then the title, a count
 * ticking up, two facts and the way on. The pieces are shared; each act writes its own words.
 */

/** Someone the act reached; `photo` is a displayable address (the app resolves photos that load through the API). */
export interface MomentFace {
  id: string;
  name: string;
  photo?: string | null;
  hue?: string;
}

/** The dialog every moment opens in: no close button, it leaves when the person chooses or clicks away. */
export function MomentDialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent showCloseButton={false} className="w-[min(32rem,calc(100vw-2rem))] max-w-none gap-0 overflow-hidden p-0 sm:max-w-none">
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** One fact under the title: a label over a big value. */
export function MomentFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-1 rounded-control bg-inlay px-5 py-4">
      <span className="type-control-strong text-foreground/75">{label}</span>
      <span className="type-display text-foreground">{children}</span>
    </div>
  );
}

/** A number that counts up from zero after `delay` ms, over `duration` ms, easing out. */
export function useCountUp(to: number, delay: number, duration: number) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start - delay) / duration));
      setValue(Math.round(to * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, delay, duration]);
  return value;
}

/** The rings' spread and the confetti's burst: at once, or when a waited-for act lands. */
function burst(root: HTMLElement) {
  const all = <T extends HTMLElement>(selector: string) => [...root.querySelectorAll<T>(selector)];
  all("[data-ring]").forEach((ring, i) =>
    ring.animate?.(
      [{ transform: "scale(1)", opacity: 0.5 }, { transform: "scale(2.6)", opacity: 0 }],
      { duration: 1300, delay: 320 + i * 320, easing: "ease-out", fill: "both" }
    )
  );
  all("[data-confetti]").forEach((bit, i, list) => {
    const angle = -Math.PI / 2 + (i / list.length - 0.5) * Math.PI * 1.7;
    const reach = 90 + ((i * 37) % 110);
    const dx = Math.cos(angle) * reach,
      dy = Math.sin(angle) * reach * 0.8;
    const spin = (i % 2 ? 1 : -1) * (360 + ((i * 53) % 360));
    bit.animate?.(
      [
        { transform: "translate(0,0) rotate(0) scale(0.4)", opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${spin / 2}deg) scale(1)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx * 1.25}px, ${dy + 190}px) rotate(${spin}deg) scale(0.9)`, opacity: 0 },
      ],
      { duration: 1700 + (i % 4) * 180, delay: 260 + (i % 6) * 30, easing: "cubic-bezier(.2,.7,.4,1)", fill: "both" }
    );
  });
}

/** Where the faces sit around the disc: an ellipse, the centre left clear, a little jitter so it reads as a crowd. */
const SPOTS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 2 ? 0.12 : -0.08);
  const reach = i % 3 === 0 ? 1 : i % 3 === 1 ? 0.78 : 0.9;
  return { x: 50 + Math.cos(angle) * 40 * reach, y: 50 + Math.sin(angle) * 36 * reach, big: i % 4 === 0 };
});

/**
 * The band: faces pop in and drift, the disc lands and its icon bobs, two rings spread, confetti bursts and falls.
 * `waiting`: the act is still running (sending 249 invitations): the rings keep pulsing and the confetti waits for the end.
 */
export function MomentStage({ faces, hues = [], icon, waiting = false }: { faces: MomentFace[]; hues?: string[]; icon: ReactNode; waiting?: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const shown = faces.slice(0, SPOTS.length);
  const waitedRef = useRef(waiting);
  const pulse = useRef<Animation[]>([]);

  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    const rings = [...root.querySelectorAll<HTMLElement>("[data-ring]")];
    if (waiting) {
      pulse.current = rings.map((ring, i) =>
        ring.animate?.([{ transform: "scale(1)", opacity: 0.5 }, { transform: "scale(2.6)", opacity: 0 }],
          { duration: 1300, delay: 320 + i * 650, iterations: Infinity, easing: "ease-out" })).filter(Boolean) as Animation[];
      return () => pulse.current.forEach((item) => item.cancel());
    }
    // Done after a wait: one last spread and the confetti.
    if (waitedRef.current) burst(root);
  }, [waiting]);

  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    const all = <T extends HTMLElement>(selector: string) => [...root.querySelectorAll<T>(selector)];
    root.querySelector<HTMLElement>("[data-disc]")?.animate?.(
      [
        { transform: "scale(0.3) translateY(30px)", opacity: 0 },
        { transform: "scale(1.1) translateY(-4px)", opacity: 1, offset: 0.65 },
        { transform: "scale(1) translateY(0)", opacity: 1 },
      ],
      { duration: 620, easing: "cubic-bezier(.2,.9,.3,1.25)", fill: "both" }
    );
    root.querySelector<HTMLElement>("[data-icon]")?.animate?.(
      [{ transform: "translateY(2px) rotate(-3deg)" }, { transform: "translateY(-4px) rotate(3deg)" }],
      { duration: 900, delay: 620, direction: "alternate", iterations: Infinity, easing: "ease-in-out" }
    );
    all("[data-face]").forEach((face, i) => {
      face.animate?.(
        [
          { transform: "scale(0)", opacity: 0 },
          { transform: "scale(1.15)", opacity: 1, offset: 0.7 },
          { transform: "scale(1)", opacity: 1 },
        ],
        { duration: 420, delay: 380 + i * 55, easing: "ease-out", fill: "both" }
      );
      face.firstElementChild?.animate?.(
        [{ transform: "translateY(-3px)" }, { transform: "translateY(3px)" }],
        { duration: 1800 + (i % 5) * 260, delay: (i % 7) * 140, direction: "alternate", iterations: Infinity, easing: "ease-in-out" }
      );
    });
    if (!waitedRef.current) burst(root);
  }, []);

  const colours = hues.length ? hues : ["var(--primary)"];
  return (
    <div ref={stage} aria-hidden className="relative h-[200px] overflow-hidden bg-[color-mix(in_oklab,var(--primary)_10%,var(--card))]">
      {shown.map((face, i) => {
        const spot = SPOTS[i]!;
        return (
          <span key={face.id} data-face className="absolute -translate-x-1/2 -translate-y-1/2 opacity-0" style={{ left: `${spot.x}%`, top: `${spot.y}%` }}>
            <span className="block rounded-full ring-2 ring-card">
              <PersonAvatar name={face.name} photo={face.photo ?? null} hue={face.hue} size={spot.big ? "md" : "sm"} />
            </span>
          </span>
        );
      })}
      <div className="absolute left-1/2 top-1/2 grid size-[92px] -translate-x-1/2 -translate-y-1/2 place-items-center">
        {[0, 1].map((i) => (
          <span key={i} data-ring className="absolute inset-0 rounded-full border-2 border-primary opacity-0" />
        ))}
        {Array.from({ length: 30 }, (_, i) => (
          <span key={i} data-confetti className={i % 3 ? "absolute h-2.5 w-1.5 rounded-detail opacity-0" : "absolute size-2 rounded-full opacity-0"}
            style={{ background: colours[i % colours.length] }} />
        ))}
        <span data-disc className="relative grid size-[92px] place-items-center rounded-full bg-primary text-primary-foreground opacity-0 shadow-[0_10px_30px_color-mix(in_oklab,var(--primary)_45%,transparent)]">
          <span data-icon className="block">{icon}</span>
        </span>
      </div>
    </div>
  );
}
