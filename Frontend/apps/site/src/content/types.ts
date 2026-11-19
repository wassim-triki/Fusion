export type Lang = "en" | "fr" | "ar";

export const LANGS: readonly Lang[] = ["en", "fr", "ar"];

type Section = { title: string; sub: string; alt: string };

export type LegalPage = {
  title: string;
  updated: string;
  intro: string;
  sections: { heading: string; body: string[] }[];
};

export type Content = {
  meta: { title: string; description: string; ogAlt: string };
  langName: string;
  nav: {
    sections: string;
    import: string;
    changes: string;
    performance: string;
    ask: string;
    security: string;
    signIn: string;
    requestDemo: string;
  };
  hero: {
    title: string;
    sub: string;
    subBold: string;
    signInCompany: string;
    alt: string;
    handle: string;
    noteLeft: string;
    noteRight: string;
  };
  import: Section & {
    filesLabel: string;
    files: { name: string; meta: string }[];
  };
  core: Section;
  performance: Section;
  ask: Omit<Section, "sub"> & { sub: string; who: { name: string; sees: string }[] };
  company: { title: string; sub: string; tabsLabel: string; altAr: string; altEn: string };
  security: { title: string; sub: string; items: { title: string; text: string }[] };
  close: {
    title: string;
    sub: string;
    already: string;
    name: string;
    namePlaceholder: string;
    email: string;
    emailPlaceholder: string;
    company: string;
    people: string;
    sizes: string[];
    submit: string;
    fine: string;
    errName: string;
    errEmail: string;
    /** `{name}` and `{email}` are filled in. */
    mailSubject: string;
    mailBody: string;
    openedLabel: string;
    openedTitle: string;
    openedText: string;
    closedLabel: string;
    closedTitle: string;
    closedText: string;
    again: string;
  };
  footer: { product: string; privacy: string; terms: string; languages: string; home: string };
  privacy: LegalPage;
  terms: LegalPage;
};
