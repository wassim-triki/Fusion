import { contentFor, type Lang } from "@/content";
import { Ask } from "./ask";
import { Company } from "./company";
import { DemoForm } from "./demo-form";
import { SiteFooter } from "./footer";
import { SiteHeader } from "./header";
import { HeroStage } from "./hero-stage";
import { Reveal } from "./reveal";
import { Screen } from "./screen";
import { Year } from "./year";

/** The staff list as a company keeps it: French headings, names both ways round, a start date missing. */
const SHEET = [
  ["Nom", "Poste", "Responsable", "Depuis"],
  ["Selma Rezgui", "Product Designer", "Hela Ben Amor", "2022"],
  ["Maha Zouari", "product designer", "Ben Amor Hela", "2021"],
  ["Tarek Lassoued", "Motion Designer", "Hela Ben Amor", ""],
  ["Yassine Ben Hamida", "Product Designer", "H. Ben Amor", "2020"],
  ["Dora Mestiri", "UX Researcher", "Hela Ben Amor", "2023"],
];

function Sheet({ alt }: { alt: string }) {
  return (
    <div className="sheet" role="img" aria-label={alt}>
      <table aria-hidden="true">
        <thead>
          <tr>
            <th />
            {["A", "B", "C", "D"].map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SHEET.map((row, i) => (
            <tr key={row[0]} className={i === 0 ? "h" : undefined}>
              <td>{i + 1}</td>
              {row.map((cell, column) => (
                <td key={column} className={cell ? undefined : "miss"}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The public landing page (B-569): one real screen of a sample company per section. */
export function Landing({ lang }: { lang: Lang }) {
  const c = contentFor(lang);
  return (
    <>
      <SiteHeader lang={lang} />
      <main>
        <div className="hero">
          <div className="say">
            <h1>{c.hero.title}</h1>
            <p>{c.hero.sub}</p>
            <a className="btn" href="#demo">
              {c.nav.requestDemo}
            </a>
          </div>
          <HeroStage c={c.hero} />
        </div>

        <section className="imp" id="people">
          <div className="t">
            <h2>{c.import.title}</h2>
            <p>{c.import.sub}</p>
          </div>
          <Reveal className="scene" after="45%">
            <div className="wd">
              <Screen name="import" alt={c.import.alt} />
            </div>
            <Sheet alt={c.import.sheetAlt} />
          </Reveal>
        </section>

        <section className="org tint">
          <div className="pic">
            <Screen name="org" alt={c.org.alt} />
          </div>
          <div className="t">
            <h2>{c.org.title}</h2>
            <p>{c.org.sub}</p>
          </div>
        </section>

        <section className="change">
          <div>
            <h2>{c.change.title}</h2>
            <p>{c.change.sub}</p>
          </div>
          <Reveal className="job wd" after="35%">
            <Screen name="job-change" alt={c.change.alt} />
            <i className="ty" />
            <i className="r1" />
            <i className="r2" />
            <i className="r3" />
          </Reveal>
        </section>

        <section className="day">
          <div className="t">
            <h2>{c.morning.title}</h2>
            <p>{c.morning.sub}</p>
          </div>
          <div className="wd">
            <Screen name="home" alt={c.morning.alt} />
          </div>
        </section>

        <section className="year tint" id="performance">
          <h2>{c.year.title}</h2>
          <Year steps={c.year.steps} />
        </section>

        <section className="rep">
          <div className="t">
            <h2>{c.reports.title}</h2>
            <p>{c.reports.sub}</p>
          </div>
          <div className="wd">
            <Screen name="reports" alt={c.reports.alt} />
          </div>
        </section>

        <Ask c={c.ask} />
        <Company c={c.company} lang={lang} />

        <section className="sec tint" id="security">
          <h2>{c.security.title}</h2>
          <div className="wd">
            <Screen name="roles" alt={c.security.alt} />
          </div>
          <div className="facts">
            {c.security.facts.map((fact) => (
              <p key={fact}>{fact}</p>
            ))}
          </div>
        </section>

        <section className="close" id="demo">
          <div>
            <h2>{c.close.title}</h2>
            <p>{c.close.sub}</p>
          </div>
          <DemoForm c={c.close} />
        </section>
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}
