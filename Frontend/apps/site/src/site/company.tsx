"use client";

import { useEffect, useRef, useState } from "react";
import type { Content, Lang } from "@/content";
import type { CompanyColour } from "@/content/types";
import { ThemedImage } from "./screen";

const COLOURS: Record<CompanyColour, string> = { teal: "#0E5E68", blue: "#2450C8", plum: "#842052", rust: "#B2461C" };
const COLOUR_KEYS = Object.keys(COLOURS) as CompanyColour[];

const LANGUAGES = { en: "English", ar: "العربية" } as const;

/** How long each colour stays before the next one, in milliseconds. */
const STAY = 1500;

type Look = `${"en" | "ar"}-${CompanyColour}`;

/** The same company screen in one colour after another, until the visitor picks one. */
export function Company({ c, lang }: { c: Content["company"]; lang: Lang }) {
  const [colour, setColour] = useState<CompanyColour>("teal");
  const [screenLang, setScreenLang] = useState<"en" | "ar">(lang === "ar" ? "ar" : "en");
  // The look before stays under the new one until its picture has arrived; the rest wait to be picked.
  const [looks, setLooks] = useState<Look[]>([`${screenLang}-${colour}`]);
  const now: Look = `${screenLang}-${colour}`;

  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  const [picked, setPicked] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => setInView(!!entry?.isIntersecting), { threshold: 0.25 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || picked) return;
    let stopped = false;
    const nextColour = COLOUR_KEYS[(COLOUR_KEYS.indexOf(colour) + 1) % COLOUR_KEYS.length] ?? "teal";
    const theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const picture = new Image();
    picture.src = `/screens/${theme}/company-${screenLang}-${nextColour}.webp`;
    // On a slow connection the colour waits for its picture; one that fails to load ends the cycle.
    Promise.all([picture.decode(), new Promise((done) => setTimeout(done, STAY))]).then(
      () => {
        if (stopped) return;
        setColour(nextColour);
        setLooks([`${screenLang}-${colour}`, `${screenLang}-${nextColour}`]);
      },
      () => {},
    );
    return () => {
      stopped = true;
    };
  }, [inView, picked, colour, screenLang]);

  function show(nextLang: "en" | "ar", nextColour: CompanyColour) {
    const next: Look = `${nextLang}-${nextColour}`;
    setScreenLang(nextLang);
    setColour(nextColour);
    if (next !== now) setLooks([now, next]);
  }

  return (
    <section className="brandy" ref={sectionRef}>
      <div className="t">
        <div>
          <h2>{c.title}</h2>
          <p>{c.sub}</p>
        </div>
        <div className="ctl">
          <div className="sw" role="group" aria-label={c.colourLabel}>
            {COLOUR_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                style={{ "--c": COLOURS[key] } as React.CSSProperties}
                aria-label={c.colours[key]}
                aria-pressed={key === colour}
                onClick={() => {
                  setPicked(true);
                  show(screenLang, key);
                }}
              />
            ))}
          </div>
          <div className="lg" role="group" aria-label={c.languageLabel}>
            {(["en", "ar"] as const).map((l) => (
              <button key={l} type="button" lang={l} aria-pressed={l === screenLang} onClick={() => show(l, colour)}>
                {LANGUAGES[l]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="wd">
        {looks.map((look) => (
          <ThemedImage
            key={look}
            file={`company-${look}.webp`}
            className={look.startsWith("ar") ? "ar" : undefined}
            alt={look === now ? c.alt : ""}
            width={2160}
            height={1110}
            loading="lazy"
            decoding="async"
          />
        ))}
      </div>
    </section>
  );
}
