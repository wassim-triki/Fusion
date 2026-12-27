import { contentFor, type Lang } from "@/content";
import { SiteFooter } from "./footer";
import { SiteHeader } from "./header";

export function Legal({ lang, page }: { lang: Lang; page: "privacy" | "terms" }) {
  const doc = contentFor(lang)[page];
  return (
    <>
      <SiteHeader lang={lang} />
      <main className="legal">
        <h1>{doc.title}</h1>
        <p>{doc.updated}</p>
        <p>{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {s.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
        ))}
      </main>
      <SiteFooter lang={lang} page={page} />
    </>
  );
}
