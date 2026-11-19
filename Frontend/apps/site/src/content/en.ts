import type { Content } from "./types";

export const en: Content = {
  meta: {
    title: "Fusion HR: move your HR out of the spreadsheet",
    description:
      "Fusion turns your people file into an org chart, people records and a year of goals, 1:1s and reviews. In English, French and Arabic.",
    ogAlt: "Fusion HR",
  },
  langName: "English",
  nav: {
    sections: "Sections",
    import: "Import",
    changes: "Changes",
    performance: "Performance",
    ask: "Ask Fusion",
    security: "Security",
    signIn: "Sign in",
    requestDemo: "Request a demo",
  },
  hero: {
    title: "Move your HR out of the spreadsheet.",
    sub: "Fusion turns your people file into an org chart, people records and a year of goals, 1:1s and reviews.",
    subBold: "In English, French and Arabic.",
    signInCompany: "Sign in to your company",
    alt: "Fusion's Core HR overview for Carthage Digital Group, dark on the right and light on the left: 103 people, headcount growth since 2019 by division",
    handle: "Move between light and dark",
    noteLeft: "Core HR overview, Carthage Digital Group, a sample company",
    noteRight: "103 people · 6 divisions · since 2018",
  },
  import: {
    title: "Drop your spreadsheets. Get your organization.",
    sub: "Excel or CSV, any column names, as many files as you have. Fusion reads them, asks only what a person must decide, and draws your company before anything is saved. Carthage brought in these two.",
    filesLabel: "The two files Carthage brought in",
    files: [
      { name: "carthage-workforce.xlsx", meta: "103 people · name, job, manager, start date, email" },
      { name: "carthage-organization.xlsx", meta: "6 divisions, their units and 7 places" },
    ],
    alt: "The organization chart: Sami Ben Youssef at the top, three chiefs under him, each with their direct reports and headcount",
  },
  core: {
    title: "Plan a change today. The org chart follows on its date.",
    sub: "Moves, new managers, leavers and reorganisations wait in the plan with who planned them, and apply on their day. A change a manager asks for waits for HR first.",
    alt: "Organization, Plan: three dated changes on a timeline; Rafik Sahbi leaves on 30 November, Hela Ben Amor moves from Omar Mansour to Amira Khelifi on 1 December, planned by Amira",
  },
  performance: {
    title: "Goals, 1:1s and reviews in one year.",
    sub: "HR sets the year once. Everyone plans their goals, meets their manager on a shared agenda, and is reviewed at the end, with each step naming who acts next.",
    alt: "The year-end review round: 20 people, self-assessments, peer input, manager reviews and releases counted, and each step from launch to the end of the cycle",
  },
  ask: {
    title: "Ask a question. Get an answer from your own records.",
    sub: "Fusion answers within what the person asking can already see.",
    who: [
      { name: "Mariam", sees: "Her team's goals, 1:1s and leave." },
      { name: "Amira, HR", sees: "The whole company." },
      { name: "Leila", sees: "Her own record." },
    ],
    alt: "Ask Fusion, as Mariam: Who in my team has a goal at risk, and when is my next 1:1 with them? Answer: Aicha Bouazizi has a goal at risk, and your next 1:1 with her is on 1 December; her team's goal progress listed",
  },
  company: {
    title: "Your logo and colour, in your people's language.",
    sub: "Each company gets its own address and its own look. Everyone picks English, French or Arabic, and Arabic reads right to left.",
    tabsLabel: "Show the company page in",
    altAr: "Core HR's overview in Arabic, right to left",
    altEn: "Core HR's overview in English",
  },
  security: {
    title: "Each company sees only its own data.",
    sub: "Every request is checked on the server for the company and the person's role.",
    items: [
      { title: "Sealed per company", text: "One company's records never answer another's request." },
      { title: "Roles set the reach", text: "People see their own record, managers their team, HR what their role allows." },
      { title: "Sign in your way", text: "Email and password, Microsoft or Google." },
      { title: "Every change kept", text: "Who changed a record or a role, what it was before, and when." },
    ],
  },
  close: {
    title: "See Fusion with your own spreadsheet.",
    sub: "Send us a few details. We'll load your file into a demo company and show you around it.",
    already: "Already on Fusion?",
    name: "Your name",
    namePlaceholder: "Rania Mansour",
    email: "Work email",
    emailPlaceholder: "rania@yourcompany.com",
    company: "Company",
    people: "People",
    sizes: ["1 to 20", "21 to 100", "101 to 500", "More than 500"],
    submit: "Request a demo",
    fine: "We reply within two working days. Your details are used for this demo only.",
    errName: "Add your name so we know who to write to.",
    errEmail: "Add a work email like rania@yourcompany.com.",
    mailSubject: "Fusion demo for {company}",
    mailBody: "Name: {name}\nWork email: {email}\nCompany: {company}\nPeople: {size}",
    openedLabel: "Email ready",
    openedTitle: "Thanks, {name}.",
    openedText: "Your email app opened with the request. Send it from there and we'll write to {email} within two working days.",
    closedLabel: "Not sent",
    closedTitle: "Demo requests aren't open yet.",
    closedText: "Nothing was sent. Requests open when Fusion is online.",
    again: "Start over",
  },
  footer: { product: "Product", privacy: "Privacy", terms: "Terms", languages: "Language", home: "Fusion home" },
  privacy: {
    title: "Privacy",
    updated: "Last updated 19 November 2026",
    intro: "What this site and Fusion do with personal information.",
    sections: [
      {
        heading: "This site",
        body: [
          "This site sets no cookies and runs no analytics or advertising.",
          "The demo form keeps nothing. It writes an email in your own email app, and you choose whether to send it.",
        ],
      },
      {
        heading: "A demo request",
        body: [
          "If you send it, we use your name, email, company and size only to arrange the demo, and delete them when it is done or when you ask.",
        ],
      },
      {
        heading: "Inside Fusion",
        body: [
          "A company's records belong to that company. Fusion keeps them to run the service for it, and never shows them to another company.",
          "People see their own record, managers their team, and HR what their role allows. Changes to records and roles are kept with who made them and when.",
          "Ask Fusion answers only from what the person asking can already see.",
        ],
      },
      {
        heading: "Your rights",
        body: [
          "To see, correct or delete your information in a company's Fusion, ask that company's HR team. They manage it, and Fusion acts on their instructions.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms",
    updated: "Last updated 19 November 2026",
    intro: "The terms for using this site and a Fusion demo.",
    sections: [
      {
        heading: "The demo",
        body: [
          "A demo company is for trying Fusion. Load only data you are allowed to share, and expect it to be deleted after the demo.",
        ],
      },
      {
        heading: "Your company's data",
        body: [
          "What your company puts into Fusion stays yours. We use it only to run Fusion for you.",
        ],
      },
      {
        heading: "Accounts",
        body: [
          "Each person signs in with their own account and keeps their password to themselves. Your company's administrators decide who has access and what each role can do.",
        ],
      },
      {
        heading: "The service",
        body: [
          "Fusion is provided as it is while in demonstration. We work to keep it available and correct, but cannot promise it will be free of interruptions.",
        ],
      },
    ],
  },
};
