# B-825: honest review of chapters 1 and 3 to 6 (2026-12-22)

Asked on the voice call after the objectives turned out to be a list of deliverables: "I hope this is not the same bullshit throughout." / "Yeah, of course I want that." Read from the .tex sources by the orchestrator. Chapter 2 is new and not covered here. A review only: nothing was changed, and no fact was checked against the code.

## The same weakness everywhere
- **Lists of what was built, repeated.** In chapters 3, 4 and 5 the introduction, "Release goal", backlog and conclusion each say what the release contains; the general conclusion ("Results") lists it all again. Keep the backlog, fold the goal into the introduction in one sentence, and let each conclusion say what changed for the user.
- **"Implementation" is a tour of features.** Few paragraphs give the problem, the options and why we chose this one. That is what a jury asks about.
- **Old names.** "HR specialist", "tenant administrator" and "platform administrator" instead of HR, Administrator and Platform Administrator; "products" next to "modules".

## By chapter
- **1, context:** fine apart from the objectives. The proposed solution lists features again, so check it against the new objectives and chapter 2's functional needs.
- **3, access:** the best of the three. Real reasons (double click, last administrator, single-use token). Two long textual descriptions could be shorter.
- **4, Core HR:** good core idea (dated history, a change that can be undone, with the manager and team of six). Import is the other strong part. Reports and languages get one thin paragraph together.
- **5, Performance:** the weakest. The year, plans, reviews, calibration, 1:1s, feedback, notifications and Ask Fusion are squeezed into one section. Calibration and Ask Fusion are the original parts and are buried. Give each its own section; shorten the rest.
- **6, tests and deployment:** the difficulties are the best pages of the report (cause, then fix). Deployment is thin: it says the app runs on the development machine. Remove the skipped tests and the import test that timed out by rerunning the suites, not by explaining them. The memory limits of the machine are too long.
- **General conclusion:** "What we learned" is good. "Results" repeats the three releases; cut it to how the question of chapter 1 was answered.

## To check when rewriting
- Text and screenshots against today's app: calibration, the year's phases, import, roles, the demo company's name.
- Test counts, on a fresh full run.
- Hosting: the wording depends on whether it is hosted before the report is handed in.

## Order proposed
5 first (weakest, most at stake), then 6, 4, 3, the general conclusion last. Same method as chapter 2: references first, principles, then our text.

## Chapter 3, plan for the draft (2026-12-23, proposed, waits for the user's go)
User: "fuck today's content,i wat you to do this from first principles irst, and from refs, and then our case thorgouhly studied and then come up with the plan for the draft". The old text is not used. Chapter 5's draft is parked.
- Idea: EY opens a company, then the company runs itself. The release has no HR feature, but everything after it depends on it.
- From the references: backlog, analysis, design, implementation, screens, conclusion, and the same scenarios carried from the description to the screen. Left: UML lectures, a use case diagram per screen, class names in the text.
- Two scenarios all the way: "Open a company" (Platform Administrator) and "Sign in" (Employee). Example: TMS Consult, first Administrator Nadia Ferjani.
- About 8 pages: introduction, goal and backlog 1.5 (12 stories, 53 points, as Table 2.3) - analysis 2 (use case diagram of the release, two descriptions) - design 2 (class diagram; sequences "open and activate" and "sign in") - implementation 1.5 - screens 1 - conclusion.
- Implementation, five short parts: a company is opened completely or not at all (email after the save, repeated request gives the same company); removed access stops at the next request (access number checked by the gateway, token would last 60 minutes); never without an Administrator (two removing each other: company locked, recounted, second refused); a role is an area, a level and a reach; the company's own provider only after its domain is proved.
- Screens: none for now (user, 2026-12-23: "hold off until we're sure on what are the screenshots to include", and they "should be clean and checked for wrongs and issues"). Candidates: activation page, sign-in page in the company's colours, roles table. Platform pages list the other modules or show dates after August, so cropped or left out.
- Logo and colour: promised by chapter 2 without a story, added to the wording of US-01, points unchanged.
- Not here: the four checks (chapter 2), roles by rule and `12-sequence-access` (chapter 4), tests (chapter 6). Never write that wrong passwords are limited: they are not (B-841).

