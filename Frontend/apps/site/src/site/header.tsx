"use client";

import { useEffect, useState } from "react";
import { FusionLockup } from "@repo/ds/brand";
import { SIGN_IN_URL, contentFor, pathFor, type Lang } from "@/content";

export function SiteHeader({ lang }: { lang: Lang }) {
  const c = contentFor(lang);
  const home = pathFor(lang);
  const at = (id: string) => `${home}#${id}`;
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={scrolled ? "site scrolled" : "site"} id="top">
      <div className="wrap">
        <a className="logo-link" href={home} aria-label="Fusion">
          <FusionLockup tone="ink" className="logo" />
        </a>
        <nav className="main" aria-label={c.nav.sections}>
          <a href={at("import")}>{c.nav.import}</a>
          <a href={at("core")}>{c.nav.changes}</a>
          <a href={at("performance")}>{c.nav.performance}</a>
          <a href={at("ask")}>{c.nav.ask}</a>
          <a href={at("security")}>{c.nav.security}</a>
        </nav>
        <div className="head-r">
          <a className="si" href={SIGN_IN_URL}>
            {c.nav.signIn}
          </a>
          <a className="btn btn-y btn-s" href={at("close")}>
            {c.nav.requestDemo}
          </a>
        </div>
      </div>
    </header>
  );
}
