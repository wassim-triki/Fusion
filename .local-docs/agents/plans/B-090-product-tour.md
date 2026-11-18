# B-090 Product tour: research and scope

Scope page: `B-090-scope.html`, answers in `B-090-scope.answers.json` once the user picks. Started 2026-11-16.
User's ask, 2026-11-16: "product tour now, like always an extensive and clean research product wise, business and ui, followed by the artefact scoping.. then screens".

## What exists
- The setup guide on Home (D-09, B-188, B-474): five steps computed from what the company has (company, organization and people, invite, who does what, Performance), each an Open link to its screen; Hide is per browser (`fusion.guide.hidden.<tenant>.<user>` in localStorage). B-164 F1 made it the tour's administrator track: each step opens the real screen where the tour takes over.
- A joiner's first week on Home (D-117) and on the Team page (D-27, B-184 checklists).
- Helpful empty states in Core HR that name the next step.
- Ask Fusion (B-147): K4 rung 1, names a screen and opens it. Its K4 rung 3 was "shows you around the screen: the product tour".
- Help at the sidebar's foot (B-442) waits on sources; tours can be its first.

## Findings
- **Length kills tours.** Chameleon's benchmarks: 3–4-step tours ~72–74% finish, 5 steps ~22% (2024), 7+ ~16%. Tours started by the user finish far more often than ones that start themselves. So: many short tours, one per moment, never a long march.
- **Patterns combine.** Best onboarding mixes 2–4: a checklist (motivation; one already ticked raises completion, which our guide does with "your company ✓"), short tours (orientation), contextual hints (discovery), empty states (teach in place). Fifteen-item checklists read as homework.
- **Learn by doing beats pointing.** Linear has no tour: onboarding tasks are real issues. Slack centres on one real action, the first message. Notion tailors by what you said you'd use it for. Fusion's guide already does real work (the import); the tour should wait for the real thing, not a Next button.
- **HRIS practice.** BambooHR: setup modules for new customers (company, employee data, benefits); its new-hire packet shows when and where, get-to-know-you questions and the team's faces before day one. Workday: administrators author Guided Tours on tasks, now replaced by Guidance Workspace QuickTips (company-written tips, translated). HiBob, Personio, Rippling, Deel, Factorial document setup workflows and joiner checklists, not in-app tours.
- **AI guidance.** CHI 2025 (GuidedCopilot, "Do it with me"): people struggle to match a chat answer to the control on screen; visual cues fix it. WalkMe pins AI help on elements. HRIS assistants (Ask BambooHR, Bob, Rippling AI) answer in text. Ask Fusion lighting up the spot is the improvement.
- **Sample data.** Label it and make it removable (Amplitude, HubSpot). B-164 Q1 already chose the setup guide on the company's own data over a sample company; the demo presets give real data for the demo.
- **Libraries.** Shepherd.js is AGPL (commercial licence otherwise); driver.js and react-joyride are MIT but draw their own cards outside React and stop at an app's edge. Fusion's apps are separate Next zones (full page loads between Core HR and Performance), so a tour must resume from a server record.

## Architecture calls (on the page, C1–C7)
One guidance system (guide, welcome, screen tours, Show me) on one engine and one progress record; each module ships its tours beside its screens and Ask Fusion reads the same list; steps offered by what the person can do, skipped when their spot isn't there; real company and real actions; progress kept by Identity on the person's membership (the administrator may not be an employee), replacing today's browser-only Hide; at most four steps, Esc closes, the page stays usable; spotlight and step card in `@repo/ds`, right to left in Arabic.

