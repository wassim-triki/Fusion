import { FusionLockup } from "@repo/ds/brand";
import { LANGS, contentFor, pathFor, type Lang, type Page } from "@/content";

export function SiteFooter({ lang, page = "" }: { lang: Lang; page?: Page }) {
  const c = contentFor(lang);
  return (
    <footer className="site">
      <a className="brand" href={pathFor(lang)} aria-label="Fusion">
        <FusionLockup tone="ink" className="logo" />
      </a>
      {(["privacy", "terms"] as const).map((legal) => (
        <a key={legal} href={pathFor(lang, legal)} aria-current={page === legal ? "page" : undefined}>
          {c.footer[legal]}
        </a>
      ))}
      <nav aria-label={c.footer.languages}>
        {LANGS.map((l) => (
          <a key={l} href={pathFor(l, page)} lang={l} hrefLang={l} aria-current={l === lang ? "true" : undefined}>
            {contentFor(l).langName}
          </a>
        ))}
      </nav>
    </footer>
  );
}
