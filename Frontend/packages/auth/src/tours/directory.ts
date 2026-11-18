import {
  ArrowLeftRight,
  BarChart3,
  CalendarRange,
  FeedbackIcon,
  FileCheck2,
  Network,
  OneOnOnes,
  Settings,
  Target,
  Team,
  UserRound,
  Users,
  type IconComponent,
} from "@repo/ds/icons";

export type TourModule = "core" | "performance";

/**
 * Who a tour is for, beyond the module: `page`, whoever has its page in the sidebar; `insights`, whoever sees Insights;
 * `coreSettings`, whoever may change Core HR's settings; `manager`, whoever leads a team; `changeManager`, whoever may
 * change or propose someone's manager.
 */
export type TourGate =
  | "page"
  | "insights"
  | "coreSettings"
  | "manager"
  | "changeManager";

/**
 * One tour in Learn Fusion and Ask Fusion's list (B-521). The steps live beside the screen, in its app; this is what
 * every app needs to know about each, wherever the person is: its name, where it starts, how long it is.
 */
export interface TourEntry {
  id: string;
  module: TourModule;
  /** The screen's page in its module (`/people`); null when it has no single address (a person's page). */
  page: string | null;
  /** `auth.tours.names.<name>`. */
  name: string;
  icon: IconComponent;
  /** As declared beside the screen (a step this person can't see is left out when it runs). */
  steps: number;
  gate: TourGate;
  /** For Ask Fusion's model, in English: what it shows how to do. */
  about: string;
}

export const TOUR_DIRECTORY: readonly TourEntry[] = [
  {
    id: "core.change-manager",
    module: "core",
    page: "/people",
    name: "changeManager",
    icon: ArrowLeftRight,
    steps: 3,
    gate: "changeManager",
    about:
      "How to change someone's manager (or job, team or place): open their page from People, then Make a change.",
  },
  {
    id: "core.people",
    module: "core",
    page: "/people",
    name: "people",
    icon: Users,
    steps: 4,
    gate: "page",
    about:
      "The People page: finding people with filters, cards or table, opening a person, adding people.",
  },
  {
    id: "core.person",
    module: "core",
    page: null,
    name: "person",
    icon: UserRound,
    steps: 3,
    gate: "page",
    about: "A person's page: their facts, tabs and the actions on them.",
  },
  {
    id: "core.organization",
    module: "core",
    page: "/organization",
    name: "organization",
    icon: Network,
    steps: 4,
    gate: "page",
    about:
      "Organization: the org chart, its views, and adding divisions and teams.",
  },
  {
    id: "core.team",
    module: "core",
    page: "/team",
    name: "team",
    icon: Team,
    steps: 3,
    gate: "page",
    about:
      "My team: who joins soon, the team's year, and what the team says about itself.",
  },
  {
    id: "core.insights",
    module: "core",
    page: "/insights/people",
    name: "insights",
    icon: BarChart3,
    steps: 4,
    gate: "insights",
    about: "Insights: people and performance at a glance, and reports.",
  },
  {
    id: "core.settings",
    module: "core",
    page: "/settings",
    name: "settings",
    icon: Settings,
    steps: 3,
    gate: "coreSettings",
    about: "The company's settings: its sections and how to get back.",
  },
  {
    id: "performance.goals",
    module: "performance",
    page: "/goals",
    name: "goals",
    icon: Target,
    steps: 4,
    gate: "page",
    about:
      "Goals: your plan, each goal over the year, your team's plans, and updating a goal's progress.",
  },
  {
    id: "performance.one-on-ones",
    module: "performance",
    page: "/one-on-ones",
    name: "oneOnOnes",
    icon: OneOnOnes,
    steps: 4,
    gate: "page",
    about: "1:1s: the next 1:1, the team's, booking one and the calendar.",
  },
  {
    id: "performance.feedback",
    module: "performance",
    page: "/feedback",
    name: "feedback",
    icon: FeedbackIcon,
    steps: 4,
    gate: "page",
    about:
      "Feedback: praise, feedback you were asked for, yours, and giving feedback or praise.",
  },
  {
    id: "performance.reviews",
    module: "performance",
    page: "/reviews",
    name: "reviews",
    icon: FileCheck2,
    steps: 3,
    gate: "page",
    about: "Reviews: the reviews you lead, your team's, and review rounds.",
  },
  {
    id: "performance.team",
    module: "performance",
    page: "/team",
    name: "performanceTeam",
    icon: CalendarRange,
    steps: 2,
    gate: "manager",
    about: "The team's performance: the team tree and each person's year.",
  },
];

export const tourEntry = (id: string) =>
  TOUR_DIRECTORY.find((entry) => entry.id === id);

/** Where a tour starts from any page: its screen, asked to run it on arrival. */
export const tourHref = (entry: TourEntry) =>
  entry.page
    ? `/${entry.module}${entry.page}?tour=${encodeURIComponent(entry.id)}`
    : null;
