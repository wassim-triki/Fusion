import { contentFor, type Lang } from "@/content";
import { SiteFooter } from "./footer";
import { SiteHeader } from "./header";

export function Legal({ lang, page }: { lang: Lang; page: "privacy" | "terms" }) {
  const doc = contentFor(lang)[page];
  return (
    <>
      <SiteHeader lang={lang} />
      <main className="legal">
        <div className="wrap">
          <h1 className="d h2">{doc.title}</h1>
          <p className="updated">{doc.updated}</p>
          <p className="sub">{doc.intro}</p>
          {doc.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="d">{s.heading}</h2>
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </section>
          ))}
        </div>
      </main>
      <SiteFooter lang={lang} page={page} />
    </>
  );
}
