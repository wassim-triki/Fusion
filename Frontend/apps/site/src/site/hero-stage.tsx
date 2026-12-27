"use client";

import { useEffect, useRef, useState } from "react";
import type { Content } from "@/content";
import { ThemedImage } from "./screen";

/** The hero's three screens and where each sits in the sidebar drawn inside the pictures. */
const SCREENS = [
  { key: "overview", file: "hero-overview.jpg", top: "21.6%" },
  { key: "org", file: "hero-org.jpg", top: "38.5%" },
  { key: "reviews", file: "hero-reviews.jpg", top: "67.8%" },
] as const;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Fusion at work: a pointer opens one screen after another until the visitor clicks the sidebar themselves. */
export function HeroStage({ c }: { c: Content["hero"] }) {
  const [shown, setShown] = useState(0);
  const [taken, setTaken] = useState(false);
  const winRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const win = winRef.current;
    const pointer = pointerRef.current;
    if (taken || !win || !pointer) return;
    const buttons = win.querySelectorAll("button");
    let stopped = false;

    async function play(win: HTMLElement, pointer: HTMLElement) {
      const moveTo = (x: number, y: number) => (pointer.style.transform = `translate(${x}px, ${y}px)`);
      moveTo(win.offsetWidth * 0.42, win.offsetHeight * 0.6);
      await wait(5600);
      for (let next = 1; !stopped; next = (next + 1) % SCREENS.length) {
        const button = buttons[next];
        if (!button) return;
        pointer.style.opacity = "1";
        await wait(250);
        moveTo(button.offsetLeft + button.offsetWidth * 0.62, button.offsetTop + button.offsetHeight * 0.5);
        await wait(1080);
        if (stopped) return;
        pointer.classList.add("down");
        await wait(130);
        pointer.classList.remove("down");
        if (stopped) return;
        setShown(next);
        await wait(700);
        pointer.style.opacity = "0";
        await wait(4300);
        while (document.hidden && !stopped) await wait(500);
      }
    }
    void play(win, pointer);

    return () => {
      stopped = true;
      pointer.style.opacity = "0";
    };
  }, [taken]);

  return (
    <div className="stage" role="group" aria-label={c.alt}>
      <div className="win" ref={winRef}>
        {SCREENS.map((s, i) => (
          <div key={s.key} className={i === shown ? "s on" : "s"}>
            <ThemedImage file={s.file} alt="" fetchPriority={i === 0 ? "high" : "low"} />
            {i === 0 && <div className="plot" />}
          </div>
        ))}
        {SCREENS.map((s, i) => (
          <button
            key={s.key}
            type="button"
            style={{ top: s.top }}
            aria-label={c[s.key]}
            aria-pressed={i === shown}
            onClick={() => {
              setTaken(true);
              setShown(i);
            }}
          />
        ))}
        <div className="ptr" ref={pointerRef} aria-hidden="true">
          <svg viewBox="0 0 22 26">
            <path
              d="M2 2v19l5-4.6 3.3 7.4 3.6-1.6-3.3-7.2H18z"
              fill="#2E2E38"
              stroke="#fff"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
      <div className="ask">
        <ThemedImage file="hero-ask.png" alt="" />
        <div className="veil" style={{ top: "35%", height: "14%", animationDelay: "2.7s" }} />
        <div className="veil" style={{ top: "49%", height: "19%", animationDelay: "3.15s" }} />
        <div className="veil" style={{ top: "69%", height: "10%", animationDelay: "3.5s" }} />
      </div>
    </div>
  );
}
