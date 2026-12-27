export type Lang = "en" | "fr" | "ar";

export const LANGS: readonly Lang[] = ["en", "fr", "ar"];

type Section = { title: string; sub: string; alt: string };

/** One stop of the performance year; its anchor and its screen share a name. */
export type YearStep = { id: "goals" | "ones" | "feedback" | "reviews" | "ratings"; name: string; text: string; alt: string };

/** A question the visitor can click; `screen` is the picture of its answer. */
export type Question = { screen: "answer-divisions" | "answer-team"; text: string; alt: string };

export type CompanyColour = "teal" | "blue" | "plum" | "rust";

export type LegalPage = {
  title: string;
  updated: string;
  intro: string;
  sections: { heading: string; body: string[] }[];
};

export type Content = {
  meta: { title: string; description: string };
  langName: string;
  nav: {
    sections: string;
    people: string;
    performance: string;
    ask: string;
    security: string;
    signIn: string;
    requestDemo: string;
  };
  hero: Section & { overview: string; org: string; reviews: string };
  import: Section & { sheetAlt: string };
  org: Section;
  change: Section;
  morning: Section;
  year: { title: string; steps: YearStep[] };
  reports: Section;
  ask: { title: string; sub: string; questions: Question[] };
  company: {
    title: string;
    sub: string;
    alt: string;
    colourLabel: string;
    colours: Record<CompanyColour, string>;
    languageLabel: string;
  };
  security: { title: string; alt: string; facts: string[] };
  close: {
    title: string;
    sub: string;
    name: string;
    email: string;
    company: string;
    people: string;
    sizes: string[];
    submit: string;
    errName: string;
    errEmail: string;
    /** `{name}` and `{email}` are filled in. */
    mailSubject: string;
    mailBody: string;
    openedTitle: string;
    openedText: string;
    closedTitle: string;
    closedText: string;
    again: string;
  };
  footer: { privacy: string; terms: string; languages: string };
  privacy: LegalPage;
  terms: LegalPage;
};
