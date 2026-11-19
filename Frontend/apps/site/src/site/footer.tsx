import { FusionLockup } from "@repo/ds/brand";
import { LANGS, SIGN_IN_URL, contentFor, pathFor, type Lang, type Page } from "@/content";

export function SiteFooter({ lang, page = "" }: { lang: Lang; page?: Page }) {
  const c = contentFor(lang);
  const home = pathFor(lang);
  return (
    <footer className="site">
      <div className="wrap">
        <span className="brand">
          <FusionLockup tone="ink" className="logo" />
          Fusion HR · © 2026
        </span>
        <nav aria-label={c.footer.product}>
          <a href={`${home}#core`}>{c.footer.product}</a>
          <a href={`${home}#security`}>{c.nav.security}</a>
          <a href={SIGN_IN_URL}>{c.nav.signIn}</a>
          <a href={pathFor(lang, "privacy")} aria-current={page === "privacy" ? "page" : undefined}>
            {c.footer.privacy}
          </a>
          <a href={pathFor(lang, "terms")} aria-current={page === "terms" ? "page" : undefined}>
            {c.footer.terms}
          </a>
        </nav>
        <nav aria-label={c.footer.languages}>
          {LANGS.map((l) => (
            <a key={l} href={pathFor(l, page)} lang={l} hrefLang={l} aria-current={l === lang ? "page" : undefined}>
              {contentFor(l).langName}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
