"use client";

import { useEffect, useRef, useState } from "react";
import type { Content } from "@/content";
import { Screen } from "./screen";

/** The performance year: the list stays beside the screens and opens the one being read. */
export function Year({ steps }: { steps: Content["year"]["steps"] }) {
  const [current, setCurrent] = useState(0);
  const shotsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const follow = () => {
      const line = window.innerHeight * 0.52;
      const tops = [...(shotsRef.current?.children ?? [])].map((shot) => shot.getBoundingClientRect().top);
      setCurrent(Math.max(0, tops.filter((top) => top < line).length - 1));
    };
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    return () => window.removeEventListener("scroll", follow);
  }, []);

  return (
    <div className="yr">
      <ul>
        {steps.map((step, i) => (
          <li key={step.id} className={i === current ? "on" : undefined}>
            <a href={`#${step.id}`} aria-current={i === current ? "true" : undefined}>
              {step.name}
            </a>
            <p>
              <span>{step.text}</span>
            </p>
          </li>
        ))}
      </ul>
      <div className="shots" ref={shotsRef}>
        {steps.map((step) => (
          <figure key={step.id} id={step.id}>
            <figcaption>
              <h3>{step.name}</h3>
              <p>{step.text}</p>
            </figcaption>
            <div className="f">
              <Screen name={step.id} alt={step.alt} />
            </div>
          </figure>
        ))}
      </div>
    </div>
  );
}
