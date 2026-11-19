import { FusionSeam } from "@repo/ds/brand";
import { SIGN_IN_URL, contentFor, type Lang } from "@/content";
import { CompanyShot } from "./company-shot";
import { DemoForm } from "./demo-form";
import { SiteFooter } from "./footer";
import { SiteHeader } from "./header";
import { HeroStage } from "./hero-stage";
import { Shot } from "./screen";

function SheetIcon() {
  return (
    <span className="xl" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <rect x="4" y="5" width="16" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M4 10h16M4 14.5h16M10 5v14" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </span>
  );
}

function ChapterHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="ch-head">
      <h2 className="d h2">{title}</h2>
      <p className="sub">{sub}</p>
    </div>
  );
}

/** The public landing page (B-535), ported from the accepted round 6 proposal. */
export function Landing({ lang }: { lang: Lang }) {
  const c = contentFor(lang);
  return (
    <>
      <SiteHeader lang={lang} />
      <main>
        <section className="hero">
          <div className="wrap">
            <div className="hero-head">
              <h1 className="d h1">{c.hero.title}</h1>
              <div className="hero-side">
                <p className="sub">
                  {c.hero.sub} <b>{c.hero.subBold}</b>
                </p>
                <div className="hero-ctas">
                  <a className="btn btn-y" href="#close">
                    {c.nav.requestDemo}
                  </a>
                  <a className="btn btn-g" href={SIGN_IN_URL}>
                    {c.hero.signInCompany}
                  </a>
                </div>
              </div>
            </div>
            <HeroStage alt={c.hero.alt} handleLabel={c.hero.handle} />
            <div className="hero-note">
              <span>{c.hero.noteLeft}</span>
              <span>{c.hero.noteRight}</span>
            </div>
          </div>
        </section>

        <section className="ch" id="import">
          <div className="wrap">
            <ChapterHead title={c.import.title} sub={c.import.sub} />
            <div className="land">
              <div className="files" aria-label={c.import.filesLabel}>
                {c.import.files.map((file) => (
                  <div className="file" key={file.name}>
                    <SheetIcon />
                    <span>
                      <b>{file.name}</b>
                      <small>{file.meta}</small>
                    </span>
                  </div>
                ))}
              </div>
              <Shot name="amira-org-chart" alt={c.import.alt} crop={{ x: 250, y: 40, w: 1190, h: 700 }} />
            </div>
          </div>
        </section>

        <section className="ch" id="core">
          <div className="wrap">
            <ChapterHead title={c.core.title} sub={c.core.sub} />
            <Shot name="amira-org-plan" alt={c.core.alt} crop={{ x: 0, y: 0, w: 1440, h: 525 }} />
          </div>
        </section>

        <section className="ch" id="performance">
          <div className="wrap">
            <ChapterHead title={c.performance.title} sub={c.performance.sub} />
            <Shot name="amira-perf-reviews" alt={c.performance.alt} crop={{ x: 0, y: 0, w: 1440, h: 520 }} />
          </div>
        </section>

        <section className="ch" id="ask">
          <div className="wrap ask">
            <div className="left">
              <h2 className="d h2">{c.ask.title}</h2>
              <p className="sub">{c.ask.sub}</p>
              <ul className="who-sees">
                {c.ask.who.map((w) => (
                  <li key={w.name}>
                    <b>{w.name}</b>
                    <span>{w.sees}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Shot name="mariam-ask" alt={c.ask.alt} crop={{ x: 970, y: 441, w: 458, h: 372 }} />
          </div>
        </section>

        <section className="ch" id="company">
          <div className="wrap">
            <ChapterHead title={c.company.title} sub={c.company.sub} />
            <CompanyShot tabsLabel={c.company.tabsLabel} altAr={c.company.altAr} altEn={c.company.altEn} />
          </div>
        </section>

        <section className="ch" id="security">
          <div className="wrap">
            <ChapterHead title={c.security.title} sub={c.security.sub} />
            <div className="sec">
              {c.security.items.map((item) => (
                <div key={item.title}>
                  <b>{item.title}</b>
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="close" id="close">
          <div className="wrap">
            <div className="close-card">
              <FusionSeam className="seam" left="var(--seam-left)" />
              <div className="left">
                <h2 className="d h2">{c.close.title}</h2>
                <p className="sub">{c.close.sub}</p>
                <p className="cust">
                  {c.close.already} <a href={SIGN_IN_URL}>{c.hero.signInCompany}</a>
                </p>
              </div>
              <DemoForm c={c.close} />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}