## Settled scope (2026-11-17)
User: "everything looks good to me". Every pick as preselected ([artifact](https://claude.ai/artifact/MCkKPtGxfhNWDdvuz6Ty8R), `B-090-scope.answers.json`).
- Rungs: G1 setup guide with the tour 3 (tours on arrival, steps wait for the real thing, a finish view) · W1 welcome 3 (three stops, manager and team with faces, company colours) · W2 the company's own words 1 (one welcome message HR writes) · F1 your things to set up 2 (each opens its spot, ticks itself) · T1 screen tours 2 (every main screen of ours, four steps at most) · T2 empty states 2 (Show me how) · T3 what's new 0 · S1 Show me 3 (lights the spot, runs a how-to's tour) · E1 find a tour again 2 (Learn Fusion list in Help) · E2 languages 2 · E3 turning it off 1 (each person) · E4 for the demo 1 (start my tours over).
- Q1 it starts right after accepting the invitation (Home opens on the guide or the welcome). Q2 a screen's tour is offered the first time with a small Show me around, never started by itself.
- Not doing: N1–N8 as listed. Calls C1–C7 stand.

## Next
The screens explorer: drawn on real screenshots of the running app (dark, 1440×900) with real demo data, only the tour's parts drawn on top in the DS's tokens (memory `ui-decisions-shown-per-situation`, fourth round). Situations to draw: the spotlight and step card (a pointing step, a do-it step waiting, a skipped spot), the guide's hand-over and its finish view, the welcome's three stops for Leila Baccouche (employee) and for a manager, the first-week list, Show me around on first visit, Show me from Ask Fusion lighting a spot, Learn Fusion in Help, the company's welcome message in Settings. Variants only where taste decides; labels, not paragraphs.

## Screens explorer (2026-11-17)
[Artifact](https://claude.ai/artifact/35cNwujZWD9NiAFjK6QWvA), `B-090-explorer.html`, db doc `explorer/main`; snapshot to `B-090-explorer.answers.json` when the user picks. Backdrops in `B-090-screens/` (local). Nine moments, seven picks; what was decided without asking is in LOG.

## Picks, round 1 (2026-11-17)
Snapshot `B-090-explorer.answers.json` (db doc `explorer/main`, v197). Kept: soft dim around the spot; Show me around at the sidebar's foot ("beside the title is way too ugly"); the welcome in Home; first week in the first-week card; Ask Fusion's window steps aside; Learn Fusion in the Help menu; the welcome message as drawn (user: it shows Fusion is extensible, "the configurability is as small as it will ever be").
Sent back, redrawn in round 2 (db doc `explorer/round2`, only these three on the page):
- Done it. User: "i dont particularly like the way we display that done message ui card". Drawn: *On the page* (the spot moves to the goal's row, its new value lit, the card says "Saved: 7 of 12 findings") and *In the card* (a tick, Saved, the goal and its signal; spot stays on the button).
- Empty page. User: "maybe we'll have to draw a better empty page?" Drawn: *The year ahead* (FY2027's dates, a ghosted Dec–Nov strip with Goals, Check-ins, Reviews) and *Three stops* (three cards with their months); both keep Set up the year and Show me how.
- Guide's finish. User: "a clean integration of both with friendly ui? leaning more towards who's in". Drawn: *Faces lead* (who's in large with first names and a dashed 93 invited, the five steps as one ticked line, the year below) and *Side by side* (who's in left, the steps and the year right).
Round 2 picked (`B-090-explorer.round2.answers.json`): Done it *In the card*, Empty page *Three stops*. The guide's finish (*Side by side*) was "still sloppy": round 3 (db doc `explorer/round3`, only that moment) draws *One band* (who's in as one band with a 7-of-100 bar, then Done and Next tiles, close as an ×) and *Who's in, by name* (the first five who signed in with their times, the other two named, Remind the 93; the steps and the year on the left).
Round 3 rejected: "you are regurgitating the same ai slop ui, go research and build us an actual ui". Research for round 4: finish moments that work show the thing you made, live, as others see it (Airbnb's listing goes "Listed"; Slack hands you a workspace already alive, not a summary); celebration in proportion, one crafted gesture rather than confetti (Mailchimp's high five; confetti backfires); a text statement of completion and one bridge to what's next. So round 4 drops the recap (the sidebar's foot already says All done) and the outer card, replaces Home's greeting while it shows, and draws the company filling up: *Everyone, by unit* (a seat per person, grouped by unit, lit with their face once they've signed in, the newest ringed) and *Today's arrivals* (faces on today's line at their sign-in times, the rest of the day hatched, "93 still to come"). Both: the logo stamps in once, "Carthage · Fresh is open", "7 people are in", Remind the 93, Next: FY2027 opens Tue 1 Dec. Db doc `explorer/round4`.
Round 4 picked: *Today's arrivals* (user: "i said fuck it and went with todays arrival"; a reluctant yes, so its build should stay close to the drawing and be polished, not reopened). Every moment now has its pick; the build plan is next.
Moved out: Home itself. User on the first week: "the home page in general ... is bad, we will need to rethink it from the ground up, but keep it as deferred overhaul"; on the welcome: "why haven't we used [it] more generally in home pages? ... a clean curated version of it for each logged-in user". Now B-510; the tour's welcome and first week are built as drawn and Home's overhaul takes them over.

## Build plan (2026-11-17)
Five sessions, in this order (STATE's queue carries them); the user found eleven too many (2026-11-17: "to many seprate slices, lets optmize"), so pieces that share code or a screen ride together. Each ports its picked drawing closely (`.work/b090/`: `node build.cjs` rebuilds, `node check.cjs m:s:v` renders a moment; round 1 moments in `explorer.r1.src.html`, Done it and Empty page in `r2.*.js`, the finish in `r4.guide.js`), ships EN/FR/AR with the card and spot mirrored in Arabic, and tests its behaviour. Home's overhaul stays B-510.

**Session 1, the foundation (high effort, `security-review`): the record and the engine, proved by one real tour.**
- **B-512 Progress record.** Identity keeps each person's guidance on their membership (the administrator may not be an employee): per tour seen, finished or closed, the guide hidden, tours off; `GET/PUT` on the signed-in membership only, `@repo/api` hook. The guide's localStorage Hide moves there and is deleted. Isolation tests: another membership, another company. `security-review`.
- **Engine, spot and card.** `@repo/ds`: soft dim around the spot, the step card (pointing; do it waiting on the real click with Skip; done in the card, a tick, Saved and what changed; finished), progress segments, the next step's name on its button. `@repo/auth`: the runner (tours registered by each module beside its screens, steps anchored by `data-tour`, skipped when the person can't act or the spot isn't there, four at most, Esc closes, the page stays usable, resumes across zones from B-512's record). Proof: Leila's Goals tour (three steps, Hela's four with her team's plans).

Session 1 built 2026-11-17 (B-512, In review). For the next sessions: a tour is a `Tour` (`@repo/auth`) declared beside its screen and handed to `<Tours>` in the app's frame (Performance only so far; Core HR and the shell add theirs); spots are `data-tour` (`LinkTab.tour` for tabs); a waiting step ends when the screen calls `tourStepDone(anchor, { item, signal, meta })`; another app's tour starts at `<path>?tour=<id>`; the setup guide's hide is `guidance.guideHidden` (`useGuidance`).

**Session 2, the administrator's track.**
- **B-514 Guide hands over.** Q1: Home opens on the guide right after the administrator accepts. Each of the five steps opens its screen where its tour takes over (Brand as drawn: logo, colour, save; organization and people, invite, who does what, set up the year in the same grammar); back on Home the step is ticked.
- **Guide's finish: Today's arrivals.** Replaces Home's greeting while it shows: the logo stamps in once, "Carthage · Fresh is open", "7 people are in", faces on today's line at their sign-in times (Identity's sign-ins: `LastLoginAt`, invite `AcceptedAt`), the rest of the day hatched, "93 still to come", Remind the 93, Next: the year's opening date. A reluctant yes: build it as drawn and polish it, don't reopen it.

Session 2 built 2026-11-17 (B-514, In review). A tour can name where it came from (`Tour.from`); a last waiting step that leads away ends the tour with its notice; the guide's buttons start tours through `setupStepTourHref`.

**Session 3, the joiner's track.**
- **B-516 The company's welcome message.** Settings, as drawn (preview, writing): one message HR writes, kept by Core HR. Small on purpose; the place for more later.
- **Welcome and first week.** A joiner's Home opens on the welcome after accepting: three stops (hello with the company's colours and message, your team with faces, your first week) and a manager's variant with their team; the first week in the first-week card, each item opening its spot and ticking itself (Add your photo as drawn).

Session 3 built 2026-11-17 (B-516, In review). The welcome's mark is `core.welcome` in the guidance record; the first week's tours are `core.first-week.photo|about` (`first-week-tours.ts`), opened from Home with `/core/profile?tour=<id>`; Home reads everything from Core HR's `me/welcome`.

**Session 4, tours on every screen: once the engine exists a tour is mostly declared steps beside its screen, so both modules and the empty pages go together.**
- **B-518 Screen tours, Core HR.** People, a person's page, Organization, the org chart, Team, Insights, Settings; offered on the first visit by Show me around at the sidebar's foot, never started by itself.
- **Screen tours, Performance.** Goals (session 1's tour), 1:1s, Feedback, Reviews, Team, the year's setup; same offer.
- **Empty pages' Show me how.** Performance with no year as *Three stops* (three cards with their months, Set up the year and Show me how); Core HR's empty states that name a next step get Show me how.

**Session 5, finding a tour again; closes B-090 into In review.**
- **B-521 Show me from Ask Fusion.** The Assistant reads the same tour list; an answer that names a how-to carries Show me, the window steps aside and the spot lights (Change someone's manager as drawn).
- **Learn Fusion in Help.** The Help menu at the sidebar's foot with Learn Fusion (every tour the person can take, finished ones found again), Turn off tours (per person), Start my tours over (for the demo). Help's first source (B-442).

Session 5 built 2026-11-17 (B-521, In review): every app's tours are listed in `@repo/auth` `tours/directory.ts` (Learn Fusion and Ask Fusion read it; each app's test holds its tours to it), so a new screen tour is its steps beside the screen plus one line there. A tour across pages marks the step that leads away with `leads`.

## Sources
- Slack onboarding teardowns (a workspace already set up, empty states that teach): https://userguiding.com/blog/slack-user-onboarding-teardown · https://userpilot.com/blog/slack-onboarding/
- Success states, proportion and a next step: https://www.saasframe.io/patterns/success-state · https://userpilot.com/blog/onboarding-screens-examples/
- Mailchimp's high five: https://mailchimp.com/resources/designing-the-freddie-high-five-animation-for-facebook-ads/ · confetti backfiring: https://uxplanet.org/why-confetti-celebrations-backfire-and-how-to-make-them-work-be838a6e7b8b
- Airbnb after publishing ("Listed"): https://www.airbnb.com/resources/hosting-homes/a/what-happens-after-you-publish-372
- Chameleon benchmark reports 2024, 2025: https://www.chameleon.io/benchmark-report-24 · https://chameleon.io/benchmark-report
- Appcues onboarding patterns: https://www.appcues.com/blog/user-onboarding-ui-ux-patterns
- BambooHR onboarding setup: https://bamboohr.screenstepslive.com/m/61969/l/1892247-onboarding-with-bamboohr · new hire packet: https://bamboohr.screenstepslive.com/m/53914/l/588010-employee-view-of-the-new-hire-packet
- Workday guided tours and Guidance Workspace: https://doc.workday.com/admin-guide/en-us/manage-workday/tenant-configuration/navigation/tar1454525177217.html · https://doc.workday.com/admin-guide/en-us/manage-workday/user-experience/guidance-workspace/faq--guidance-workspace.html.html
- GuidedCopilot, CHI 2025: https://arxiv.org/html/2504.15549v1
- WalkMe Pinned AI: https://www.sap.com/mena-ar/products/technology-platform/walkme-solutions-pinned-ai.html
- Linear's onboarding: https://uxdesign.cc/the-onboarding-linear-built-without-any-ab-testing-b035572ced72
- Tour libraries and licences: https://inlinemanual.com/blog/driverjs-vs-introjs-vs-shepherdjs-vs-reactour
- Sample data practice: https://resources.rework.com/libraries/saas-growth/user-onboarding-best-practices
