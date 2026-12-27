import { FusionLockup } from "@repo/ds/brand";
import { SIGN_IN_URL, contentFor, pathFor, type Lang } from "@/content";

export function SiteHeader({ lang }: { lang: Lang }) {
  const c = contentFor(lang);
  const home = pathFor(lang);
  return (
    <header className="site">
      <a className="brand" href={home} aria-label="Fusion">
        <FusionLockup tone="ink" className="logo" />
      </a>
      <nav aria-label={c.nav.sections}>
        <a href={`${home}#people`}>{c.nav.people}</a>
        <a href={`${home}#performance`}>{c.nav.performance}</a>
        <a href={`${home}#ask`}>{c.nav.ask}</a>
        <a href={`${home}#security`}>{c.nav.security}</a>
      </nav>
      <a className="in" href={SIGN_IN_URL}>
        {c.nav.signIn}
      </a>
      <a className="btn" href={`${home}#demo`}>
        {c.nav.requestDemo}
      </a>
    </header>
  );
}
