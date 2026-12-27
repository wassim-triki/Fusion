"use client";

import { useState } from "react";
import type { Content } from "@/content";
import { Screen } from "./screen";

/** Two questions the visitor can ask, and what Fusion really answered. */
export function Ask({ c }: { c: Content["ask"] }) {
  const [asked, setAsked] = useState(0);
  return (
    <section className="askf" id="ask">
      <div>
        <h2>{c.title}</h2>
        <p>{c.sub}</p>
        <div className="q">
          {c.questions.map((q, i) => (
            <button key={q.screen} type="button" aria-pressed={i === asked} onClick={() => setAsked(i)}>
              {q.text}
            </button>
          ))}
        </div>
      </div>
      <div className="ans" aria-live="polite">
        {c.questions.map((q, i) => (
          <Screen
            key={q.screen}
            className={i === asked ? "on" : undefined}
            name={q.screen}
            alt={q.alt}
            aria-hidden={i !== asked}
          />
        ))}
      </div>
    </section>
  );
}
