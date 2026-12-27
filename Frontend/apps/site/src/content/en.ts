import type { Content } from "./types";

export const en: Content = {
  meta: {
    title: "Fusion HR: HR for everyone in the company",
    description:
      "People records, the org chart, goals, 1:1s and reviews, all in Fusion. In English, French and Arabic.",
  },
  langName: "English",
  nav: {
    sections: "Sections",
    people: "People",
    performance: "Performance",
    ask: "Ask Fusion",
    security: "Security",
    signIn: "Sign in",
    requestDemo: "Request a demo",
  },
  hero: {
    title: "HR for everyone in the company.",
    sub: "People records, the org chart, goals, 1:1s and reviews, all in Fusion. In English, French and Arabic.",
    alt: "Fusion with a sample company: 103 people over time, the org chart, year-end reviews, and a manager asking who has a goal at risk",
    overview: "Show the overview",
    org: "Show the org chart",
    reviews: "Show the reviews",
  },
  import: {
    title: "Start with the spreadsheet you already have.",
    sub: "Excel or CSV, any column names, as many files as you like. Fusion draws your company from them and asks about the few things it can’t work out. Nothing is saved until you say so.",
    alt: "Fusion showing the company it read from the file, with two questions left to answer",
    sheetAlt: "A plain staff list in a spreadsheet, with one start date missing",
  },
  org: {
    title: "Know who’s who.",
    sub: "Find anyone, see who they report to and who they work with. Press play and watch the company grow, from the first hire to the changes already planned.",
    alt: "The org chart of a sample company, with one person’s details open",
  },
  change: {
    title: "Say what’s changing. Fusion fills in the form.",
    sub: "A new job, a new manager, a move to another office. Managers propose it, HR approves it, and it takes effect on its date.",
    alt: "One sentence, Dali becomes QA Lead on 1 February, turned into a job change",
  },
  morning: {
    title: "Open it in the morning and see who needs you.",
    sub: "A flag on someone’s photo means a goal of theirs is slipping. Their goals and your next 1:1 are one click away.",
    alt: "A manager’s home page: the team’s photos, with flags on the people whose goals are at risk",
  },
  year: {
    title: "Goals in July, reviews in June, and everything in between.",
    steps: [
      {
        id: "goals",
        name: "Goals",
        text: "People see how their own work helps the company.",
        alt: "Goals: a tester’s goal under a manager’s goal and a company goal, with progress against the plan",
      },
      {
        id: "ones",
        name: "1:1s",
        text: "Fusion shows each manager who to talk to first, and why.",
        alt: "1:1s: Aicha’s goal is at risk, so Fusion suggests talking to Aicha first",
      },
      {
        id: "feedback",
        name: "Feedback",
        text: "A thank you or a hard word, said while it is still fresh.",
        alt: "Feedback: what colleagues told each person in the team",
      },
      {
        id: "reviews",
        name: "Reviews",
        text: "Every goal is already there, with what was reached. People add how it went.",
        alt: "A review: each goal of the year with what was reached and Aicha’s own words about it",
      },
      {
        id: "ratings",
        name: "Fair ratings",
        text: "HR sees who rates high and who rates low before anyone hears their rating.",
        alt: "Calibration: who gives the highest and the lowest ratings, manager by manager",
      },
    ],
  },
  reports: {
    title: "The numbers people always ask you for.",
    sub: "Who joined, who left, how long people stay. They keep themselves up to date, and you can build your own reports next to them.",
    alt: "Reports: 103 people, 5 left in 2025, 5.4% turnover, 4.4 years on average, 4 open roles",
  },
  ask: {
    title: "Or just ask.",
    sub: "Fusion looks it up, answers, and tells you where it looked. Nobody gets an answer about something they couldn’t already see.",
    questions: [
      {
        screen: "answer-divisions",
        text: "How many people are in each division?",
        alt: "Ask Fusion answers: 103 people, by division",
      },
      {
        screen: "answer-team",
        text: "Who in my team has a goal at risk?",
        alt: "Ask Fusion answers: Aicha Bouazizi has a goal at risk, and the next 1:1 is on 7 January",
      },
    ],
  },
  company: {
    title: "Your people see your company, not ours.",
    sub: "Your logo, your colour and your own web address, in English, French or Arabic. Everyone picks the language they read best.",
    alt: "The company overview in the chosen colour and language",
    colourLabel: "Company colour",
    colours: { teal: "Teal", blue: "Blue", plum: "Plum", rust: "Rust" },
    languageLabel: "Language of the screen",
  },
  security: {
    title: "Everyone sees what they should, and no more.",
    alt: "What employees, managers, HR and administrators can see and change",
    facts: [
      "Each company’s data is kept apart from every other company’s.",
      "People sign in with their work email, Microsoft or Google.",
      "Changes to records and roles are kept, with who made them and when.",
    ],
  },
  close: {
    title: "See Fusion with your own spreadsheet.",
    sub: "Bring a staff list and we’ll open it together.",
    name: "Your name",
    email: "Work email",
    company: "Company",
    people: "People",
    sizes: ["1 to 20", "21 to 100", "101 to 500", "More than 500"],
    submit: "Request a demo",
    errName: "Please add your name.",
    errEmail: "Please check the email address.",
    mailSubject: "Fusion demo for {company}",
    mailBody: "Name: {name}\nWork email: {email}\nCompany: {company}\nPeople: {size}",
    openedTitle: "Thanks, {name}. One step left.",
    openedText: "Your email app opened with the request. Send it from there and we’ll write to {email} within two working days.",
    closedTitle: "Demo requests aren’t open yet.",
    closedText: "Nothing was sent, and your details weren’t kept.",
    again: "Start over",
  },
  footer: { privacy: "Privacy", terms: "Terms", languages: "Language" },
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