## Diagram audit (2026-12-23)
- Asked after the wrong «extend» in figure 3.1: "audit and check and fix anything like that in the other diagrams". All 18 were checked against UML and the code.
- No people's names in any diagram except the object diagram ("for diagrams like sequence and such, don't bother"): actors are `: Employee`, `: Administrator`.
- Figures for chapters 4 to 6 were corrected too, but are not placed yet; recheck text size on the page when they are.

## Chapter 4, first draft (2026-12-23, on the user's "Start chapter 4")
- Written from zero in chapter 3's shape, old text not used. Idea: the company comes in at once, then keeps changing. Two scenarios all the way: "Import the company" and "Propose a job change".
- New figures: `20-use-case-release2` (one use case per story, languages left out), `21-class-release2` (short version of 09, with the dated unit), `22-sequence-change`; 06 reused. Not used: 04, 05, 08, 09, 12.
- Points unchanged (16 stories, 94). US-23 is now the Manager's proposal; who sets what needs approval is the Administrator, only in the figure. Recording a leave is built but in no story.
- No screenshot, same rule as chapter 3. Backup of the old text: `report-backups/2026-12-23-before-ch4-chapters`.

### Figure order, all chapters (2026-12-23)
User: "misleading organizing ... 4.5 and then suddenly the 4.4 figure". Four were misplaced (3.1 and 4.1 backlogs, figures 3.4 and 4.4). Every figure and table now sits in its own section; the preamble has a barrier before each title. Chapters 3 and 4: x.2 "Release goal and use cases", x.3 "Backlog and main scenarios" (same shape for chapter 5). To make it fit: the token renewal left figure 3.4 (still in the text), the shared-reports paragraph left 4.5. Backup `report-backups/2026-12-23-before-figure-order`.

### Audit, introduction to chapter 4 (2026-12-23)
Fixed: release 2 stories renumbered in sprint order (US-15 to US-20 changed); the global use case diagram uses the same names as the release diagrams; "Administrator only decides" contradicted 2.2; approvals and notifications had no story (now US-23, US-26); 2.6 and 2.7 pointed to the wrong place or number of areas; technologies split in two tables (half-empty page); service line kept as "Strategy and Transactions", the name EY Tunisia uses (pfebook.com, checked 2026-12-23; EY-Parthenon is the global site's wording); unused abbreviations removed (add HTTP, TLS... back with chapters 5 and 6); "Chapter N", "org chart" and digits from 10 everywhere.
Left: the bibliography says "Accessed 21 Nov. / 22 Dec. 2026", after the August end (user to decide, never invent a date). For the abstract: it credits the roles to Core HR, the report puts them in release 1. "See the team's records" and "Set the company's brand" are in figure 2.1 without a story of their own.
Backup `report-backups/2026-12-23-before-audit`.

## Chapter 5, first draft (2026-12-23, on the user's "alright, you know the method, go")
- Written from zero in the shape of chapters 3 and 4, 6 pages, old text not used. Two scenarios: "Approve the team's goals" and "Calibrate ratings". 16 stories, 95 points, renumbered US-29 to US-44.
- New figures: `23-use-case-release3`, `24-class-release3`, `25-sequence-ask`; `15-state-review` corrected (calibration leads to ready, HR releases).
- Corrected against the code: HR approves goals only when the manager is absent, with a reason; when the manager changed, HR picks who writes the review (B-760); the AI is called at most five times per question.
- Calibration of every review in a meeting is written as an option we ruled out, never as something built first (D-35, no trace that it shipped).
- No screenshot, same rule as chapters 3 and 4. Backup of the old text: `report-backups/2026-12-23-before-ch5`.
