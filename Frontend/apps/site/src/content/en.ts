import type { Content } from "./types";

export const en: Content = {
  meta: {
    title: "Fusion HR: the HR platform that adapts to your company",
    description:
      "Employee records, the org chart, goals, one-to-ones and reviews in one place, in English, French and Arabic.",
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
    title: "The HR platform that adapts to your company.",
    sub: "Employee records, the org chart, goals, one-to-ones and reviews in one place, in English, French and Arabic.",
    alt: "Fusion with a sample company: 103 people over time, the org chart, year-end reviews, and a manager asking who has a goal at risk",
    overview: "Show the overview",
    org: "Show the org chart",
    reviews: "Show the reviews",
  },
  import: {
    title: "Get your whole company up and running in a day.",
    sub: "Upload the Excel file you already use. Fusion builds your departments and teams from it, and asks you about anything that isn’t clear before it saves.",
    alt: "Fusion showing the company it read from the file, with two questions left to answer",
    sheetAlt: "A plain staff list in a spreadsheet, with one start date missing",
  },
  org: {
    title: "A clear view of your company: past, present and future.",
    sub: "Find anyone, see their manager and their team, and move through time to see how the company has grown and what’s planned next.",
    alt: "The org chart of a sample company, with one person’s details open",
  },
  change: {
    title: "Make HR changes without the paperwork.",
    sub: "Describe a change in a sentence and Fusion fills in the form. It goes to the right person for approval and takes effect on its date.",
    alt: "One sentence, Dali becomes QA Lead on 1 February, turned into a job change",
  },
  morning: {
    title: "Help managers stay close to their teams.",
    sub: "Managers see who needs their help, which goals are behind and when their next one-to-one is.",
    alt: "A manager’s home page: the team’s photos, with flags on the people whose goals are at risk",
  },
  year: {
    title: "Support your people’s performance all year long.",
    steps: [
      {
        id: "goals",
        name: "Goals",
        text: "Set goals for the company, its teams and each employee, and follow their progress.",
        alt: "Goals: a tester’s goal under a manager’s goal and a company goal, with progress against the plan",
      },
      {
        id: "ones",
        name: "1:1s",
        text: "See who needs a conversation first, and prepare for it.",
        alt: "1:1s: Aicha’s goal is at risk, so Fusion suggests talking to Aicha first",
      },
      {
        id: "feedback",
        name: "Feedback",
        text: "Give a colleague feedback at any time of the year.",
        alt: "Feedback: what colleagues told each person in the team",
      },
      {
        id: "reviews",
        name: "Reviews",
        text: "Write the review with the year’s goals and results on the same page.",
        alt: "A review: each goal of the year with what was reached and Aicha’s own words about it",
      },
      {
        id: "ratings",
        name: "Calibration",
        text: "Compare ratings between managers before employees see them.",
        alt: "Calibration: who gives the highest and the lowest ratings, manager by manager",
      },
    ],
  },
  reports: {
    title: "Make better HR decisions with live data.",
    sub: "See who joins, who leaves and how long people stay. Start from the reports that are ready, or create your own.",
    alt: "Reports: 103 people, 5 left in 2025, 5.4% turnover, 4.4 years on average, 4 open roles",
  },
  ask: {
    title: "An AI assistant that knows your company.",
    sub: "Ask a question in your own words. Fusion answers from your company’s data, shows where the answer comes from, and only uses what you’re allowed to see.",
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
    title: "Make Fusion your own.",
    sub: "Your logo and colours, your web address, your roles and your approval rules. Each employee chooses English, French or Arabic.",
    alt: "The company overview in the chosen colour and language",
    colourLabel: "Company colour",
    colours: { teal: "Teal", blue: "Blue", plum: "Plum", rust: "Rust" },
    languageLabel: "Language of the screen",
  },
  security: {
    title: "Keep your people’s data safe and private.",
    alt: "What employees, managers, HR and administrators can see and change",
    facts: [
      "Each company’s data is kept separate.",
      "Employees sign in with their work email or their company’s own provider.",
      "Changes to records and roles are saved with the date and who made them.",
    ],
  },
  close: {
    title: "See what Fusion can do for your company.",
    sub: "Request a demo and we’ll show you Fusion with your own employee file.",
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
