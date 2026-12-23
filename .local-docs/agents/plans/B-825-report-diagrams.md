# B-825 Report and jury diagrams

## Tool research (2026-12-22, asked by the user)
- TikZ (in use): exact placement, matches the LaTeX report, vector PDF, already installed. Cost: every box is placed by hand. MiKTeX already has pgf-umlcd and pgf-umlsd.
- D2 0.12.0 (2026-12-19): its best layout engine, TALA, is free and bundled since 0.9.0 (September); built-in PDF, PNG and PPTX export; UML class and sequence diagrams; official agent skill since 0.11. Pre-1.0 with breaking changes; no use case diagram type found in its docs.
- PlantUML 1.2026.10 (November): widest UML coverage; automatic layout, little control over placement; needs its jar.
- draw.io: official Claude Code plugin, editable by hand with the mouse; PDF export needs draw.io Desktop installed.
- Mermaid: for docs inside repositories. Excalidraw: hand-drawn look. Neither suits a printed report.
- No benchmark compares these on quality; most comparisons are vendor or blog opinion.

## Pick
TikZ for all, so the set looks like one family. Only challenger worth a test: D2 on the people and organisation class diagram, same content in both, user picks by eye. Needs the user's yes to download D2.

## Decided
2026-12-22, user: "something that gives YOU the most control… polished to look clean nice professional and simple yet technical enough". TikZ, no D2 test.

## No. 8, people and organisation
Checked against the entities and their database mapping. Simplified on purpose: RelationshipType is ReportingRelationshipType in code; tenant id on every class, job family and level, employment type periods, change records and emergency contacts left out.

## D2 pass (2026-12-22, user: "not bad, i want you to use d2 now")
D2 0.12.0 sits in `diagrams/.tools/d2` (checksum verified). `d2/style.d2` is the look, `sh render.sh <name>` gives a png and a vector PDF (printed by Playwright's browser: D2's own PDF is a picture; Brave hangs headless). Left alone, D2 laid no. 8 out too wide for A4, so the boxes are placed with `left`/`top`. Limits met: class header height is fixed, field names take the header colour.

Picked 2026-12-22: D2, "slightly better, cuz of the cleaner flatter design, although some text is harder to see". Text is now near-black at 21 to 23 px (about 8 pt on A4); keep that as the minimum in every diagram.

2026-12-22: "looks good" on no. 8 was about the style only; the user took it as a draft and did not recognise its content ("idk what even is that diagram"). Redo it from what it must show when its turn comes; name it "Core HR class diagram". User: "make good tradeoffs dont over cook": one draft, one polish pass, show it. D2 child positions are relative to their container and containers resize, so architecture drawings stay flat.

No. 2 second pass (user: "less generic… less ambiguous, yet not bombarded with text"): layers named once on the left with their technology, web apps carry their address, databases their real names, shared code dropped (it is not a running part).

No. 2 marked up by the user: no question-style or chatty arrow labels, no "as backup", no footnote key, outside boxes say what they are for. Put in the figure caption instead: "Dashed arrows are signed (HMAC) calls between services; dashed boxes are modules built by teammates."

Jury review of the architecture, likely questions and what to mention: `defence.md`.

No. 1, global use case (2026-12-22): actors are the seeded roles (Employees, Managers, HR, Administrators) plus the Platform Administrator. Administrator inherits HR because its role gets every company-wide permission. Sign-in is left out; it is implied. TikZ files deleted.

## Order of appearance (2026-12-22, replaces the earlier list and its numbers)
User: "let's handle them by order of appearance on the report… use the other reports as ref". From the three sample PFE reports, not our draft. Draw in this order, one at a time, only when the user says go.
- Ch. 1 Context and planning: Gantt (needs the user's dates; the school guide advises a full page at the end of the work instead, the samples put it early)
- Ch. 2 Analysis and design: 1 global use case (drawn, no verdict yet) · 2 global class · 3 architecture (done)
- Ch. 3 Companies and access: 4 class, companies and roles · 5 sequence, a secured request (after the token fix is live)
- Ch. 4 Core HR: 6 use case · 7 class (the draft was only a style sample) · 8 activity, importing a company · 9 sequence, changing a manager
- Ch. 5 Performance, after the demo walk: 10 use case · 11 class · 12 activity, the performance year
- Ch. 6 Deployment: 13 deployment (needs the hosting decision)
Global class is back: all three samples have a class diagram of the whole system. Review states dropped, mostly covered by 12.
Source files keep their old numbers (02 = architecture, 08 = Core HR class) until the set is final.

Global use case, second version (2026-12-22, user: "make it a lot better, however you find that"): actors stand between the modules, Core HR on the left and Performance on the right, so nothing crosses and each row is one role. Replaces the two-column version. Caption to add: "Every use case requires signing in; a hollow arrow means the role can also do what the other one does."

Global use case accepted 2026-12-22 ("Keep it, next one").
Global class diagram (`d2/03-class-global.d2`, written by `.tools/class-global.py`, relations by `.tools/links.py`): 20 main classes, two attributes each, in three frames that are also the three databases. Dashed arrow = refers to an employee by id, across databases. Left out on purpose: tenantId on every class, PerformanceReview's own link to employees, the join and history classes. Caption to add: "Every class also carries its company's id. Dashed arrows point to an employee in another service's database, by id only."

## UML rules every diagram is checked against (2026-12-22)
User: "I don't [want] stupid mistakes, make research on how these should look, jury academics are heavy on UML". The first global class diagram was rejected ("very odd… unprofessional"): blue table headers and database frames read as a schema. From uml-diagrams.org (UML 2.5), Vanderbilt's "UML mistakes" and SEBook:
- Class: name, attributes, operations; features left-aligned, lower-case first letter; real type names; static operations underlined; an attribute never repeats an association (no ids of other classes).
- Association: a name with a reading arrow, or a role at the end; a multiplicity at both ends. Two different roles = two associations, never "2".
- Filled diamond only if deleting the whole deletes the parts. Our foreign keys are Restrict, so none on the global diagram.
- Use cases: subject name top left, «subsystem» for a module, actors outside and named as in `plans/names.md` (Employee, Manager, HR, Administrator, Platform Administrator), plain lines, hollow triangle at the general actor.
Class diagram: landscape full page in the report.

## Locked 2026-12-22 (user: "do a final pass… and let's lock them in"). Change only if the code changes or the user asks.
- Global use case, `out/01-use-case-global.pdf`. (2026-12-22: "Ask Fusion a question" added under Employee, in its own «subsystem» Assistant; its line crosses the two Manager lines on the left. Locked by the user the same day.) Every use case has an endpoint, every actor is a real role. Caption: "Every use case requires signing in. A hollow arrow means the role can also do what the other one does."
- Global class diagram, `out/03-class-global.pdf`, landscape full page. 83 attributes, types and operations match the code. Caption: "Main classes with a selection of attributes and operations; every class also belongs to one company (tenant)."
Before submission, from the repo root: `python "refrences and academic stuff/diagrams/.tools/audit-class.py" 03-class-global` checks the class diagram against the code again.
Link names are upright and unique (italics mean abstract in UML).

Reference reports' matching diagrams are kept in `refrences and academic stuff/reference-diagrams/` (user, 2026-12-22: keep for later). Deployment diagram waits for the hosting choice.

## List as of 2026-12-22, replaces the order above
Test for each: which jury question does it answer, and what is lost without it? The school guide requires no UML diagram, only a work schedule, about 40 pages and captions.
- In: global use case ✓, global classes ✓, architecture ✓, roles and permissions (object, was companies and roles), a secured request (sequence; the token fix is live since 2026-12-22, ready to draw after the class diagrams), importing a company (activity) ✓, one employee's history (object; replaces the "changing a manager" sequence, my proposal, user has not objected), the performance year (activity, after the demo walk), Ask Fusion (sequence, added by the user), deployment (hosting choice), Gantt (dates).
- On hold, not cut (user: "hold off the decision of cutting them"): Core HR use case and classes, Performance use case and classes. I had argued they repeat the global ones; all three reference reports have detailed use cases, Achref also has detailed classes. Settle before chapter 4.

## Compared with the three reference reports (user asked, 2026-12-22)
Counted from their figure lists, without logos and screenshots: Achref about 40 in 130 pages (18 use case, 6 class, 9 sequence, 2 activity, 1 state, component, package, 2 deployment), Balti 15 in 115 (9 use case, 1 class, 2 sequence), Eya 12 in 71 (5 use case, 1 class, 2 sequence, Gantt). Ours: 15 planned for about 40 pages, the densest of the four; at least eight want a full page.
- Same backbone: global use case, use cases per part, global classes, sequences, architecture, deployment, schedule.
- They have, we don't: a text table per use case (all three; actor, precondition, main steps, exceptions). Necessary by that rule, for the report session; my suggestion is three or four.
- Gap in ours: no diagram of an everyday HR action changing data. If one is added, a job change (Karim proposes, HR approves), suggested to the user, not taken up for now.
- User's verdict: our direction is better than theirs; what the three share counts as necessary for us too. Diagrams only for now, the set stays at 15. "Locked" means done for now: diagrams may be changed, removed or added while the report is written.

## Printed text size on A4 (calculated 2026-12-22, 2.5 cm margins; not test-printed)
Text size on a sideways full page: global classes 6.4 to 6.8 pt, Performance classes 6.2 to 6.5, access sequence 6.3, Ask Fusion 7.0, Core HR classes 7.1 to 7.5; the rest reach 8 or more on a sideways page or upright (import 7.2 to 8 upright). Upright, every class and sequence diagram falls under 6 pt. Fixed the same day (user: "Fix them"), content unchanged: access sequence 7.5, Performance classes 7.5, global classes 7.3 (names on the lines are smaller, about 6.6). All three need a full sideways page. In Performance, Competency and RatingScale moved, and the two lines that stopped short of Employee now touch it. Accepted ("looks good") and polished: borders looked uneven because pdftoppm rounds thin lines to whole pixels, so `.tools/borders.py` gives every thin line one width and the pictures come from the browser at twice the size. All twelve were rendered again, content unchanged.

## Roles and permissions, object and class diagram, locked 2026-12-22
`out/04-object-roles.pdf`. Two people of the demo company (TMS Consult) with the same permission (core.employee.view) and a different reach, all read from the local database (Planning, Mid-year and Late year copies agree): Karim Belhadj holds Managers because he leads a team, his direct reports; Oussama Ben Ali holds HR by the rule set in the demo ("anyone in HR Operations"), the whole company. Both also hold Employees, left out; Nadia was not used because she is also a manager and the administrator. If the demo data is renamed, change `.tools/object-roles.py`.
- Three class diagrams were tried first (code names; plain names; code names with enumerations): "difficult to read", "still complicated". If the user has to study it, the jury will too. The last one became `05-class-roles`.
- Object diagram rules: names underlined (`name: Class`), real values, plain links, no operations, no multiplicities.
- For later class diagrams: code names, and enumerations rather than comments.
- Caption: "Two people of the same company. Both may see job records: Karim, a manager, for the people who report to him; Oussama, in HR, for the whole company."
- Both in the body of chapter 3, side by side: the object diagram first (the example), then the class diagram (`out/05-class-roles.pdf`, the structure). User, 2026-12-22, on my appendix idea: "no, no, no". No diagram goes in an appendix.
- The class diagrams are one map and three close-ups: global (every area and how they connect, plus invitations, notifications and saved reports), roles, Core HR, Performance.
- File names: number, diagram type, subject (`04-object-roles`, `05-class-roles`), asked by the user 2026-12-22.
- `05-class-roles`, polished the same day ("more coherent all together"): each enumeration beside the class that uses it, tied by a dashed «use» arrow and with a gray header; `type` and `isSystemProtected` dropped from AccessProfile. Landscape. Both roles diagrams write values the same way (Team, Rule, DirectReports).
- Both locked 2026-12-22 ("save both"). No bold inside the boxes: only class and object names are bold.

## Importing a company, activity diagram, locked 2026-12-22 (questions in `defence.md`)
`out/06-activity-import.pdf`, from `Features/CompanyImport` (service, reader, bring-in worker) and the demo's import beats. Two swimlanes, HR and Core HR; lanes and actions in the `.d2`, diamonds, edges and guards by `.tools/activity.py`.
- Activity rules (uml-diagrams.org): solid circle start, bull's eye end, rounded actions, open arrowheads, guards in brackets on every branch of a decision, a merge diamond wherever paths meet again.
- Left out: discarding an import, adding or removing files, a file Fusion can't read, job family suggestions, changes to people already in Fusion, last days.
- Caption: "Nothing is written until HR confirms. If the import stops partway, it continues where it left off."
- Reviewed against UML and teaching guidelines the same day (user asked "adheres to what academics expect"): one action per box, verb first; guards on each decision are opposites; every action has one flow in and one out, no black hole or miracle; actor matches "Import company data" in the global use case. No fork or join because nothing runs in parallel. No published grading rubric found.
- If the jury asks what the AI receives: headers, fill and uniqueness figures and masked shapes for unknown columns, plus job titles when the file gives no job family (never who holds them). It only suggests; HR confirms column meanings and can change families.
- A failure before anything is written reopens the import for review; the diagram shows only the later failure, which keeps what is in.

## One employee's history: dropped 2026-12-22
The user wasn't sure of it and agreed to drop it. The dates are already in the global class diagram (Employment, WorkAssignment, ManagerRelationship); chapter 4 gets a screenshot of a person's history and two sentences. Next: Ask Fusion (sequence, ch. 6).

## Ask Fusion, sequence diagram, locked 2026-12-22
`out/07-sequence-ask-fusion.pdf`, from the Assistant service (`AskService`, `ModuleSkills`) and `AssistantSkillHost`; drawn by `.tools/sequence.py`.
- First version was general (loops, "skills", "results"); user: "barely explains or describes the process". Now one real question from the demo: Karim asks how the team is doing on goals, the AI picks `team_goals`, Performance returns only Karim's reports. The counts (15 people, 5 at risk) come from the rehearsal on `midyear-25`; the answer's wording is an example, the AI writes it each time.
- Sequence rules (uml-diagrams.org): `sd` frame with its name, lifeline names not underlined, filled arrowhead for calls, dashed line and open arrow for replies, execution bars. Calls are numbered so the text can refer to them.
- Third version: every arrow a plain sentence, after the user didn't know what `getSkills` or `complete` meant. Verdict: "you removed some technical stuff I liked, and it feels like we're skipping some stuff too".
- Fourth version: technical calls with names that explain themselves, plus the skipped steps. It asked the AI in two places, which made the loop confusing.
- Fifth version ("refactor the whole thing, make it clearer and polished"): one `loop (1, 5)` with one call, `askAI(request)`, as in `AskService`; an `opt` for "the AI needs data" (check it is listed, run it with the token, keep only this person's reports, add the data to the request); two UML notes in the empty left side. "Lookup" is the code's skill; names are readable versions of the code's. Landscape. Rule for the next ones: keep the technical form, but every name must read without explanation.
- Sixth version (current): the user found `request = request + data`, `isListed` and the either/or reply hard to parse. No variables and no nested box: each arrow means one thing, what is sent is written on it, and a note says when steps 5 and 6 repeat. The check that the AI's choice is on the list is only in the text and `defence.md`.
- What the AI gets back here, per person: name, plan status, progress, number of goals on track, at risk and off track, next one-to-one. It does the counting.
- Left out: the web interface and the Gateway (it belongs to the secured request diagram), Identity's lookups, the backup model, errors. One round can run several lookups.
- Caption: "Karim asks how the team is doing on goals. The AI requests the team_goals lookup, and Performance returns the goals of the 15 people under Karim. Calls between services go through the Gateway."
- Gap: Ask Fusion is not a use case in the locked global use case diagram; adding it was offered to the user.
- Text for the report, under the figure: "Some questions need more than one lookup. To answer 'How is Yasmine doing on her goals?', the AI first asks for `find_people`, then uses the result to ask for `goals`." Also mention that Fusion checks the AI's choice is on the person's list, and the term *function calling*. A harder question in the drawing was considered and left out; it can be shown live, after trying it several times.

## Core HR use case, locked 2026-12-22
`out/08-use-case-core.pdf`, written by `.tools/usecase-core.py`. Landscape, full page.
- How it got here: 1 too thin and vague; 2 (packages, actors between them) "strayed too far from the norm"; 3 classic but a long list. The user asked for one critique of the first and the last, then the final: the first's layout (managers and HR on opposite sides, their work meeting in the middle) with the last's content.
- Rule: one system box, actors outside it, included and optional use cases in the middle. A name must stand alone ("Check against the rules", "Draft the change with AI").
- 16 use cases plus 5 in the middle. Who does what checked against the starting roles (`AccessProfileTemplates`, `RoleAreas`) and the controllers; a company can change its roles. The administrator’s two need `SettingsPeopleDataManage`, which HR does not hold at the start.
- «include» Check against the rules: proposing runs them as a dry run, HR's own change applies them. Not on Decide: only approving runs them again.
- «extend»: Draft the change with AI (`people/{key}/draft`, both roles), Invite to sign in (`HireInvite`), Reassign their team (only when the leaver has one), Share the report.
- Left out: withdrawing or cancelling a change, dotted-line managers, storing documents, workforce figures, who sees each field, checklists (three use cases removed 2026-12-22 after the lock: joining checklist, its setup and the manager's side; built, but cut from the rehearsal and never met by the user), open positions (removed the same day), exports, notifications.
- Caption: "Every use case requires signing in. A hollow arrow means the role can also do what the other one does; «include» always happens, «extend» is optional."
- Next: nothing can be drawn yet. The performance year waits for the demo walk, the Gantt for the user's dates, deployment for the hosting choice.

## How Fusion checks access (was "secured request"), sequence, locked 2026-12-22
`out/12-sequence-access.pdf`, drawn by `.tools/sequence.py`: Karim opens Yasmine's page.
- First version showed only the checks: "barely shows anything interesting". Second was a table-like figure, not UML: rejected without being read ("did you forget how we make sequence diagrams?"). Rule: a diagram agreed as UML stays UML, in the form of the locked ones; improve the content, never swap the form.
- Third version started at sign-in; reviewed as a jury would and cut, because password sign-in has no attempt limit (follow-up proposed 2026-12-22) and drawing it invites the question.
- The user asked for "white lies" to plug holes. Not done: a jury can ask to see it in the code. Choose what to show, leave out what is weak, fix real gaps; never draw what Fusion does not do.
- Current: opens with what is inside the token (a note, same values as the roles object diagram), then the checks. Three notes: the token's contents; "Core HR reads Karim's company from the token."; "How much is sent back depends on Karim's role." The last two were first written as slogans; the user disliked the wording, not the information, and wanted them back when they were removed. Caption: "Karim opens Yasmine's page. Core HR looks for Yasmine in Karim's company, then checks whether Yasmine is on Karim's team." Two `break` (access removed, 401; another company, 404) and one `alt` (on the team or not).
- The user wants data isolation in it (step 7) and sees it as a good slide. Place in the report left open; my suggestion is chapter 3, right after the two roles diagrams.
- A colleague outside the team is not refused, Core HR sends less. Only another company is refused, as 404, so Fusion does not confirm the person exists.
- Checked in code: `TokenService`, `AccessTokenSigningKey`, `AccessTokenValidation`, `TenantAuthorityGateMiddleware`, `InternalTenantAccessController`, `TenantResolutionMiddleware`, `CoreHRDbContext`'s tenant filter, `PeopleProfileQueryHandler`, `PeopleAccess.DecideAsync`.
- Known trade-off, for the defence: the web app keeps the token in the browser's local storage, so a script injected in a page could read it; it lasts 60 minutes and is refused as soon as access changes.
- Simplified: web app left out; the company filter is on every query, shown once; the token also carries an access version, which is what steps 3 and 4 compare; the page is several requests, shown as one. Names are readable versions of the code's.

## Performance use case, locked 2026-12-22
`out/11-use-case-performance.pdf`, written by `.tools/usecase-performance.py`. Same layout and rules as Core HR's.
- Who does what checked against `AccessProfileTemplates`, `RoleAreas` ("plans", "cycles") and the controllers. Rating scale, competencies and questions are HR's (`SettingsManage` comes with "cycles"), not the Administrator's as first listed. The Administrator has nothing of their own here, so is left out; the global diagram shows they can do all HR does.
- "Analyse the results" is Insights (HR only, `CanAdministerCycles`).
- «extend» only: Improve a goal with AI (also works on a team goal, not drawn), Attach evidence, Send a reminder, Draft the review with AI, Choose who gives input (Fusion picks the colleagues, the manager may change them, D-40).
- Left out: development goals, notifications, calendar feed, company values, exceptional approval, exports.

## Direction for the big class diagrams (user, 2026-12-22; replaces the version above)
"Trade-offs in favor of conveying the information and simplicity of explanation, not 100% faithful to the code, but not the extreme opposite too." The global one should be "a lot more encompassing and less specific", depth belongs to the module ones. Core HR: "mostly a few unique systems partitioned into multiple atomic classes", which must not cost covering more unique systems.
- Proposed rule: a class earns its place by showing a different system. Allowed: leave out, fold a helper class into its parent. Never: invent a class, a link or a multiplicity.
- Order agreed ("Yes, Core HR first"): Core HR, then Performance, then the global one rebuilt from both (it is unlocked; one box per system, two or three attributes, no operations).

## Core HR classes, locked 2026-12-22 (with the trimmed use case diagram)
`out/09-class-core.pdf`, written by `.tools/class-core.py`. Landscape, full page. 14 classes, 3 enumerations.
- How it got here: 1 five systems cut into 13 classes; 2 one class per system but no enumerations; 3 everything, 17 classes and 8 enumerations, "a good base", then "what is complex, not intuitive or just there to fill up space"; the user said "make the cuts", then "fix the spacing… tidy this up": rebuilt on a 4 x 5 grid, Employee over two rows, no empty cell; then "respect the contents instead of the grid shape": each box is as big as its measured text, centred on its column. Same sizing for the next class diagrams.
- Rules for the next class diagrams: a box stays only if one sentence explains it and that sentence matters; enumerations sit beside their class with a dashed «use» arrow (without it the user read them as orphans); no explanatory note; about a dozen lines at most in the central class.
- Completeness pass 2026-12-22 (user: "i dont know if it includes all of the important stuff yet"): every stored entity compared with what the demo and the use cases need. Added EmployeeChange (hire, job change, leave, departure, with its date) and ApprovalRule, what act 2 runs on. Removed open roles (user) and Notification (belongs in the global diagram).
- "updates" folds WorkforceChangeEffect, which also covers assignments and manager links. ChangeRequest «use» ApprovalRule: the rules are read when the change is asked for, there is no stored link.
- Shorter names than the code: EmployeeChange (WorkforceChange), ChangeKind (WorkforceChangeKind), ApprovalRule (ChangeApprovalRule), ChangeRequest (WorkforceChangeRequest), CustomField (EmployeeFieldDefinition), CompanyImport (CompanyImportSession), ManagerType (ReportingRelationshipType). The map is `REAL` in `audit-class.py`; 61 attributes, types and operations match the code.
- ManagerType shows the two kinds the app uses; the code lists four more. CustomFieldType is no longer shown as a box, for the grid.
- Folded: OrgUnitEffectiveState into OrgUnit, EmployeeFieldValue into "fills in".
- Left out: checklists and their tasks (user: not important, never met in the rehearsal), open roles, notifications, saved reports (belong to an account, no link to any class here), planned invitations, a unit's dated history, who asked for or decided a request, unit types, job families and levels, home address, emergency contacts.
- Caption: "Main Core HR classes, simplified. Links cover the whole history; every class also belongs to one company (tenant)."

## Performance classes, locked 2026-12-22
`out/10-class-performance.pdf`, written by `.tools/class-performance.py`. Landscape, full page. 13 classes, 3 enumerations, plus Employee from Core HR.
- Chosen by comparing every stored entity with the demo's chapter 3: the year, plans, goals, updates, feedback, praise, 1:1s, development goals, reviews, peer input, calibration, rating scale, competencies.
- Shorter names than the code: PerformanceYear (PerformanceCycle), GoalPlan (EmployeePlan), Goal (Objective, `scope` is OwnershipScope), GoalUpdate (ProgressUpdate), Review (PerformanceReview), Calibration (CalibrationSubject), RatingScale (RatingScaleVersion), PeerInput (PeerRequest), OneOnOne (OneOnOneSeries). 60 attributes, types and operations match the code.
- Folded: ReviewRound into "ends with", ReviewItemResponse into "assesses", CalibrationSession into Calibration, DevelopmentPlan into "works on", Participant into the links to Employee. "between" 2 = the manager and the report. "contains" is no black diamond: company and team goals have no plan.
- Left out: feedback requests and what feedback is about (a goal or a competency), 1:1 meetings and agenda, company values on praise, review questions, plan decisions and change requests, update requests, evidence, who owns a team goal, who approves a plan, notifications, settings.
- Caption: "Main Performance classes, simplified. Employee comes from Core HR; every class also belongs to one company (tenant)."

## Global classes, sideways again, 2026-12-22 (not locked)
An upright 15-class version was rejected (user): "you oversimplified the global class diagram. The problem wasn't that it was sideways... Keep it sideways if you have to, even like its own page with the figure title. Just structured in a way where the text is readable."
- `03-class-global`: the 25 classes with their types, on their own landscape page (`afterpage` + `landscape`, 26.4 cm wide). About 8.7 pt instead of about 7: columns follow the boxes, `[0..1]` left off the attributes, Job straight above WorkAssignment.
- The audit reports 10 differences: all are those missing `[0..1]`.
- Captions are plain names (user: long ones "reek of AI slop. Keep it simple"). Legends go in the text. Applies to every figure and table from now on.
- Design system section and figure 2.5 cut (user doubted it belongs; none of the three reference reports has one). Two sentences in 2.8.2 keep the shared look. The figure stays in `diagrams/` for the presentation.

## Global classes, rebuilt as the map, locked 2026-12-22
`out/03-class-global.pdf`, written by `.tools/class-global.py`. Landscape, full page. 25 classes in three UML packages (Access, Core HR, Performance), about one per system, one to four attributes, no operations, no enumerations. The first version is kept in `previous/`.
- Same class names as the three close-ups, so a reader can go from the map to the detail. 47 attributes match the code.
- Employee is the bridge: an account is an employee through TenantMembership, and every Performance conversation, plan and review points at Employee.
- Simplified: two roles on one class are drawn as one link with "2" (a review has the employee and the reviewer, feedback an author and a receiver, a 1:1 two people); praise "2..*" (author and recipients); ManagerRelationship is the "manager" link of Employee on itself.
- New here: Invitation (InviteToken), Notification (Core HR's; Performance has its own table), SavedReport.
- Left to the close-ups: grants and rules of a role, places, custom fields, documents, import, approval rules, peer input, calibration, rating scale. Insights and Ask Fusion store nothing.
- Caption: "Main classes of the platform and how the three areas connect, simplified. Every class except Tenant and ApplicationUser belongs to one company (tenant)."

## Checkpoint 2026-12-22 (user: "make that a checkpoint or current progress with the diagrams")
Twelve of fifteen locked. Copy of the sources, tools and PDFs: `refrences and academic stuff/report-backups/2026-12-22-diagrams-checkpoint/`. Left: Gantt (dates to confirm), the performance year (demo walk), deployment (hosting).

Next, proposed to the user, not yet agreed: bring the report's text up to date where the demo doesn't matter, one chapter at a time, checked against the code and the locked diagrams. The draft is a full one from November (about 13,000 words); its facts and structure are reused, never trusted.
- Doable now: ch. 2 (first: most of the locked diagrams go there), ch. 3, ch. 4's text, ch. 1 except its calendar, the general introduction.
- Waits: ch. 5 and every screenshot (demo walk), ch. 6 test counts and deployment, conclusion and abstract (last).
- Known stale: actor names (tenant administrator, HR specialist) in ch. 1 to 5, all diagrams in place are the November ones, no mention of the signing key pair, no frontend test count.
- Dates: `rapport/facts.md` has the internship as 2 February to 2 August 2026 and the draft has a 13-sprint calendar inside it, but about three quarters of the commits are dated August to December. The user must say what the report's calendar covers before the Gantt is drawn.
- 2026-12-22, later: dates stay 2 February to 2 August 2026 in the report (user: "the jury won't look at the repository"), so the Gantt can be drawn. The user stopped the start on ch. 2 to ask about the introduction and ch. 1: both are still the November text. Nothing in `rapport/` changed yet; backup in `report-backups/2026-12-22-before-diagrams/`.
- Ch. 2, checked in the code, to fix when it is written: single sign-on secrets are encrypted, only passwords and tokens are hashed; MediatR is in Core HR and Performance only; "refuses a change dated before another planned change" is confirmed (`Change.BeforeScheduled`, also on the same day); brand settings missing from the requirements; add "one app and service per module" to the design choices; the three `fig:deployment` references need that figure or a rewording.
- Live view of the report (user, 2026-12-22: "a tab on the right where we could see the PDF… update when you modify the latex"): `preview_start` `report-live` (localhost:8790), then `sh rapport/tools/live/build.sh` after each edit, about 30 s. It builds only what `tools/live/draft.tex` lists (introduction and ch. 1 now) and keeps the last good version when a build fails. When a chapter is added there, add its labels to the filter in `build.sh`.
- Ch. 1 review (2026-12-22, pages read, nothing changed yet): the critique generalises ("most tools only keep the current situation", Arabic) without sources, and Workday/SuccessFactors probably contradict it: check and reword. Existing tools get one paragraph, no comparison. "Nothing carries over" is said three times and its answer in the table is weak. No reason given for Scrum. Ask Fusion missing from the objectives and the solution table. Fig. 1.1 boxes misaligned. Tables 1.2/1.3 cut a paragraph in two. Code review by the technical lead said four times. "Study/Critique of the existing" read as translated French. Gantt to move here from ch. 6.
- 2026-12-22, ch. 1: the user keeps the section titles ("the jury is more familiar with that terminology"): Study of the existing, Critique of the existing. Existing tools section comes first, and **the user chooses the tools before anything is written** ("don't jump to conclusions"). Always compare with the reference reports: Achref compares families plus the client's old spreadsheet, criteria in rows, own app as last column; Dorra and Eya use three named tools with strengths and weaknesses.
- Found on the products' pages or in search results: dated history in Workday, SuccessFactors Employee Central, Odoo (20.0 docs, `hr_version`); calibration in Workday and SuccessFactors; Arabic in Workday; BambooHR up to about 1,000 employees, no Arabic listed. So the November claims "most tools only keep the current situation" and "handle Arabic poorly" must go. Not settled: full Arabic support in SuccessFactors, dated future changes and calibration in BambooHR, calibration in Odoo, what is used in Tunisia.

### Ch. 1, existing tools, third draft (2026-12-22, waiting for the user's verdict)
- Second draft rejected: "we've overdone it with how many solutions", "reads in a way that's not a human at all", "just follow what the others do with the format", table "literally 3 lines". Asked: one relevant local solution.
- Format now, from the reference PFEs: short intro, one table (Solution, Description, Strengths, Weaknesses), critique as a short list, Problem statement (new section), Proposed solution as a feature list.
- Products: Levia HR (local; Tunisian by its own statement, still a pilot), BambooHR (seen by the user), SAP SuccessFactors (heard at EY). Dropped: TASSARUF AMALA (payroll only), Talenteo (points to Algeria), Odoo, Workday.
- Tables: full grid with a tinted header (environment `gridtable` on tabularray, `\cellitem` for bullets; nicematrix needs a newer LaTeX than installed). Done in ch. 1 only; ch. 2 to 6 still have the three-line tables, to convert when each chapter is reworked. User on the grid: "a big improvement on the tables. I like that."
- Bibliography: "You are doing too much. Keep it for things that actually matter." One source per product, no page-by-page citations.
- Cut from ch. 1 as unconfirmed, then confirmed by the user on 2026-12-22 ("I confirm it"): EY's clients use different HR tools, so consultants learn or configure one per client and can't reuse the work. In `facts.md`; one sentence added to the locked Problem statement ("Yeah, add it"), its ending varied so it doesn't repeat the introduction.
- Payroll stays named as outside Fusion, since the local product is built on it.
- "We're too focused on calibration": out of the comparison; limits are now cost and complexity, flexibility, difficult start, dependence on the publisher. User is fine with weaknesses being pushed "a little bit"; kept as judgement (cost, flexibility, heaviness), no false checkable facts.
- Removed after the user's check: "still in a pilot phase", "designed first for the American market", "usually with consultants". "High cost" for SAP kept by the user ("Keep it"), knowing Fusion has no price.

## Roadmap: introduction and chapter 1 (finish all four before chapter 2)
- [x] Existing tools, critique, problem statement, proposed solution (locked 2026-12-22).
- [x] **1. Scrum and calendar** (locked 2026-12-22 by the user on a voice call, confirmed "lock in"; report row written in steps at the user's ask; Gantt redrawn after Achref's: one row per phase, week scale; daily meeting worded generally on the user's "do any generic thing here", not confirmed that it was held): why Scrum, short comparison with the sequential approach, cycle figure, Gantt moved here from ch. 6.
- [x] **2. Project presentation and objectives** (locked 2026-12-22, "Yeah, sure" on a voice call; one bullet, Ask Fusion, added to the locked Proposed solution; the design system is written as "meant for all of Fusion's modules", the user's decision, although colleagues' apps use `@repo/ui`; the sign-in package is shared by all; Onboarding under Youssef, the user's choice for two modules each, not confirmed by the repository): school frame and supervisors; Ask Fusion in the objectives and proposed solution; our share told once; code review told once (kept in the Scrum part); fig. 1.1 redrawn.
- [x] **3. EY:** logo, a little more on what EY does. (Locked 2026-12-22, "Okay, seems good", "Yeah, yeah, it is", with the logo 20% bigger. Logo taken from the user's Restitution 1 slides, `assets/ey-logo.png`, no download; the EY section uses the version with the current slogan (`assets/ey-logo-slogan.png`, same slides), the cover keeps the plain one. Modules figure: the D2 version was "boring", its theme "just not it", its shell sentence "way too generic"; redrawn as the product in the app's own look (`diagrams/app/00-modules.mjs`), accepted 2026-12-22 ("Sure, sure, sure. We can keep it."); `scrum` and `gantt` are still TikZ. "People Advisory Services" checked on ey.com. No founding date or Tunisian headcount: not on EY's pages.)
- [x] **4. General introduction** (locked 2026-12-22, same words; go: "Just get it done."): five paragraphs after Achref, Dorra, Eya and the school guide: field, problem, question, project as an aim, chapters. No result, no design system, no word "tenant" there. Ch. 1 opening says "question" instead of "problems"; its conclusion already fits.

**"Tenant" stays in the report** (user, voice call 2026-12-22: "Tenants was not a problem. It can stay."): explained once in 1.3, then used for the company inside Fusion, in every chapter. "Company" for a client business in general.

Confirmed by the user: Zaineb Ben Chiekh as Product Owner and Baha Eddine Hzami as Scrum Master are a formality nobody would dispute; Digital Engineering sits inside Technology Consulting; for the HR side they only know "there's a people thing in EY", so check the name on EY's site or word it generally. Git history: all three interns have commits in the shell and the gateway.

## Chapter 2, principles from the reference reports (2026-12-22, agreed the same day: "Sure", voice call)
Asked: "look at the other references first from first principles before contaminating anything with what we currently have". Read before opening our chapter 2; nothing here compares with it. Page numbers are the printed ones. A = Achref, D = Dorra, E = Eya; the two summer reports (Ashref p. 9-12, Sarra p. 10-14) are 20-25 pages long and count for less.

### What each one does
| Part | Achref, ch. 2, p. 30-47 (18 p.) | Dorra, ch. 2, p. 12-29 (18 p.) | Eya, ch. 2, p. 19-39 (21 p.), design in ch. 3, tools in ch. 4 |
|---|---|---|---|
| Actors | table with portal, role, description; includes the scheduler (p. 30) | definition, then three bullets (p. 13) | one sentence, a single actor (p. 19) |
| Functional | 60 numbered sentences by module, 3 p. (p. 31-33), then a table linking them to backlog and sprint (p. 33-34) | 12 bullets, "Gestion de…" (p. 13-14) | bullets by feature, one page of it on PCB and wafer defects (p. 20-21) |
| Non-functional | prose, then a table: attribute, threshold, how it is checked (p. 34-35) | four bullets, each with the tool used (p. 14-15) | three bullets, each with the library used (p. 21-22) |
| Backlog | table, 98 stories, points, by feature and sprint, 3.5 p. (p. 35-38) | table by feature, priority, days, 4 p. half empty (p. 18-21) | table, full sentences, priority, hours, 6 p. (p. 23-28) |
| Use cases | two global diagrams, one per portal, a paragraph before each (p. 38-40); details in the sprints | one global, then a page describing each actor again (p. 16-17); details in the sprints | one global (p. 33), then four detailed ones with text tables, 6 p. (p. 33-39) |
| Classes | analysis diagram, full page sideways, one paragraph on its centre and its rules (p. 40-42) | global diagram, then each class in bullets (p. 22-23) | in ch. 3, two lines of text (p. 40) |
| Architecture | logical: three layers, package diagram; async work; physical: deployment diagram (p. 41-44) | logical in four layers, deployment, physical (p. 23-26) | physical, then logical, both before the use cases (p. 30-32) |
| Technologies | one entry each with its logo, why it was chosen and what was rejected, 3 p. (p. 45-47) | one entry each with its logo and a general definition, 3 p. (p. 26-28) | tables with logo and general definition, in ch. 4 (p. 42-45) |

How the parts lead on: A is a chain (path in ch. 1, needs, backlog, use cases, domain, architecture, p. 30) and its conclusion hands the first sprint its subject (p. 47). D puts the use cases before the backlog (p. 15-18). E puts Scrum, Gantt and sprint planning in the middle of the analysis (p. 22-30). The sprint chapters then start again from this backlog, cut into tasks (A p. 48, D p. 28 of its ch. 3).

### Shared, only one, weak
- **Shared by the three:** actors, functional, non-functional, backlog, global use case, classes, logical and physical architecture, technologies; an introduction and a conclusion, which the school guide requires (guide p. 2).
- **Only A:** numbered needs traced to the backlog and sprint, non-functional needs that can be checked, a reason and a rejected alternative for each technology, a paragraph that says what to see in each diagram.
- **Only E:** detailed use cases for the whole project in this chapter, Gantt and sprint planning here, a table of the computer used (p. 44).
- **Weak:**
  - The same thing told several times: A's 60 needs and 98 stories nearly repeat each other (p. 31-38); D describes the actors twice, and differently (configuring belongs to the administrator on p. 13, to the engineer on p. 17).
  - Non-functional needs that are wishes or library names: "fluide", Shadcn, Chakra UI (D p. 14, E p. 21-22). A says why this fails (p. 34).
  - Textbook definitions of an actor, a backlog, a class diagram (D p. 13, 17, 22; E p. 19, 22, 40).
  - Diagrams nobody can read or that say little: classes too small (D p. 22, E p. 40), every use case tied to "S'authentifier" (D p. 16, E p. 33). A replaces those lines by one note (p. 38).
  - The architecture is described, and its choice is not explained for the project. D gives the general advantages of microservices (p. 26), and its figure shows Vault and PostgreSQL that the text there never mentions.
  - One captioned figure per logo: 16 in A (p. 45-47), 8 in D (p. 26-28).
  - Headings cut from their figure and half-empty pages (D p. 15, 21, 29; E p. 33).

### Principles for our chapter 2
**By the end the reader must know:** who uses the product and for what, what was to be built and in which order, what the main objects are, how the system is put together, and why it was made that way. The reader is not a specialist (guide p. 2).

1. **One chain.** Each part answers the question left by the one before: who, what they need, under which conditions, in which order, with which objects, on which system, with which tools. The question of ch. 1 opens it and the first release closes it.
2. **Say each thing once.** Needs at the level of a feature, stories at the level of an action. If two parts say the same, one is cut or shortened.
3. **A need can be checked.** A non-functional need says what the system guarantees and how it is verified, and names no library.
4. **Global here, detail in the releases.** One view of the whole for use cases, classes and architecture. Detailed use cases, sequences and design classes go where they are built (A and D do this, E doesn't).
5. **A choice comes with its reason,** taken from the project's own needs, and with what was set aside. This holds for the architecture first, then for the technologies.
6. **A figure earns its page.** It is readable when printed, announced before it appears, and its text says what to notice instead of listing its boxes.
7. **No lessons.** No definition of UML or Scrum terms; a word is explained only when the reader needs it for this project.

| Part | Needed because | Form |
|---|---|---|
| Actors | everything after is said in their terms | short table |
| Functional needs | sets the scope | by module, a few lines each |
| Non-functional needs | they justify the architecture | table: need, what is guaranteed, how it is checked |
| Backlog | shows the order, and the release chapters start from it | compact table by feature; the full stories sit in the releases |
| Global use case | sums up who does what on one page | figure, one paragraph |
| Global classes | gives the vocabulary of the design | figure, one paragraph on its centre and its rules |
| Architecture | answers "how is it built", the jury's likely ground | figure, then the decisions in prose |
| Technologies | a jury expects them | one table: tool, role here, why this one |

**There by habit only:** a figure per logo, the computer used, the editor and office tools, definitions, a paragraph per actor after the use case diagram, two separate architecture parts when one figure can show both. Deployment is needed once in the report, not necessarily here.
**Length:** the guide asks for about 40 pages in total and no code (p. 1-2); A has 129 pages, so its 18 can't be the measure. Aim for about 10.

## Chapter 2, review against the principles (2026-12-22, nothing changed in the chapter)
Read in full in the November PDF, printed p. 7-16 (10 pages), and checked against the code, `facts.md`, `names.md`, the locked chapter 1 and the locked diagrams.

### By principle
| Principle | Holds | Breaks or missing |
|---|---|---|
| 1. One chain | the order is close to right | the question of ch. 1 (one product, adapted by each company, data kept apart) is never picked up (p. 7); the use case diagram comes after the backlog, away from the needs it sums up (p. 10); the technology table lands alone after the conclusion (p. 16) |
| 2. Say it once | stories are only in the release chapters | isolation told three times (p. 8, 12, 13-14); signed calls between services twice (p. 12, 13); roles by rule here (p. 12) and again in ch. 4; the epics' "Content" column repeats the functional needs (p. 8, 9) |
| 3. A need can be checked | isolation and server-side checks are precise | no need says how it is verified; "Usability" is a wish; several give the solution (signed token, shared packages) instead of the guarantee (p. 8) |
| 4. Global here | yes for stories and detailed use cases | request path sequence (p. 14) and roles by rule (p. 12) are details of releases 1 and 2 |
| 5. Choice with its reason | the best part: each decision has need, choice, drawback; isolation compares three options | the biggest choice, separate apps and services, is never explained; the technology reasons are mostly general and none says what was set aside (p. 16) |
| 6. A figure earns its page | the logical architecture reads well | the class diagram and the request path are too small to read (p. 11, 14); the text lists boxes; one line of text alone at the top of p. 9, a heading alone at its foot |
| 7. No lessons | none | nothing to do; the MoSCoW and Fibonacci mention can stay in one short clause |

### Facts to correct
- Names: "tenant administrator" and "HR specialist" everywhere become Administrator and HR; "products" becomes "modules", as in ch. 1.
- HR is "chosen by name" (p. 7): chosen people or a rule.
- "Secrets are stored only as hashes" (p. 8): passwords and tokens are hashed, single sign-on secrets are encrypted.
- Suspension "takes effect immediately" (p. 8): on the next request.
- "Audit trail that cannot be edited" (p. 8): the database itself enforces it only for the access audit (`HardenAccessAuditAppendOnly`); in Core HR and Performance the application only adds entries. Word it as "only adds entries".
- "Each module has its own service" (p. 8) and "each service has its own database" (p. 13): not for all. Platform administration uses Identity, Recruitment and Onboarding have no service of their own in the repository, the Assistant stores nothing. Say: one app per module, one service per area of data, one database per service that stores data.
- "We could have copied Core HR's tables" (p. 12): Performance does keep the name, job, unit and manager of each participant for the year (`Participant`). Say it asks Core HR for current data and keeps only what the year needs.
- MediatR (p. 16) is in Core HR and Performance, not in all our services. PlantUML (p. 16) is no longer used: D2. The AI providers (Gemini, Groq as backup) are missing. Base UI could be named with the design system.
- Missing needs: the company's brand (it is in the locked use case diagram), HR's analysis of the results.
- Confirmed: .NET 10, EF Core 10, YARP 2.3, Next.js 15.5, React 19, Tailwind 4, TanStack Query 5, TypeScript 5, next-intl 4, xUnit 2.9, Vitest 4; refusal of a change dated before a planned one; role recalculation every six hours; 503 without Core HR.

### Against chapter 1
- Backlog totals agree: 53 + 94 + 95 = 242 points, 44 stories, sprints 2 to 12. Ch. 1 is locked, so the totals stay: brand and results analysis go inside existing stories.
- Ch. 1 says HR imports the files, like the locked diagram; US-15 and its description in ch. 4 say the tenant administrator. Fix with ch. 4.
- The diagrams and the app say "goals", ch. 1 says "objectives". Use "goals" from ch. 2 on, tied to "objectives" once.
- Ch. 1 already explains "tenant" and the import story: no second explanation here.

### Keep, rework, move, drop
| Part today | Verdict |
|---|---|
| 2.1 Introduction, 2.10 Conclusion | rework last, from the finished chapter |
| 2.2 Actors | keep the table, shorter, new names; external services go to the architecture |
| 2.3 Functional needs | keep, add what is missing; the global use case follows it: `01-use-case-global` |
| 2.4 Non-functional needs | rework as a table: need, what is guaranteed, how it is checked |
| 2.5 Backlog | keep the table, without the repeated "Content" detail |
| 2.7.1 Classes | replace by `03-class-global`, sideways full page; new text on Employee as the link between the three areas |
| 2.7.2 Dates | keep, right after the classes, shorter |
| 2.7.2 Roles by rule | move to ch. 4, which already explains it; one sentence stays |
| 2.7.2 Shared tables, own data | keep, inside the architecture |
| 2.8.1 Logical architecture | keep, `02-architecture-logical`; add why separate apps and services, with a single application as the option set aside |
| 2.8.2 Four checks | one short paragraph here; the detail and `12-sequence-access` go to ch. 3, after the two roles diagrams; `request-path` dropped |
| 2.8.3 Physical architecture | move to ch. 6 with the deployment diagram, once hosting is chosen; ch. 6 and the conclusion point to that figure |
| 2.9 Technologies | keep one table, reasons from the project, what was set aside where there was a real choice |

Other accepted diagrams: `04`, `05`, `12` in ch. 3; `06`, `08`, `09` in ch. 4; `07`, `10`, `11` in ch. 5 (Ask Fusion is a story of release 3). All tables become `gridtable`. Keep the labels `ch:analysis`, `sec:decisions`, `sec:tenancy`, used by ch. 3 and 4.

## Roadmap: chapter 2 (2026-12-22)
**Scrapped and written again from an empty file** (user, voice call: "chapter two, as a whole, is for scrapping and redoing based on our new research and approaches"). Old sentences, tables and structure are not reused by default; the "keep / rework" verdicts above only say which subjects matter.
- Old chapter, its figures and the live build files: `refrences and academic stuff/report-backups/2026-12-22-chapter-2-before-rewrite/`. Kept there for later: roles by rule (ch. 4), the four checks (ch. 3), deployment text and figure (ch. 6), and the shared tables and own data decisions to weigh in part 4.
- `fig:deployment` is a temporary label at the end of the new file, so the conclusion still builds until ch. 6 is written.
- **Nothing that exists is fixed, this roadmap included** (user, voice call: "let's not lock ourselves into anything that exists or not"). The accepted diagrams can be used, not exclusively; new ones are welcome. Start from what the reader needs and what the references showed.
- Gap check against the references and our own objectives, 2026-12-22:
  - Added, **inside one service** (part 4, new package diagram): Achref (p. 41-43) and Dorra (p. 23-26) show the layers of the code; ours only showed the services from outside, so "how is a service built" had no answer.
  - Added, **work done without a user** (part 4, one paragraph): imports, reminders, role updates, emails. Achref has it (p. 41); Fusion relies on it and nothing said so.
  - Added, **the design system** (part 5, one figure from the app): it is an objective in the locked ch. 1 and no chapter presented it.
  - Added, **the link from needs to backlog** (part 2): rows named after the groups of 2.3, with the release that delivers them, as Achref does (p. 33-34), without a separate table.
  - Dropped: roles by rule and the detailed access checks (told in ch. 4 and ch. 3), the second architecture part.
  - All three references have the deployment diagram in this chapter. Ours stays planned for ch. 6 because the hosting isn't chosen.
  - Proposals for other chapters, not decided: Ask Fusion as a section of its own in ch. 5 (an objective, today one paragraph). No whole chapter is missing.
- The app and the diagrams say "goals", ch. 1 "objectives": tied once in 2.3, "goals" after that.
**Whole chapter written 2026-12-22, live tab p. 10-21, one verdict for all of it** (user, voice call: "I'd rather see the whole chapter").
- Changed while writing: non-functional needs come before the use case diagram (page breaks, and all needs are then together); a comparison of three ways to store several companies' data; the consistency check sits in the design system section, not in the table.
- Level to aim for (user, voice call): "fit nicely with how other reports do it, not necessarily also their pitfalls ... in the average or above it. A little bit." Compared with A, D and E: same parts, 12 pages against 18 to 21; only the deployment diagram is elsewhere (ch. 6), and 2.8.1 now says so.
- New figures: `13-package-service` (inside Core HR) and `14-design-system` (real components, put together for the report, not a screen). Class diagram sideways on a full page.
- `sec:decisions` and `sec:tenancy` now point to their real sections. Only `fig:deployment` is temporary (ch. 6).
- [x] **1. Who uses Fusion and for what:** actors, functional needs, global use case diagram. Actors say who and why, the lists say what, the figure says who does what, so nothing is told twice. The accepted diagram is used as it is, full width.
- [x] **2. Conditions and order of the work:** non-functional needs with how each is checked, backlog by feature with the release that delivers each (about 1.5 p.).
- [x] **3. The main objects:** global class diagram, why every change keeps its dates (about 1.5 p.).
- [x] **4. The architecture:** diagram, why separate apps and services, inside one service (new diagram), work done without a user, where the data is kept, how companies stay apart (about 3.5 p.).
- [x] **5. Interface, technologies and closing:** the design system (one figure), technology table, then the introduction and conclusion (about 2 p.).

## Second look at the introduction, chapters 1 and 2, 2026-12-22 (not locked again, the user looks first)
User (voice call), on the seven objectives: "Let's actually list what should be listed... I don't know why this is a thing to begin with." Then: "I just want what we did for the objectives... for what we have now as a whole, so it stays consistent." Copy from before: `report-backups/2026-12-22-before-second-look/`.
- One job each: objectives = what we want (four, after the question, in "Problem statement and objectives"); proposed solution = the answer to each limit of the critique; functional requirements = the only full list.
- "Goals" for employees, "objectives" only for the project. This replaces the rule above that tied the two words together. Chapters 3 to 6 still say "objectives".
- The full problem, consultants included (confirmed by the user), is told once, in the problem statement.
- Table 2.2 against the tests: the refused change of history is in Performance's audit and it is Fusion that refuses, not the database; no test covers the history of access. Modularity now cites the test that refuses a company without Performance.
- E4 is "Changes, reports and languages"; totals unchanged. Figure 2.4 stays (user: "The package can stay").
- Teamwork row dropped from the technologies (already in 1.7.2).

## Shortening pass on the introduction, chapters 1 and 2, 2026-12-22 (waiting for the lock)
- User: content "actually nice", too much text as a whole. Diagram, titles and the removed design system section are approved ("they look good, yes").
- About 30% less running text; tables, figures, the question, objectives and four checks unchanged. Backup: `report-backups/2026-12-22-before-shortening/`.
- Dropped here, usable later: the path of a request, page by page, and the copy of participants in Performance (chapters 3 and 5).
- Chapters 3 to 6 are drafted at this length (`rapport/style.md`).

## Modules figure, 2026-12-23 (not locked)
User: it "makes me look like a boaster", four modules against two each; "the modules are core HR and performance". Now six modules, two per intern, all the same colour; Platform administration and Ask Fusion are left out of the figure; the text says we built them. (A shared row above all six was rejected: it looked as if the colleagues were part of them.) Presentation and later chapters: our modules are two. Backup: `report-backups/2026-12-23-before-modules-figure/`.

## Package figure (2.4) redrawn, 2026-12-23 (waiting for the user's verdict)
User: "not liking the 2.4 figure that much". Was a folder list with empty space and five «use» labels. Now aligned layers, full width, shared kernel underneath, no «use» (the text explains the arrow); Domain shows three classes from the global class diagram, Workforce added to the features. Written by `.tools/package-service.py`. Two small uses of Features by Infrastructure in the code are not drawn. Backup: `report-backups/2026-12-23-before-package-figure/`.

## Plainer text under the subtitles, 2026-12-23 (waiting for the lock)
User: "under some of these subtitles we have so much explanatory bullshit, like it's so botty". Chapter 1 cut by about a fifth, chapter 2 by about a third, tables and lists nearly unchanged; the rule is in `rapport/style.md`. Dropped, usable for the defence: why Platform is separate, no gaps between assignments, why the domain stands alone, actors working together. Backup: `report-backups/2026-12-23-before-plainer-text/`.

## Technologies and tools (2.9), 2026-12-23 (waiting for the lock)
User asked whether a bare table was right, then "take a second look at the technologies. And then push in the final version". All three reference reports show logos and list tools, so: a logo column, a tools table, title now "Technologies and tools". Checked against the code: Radix UI added (our components use it), React and TypeScript got their own reason. Logos in `rapport/figures/logos/`. Visual Studio, VS Code and Postman come from what is installed on the user's machine with 2026 traces: the user confirms them. Figma, pgAdmin and Docker left out.

## "Three interns", 2026-12-23
User: cut it "by like 90%", "it's good that we mentioned it before, like in terms of context". Said once, in 1.3; reworded in the introduction, chapters 1, 2 and 6, the abstract and the acknowledgements. Chapters 3 to 6 follow the rule in `rapport/style.md`.

## Fusion 1's review, 27 points, 2026-12-23 (`rapport/review-intro-ch1-ch2.md`)
Checked against the text and code. Exact wording for 8, 10, 13, 14, 15, 19 and 22 proposed to the user in chat; nothing applied yet except "trois stagiaires", missed in the French abstract.
- `ManagerRelationship` is dated in the code, so 13 is a sentence, not a redraw. Table 1.4 got blurry through today's "interns" cut (15).
- Worth the pages: 3 (personal data, half a page), 12 (alternatives, inside the table), 11 (two sentences), 5 (one sentence). Later: 9 with chapter 6, once measured. Not now: 6 and 7 (that part was locked by the user), 18 beyond one or two sources (user: "Keep it for things that actually matter").
- Open for the user: 1 (real dates), 2 (AI), 4 (where the needs really came from), 16 (were the Scrum meetings held).

User's answers, 2026-12-23: the calendar stays as it is, ending in August, with no mention of later work; nothing about AI-assisted work; the Scrum meetings happened, some dates missed; no more questions about where the needs came from. The risk of the public commit dates and of the school's AI rules was said once, clearly. Limits kept: no invented interviews or sources for the needs, no sentence denying the use of AI. The seven wording fixes were not understood as written: explained again in plain words, waiting for the yes.

## Only our modules, 2026-12-23
User: "After mentioning the other modules' existence and intern's existence in the context, we should stop referring to those. Let's talk just about if it was just our project". Other modules removed from figure 2.3, chapters 2, 3 and 6 (the Teamwork part of chapter 6 is out). Languages row stays as it is. Dates and AI: closed, don't raise again. Abstract brought up to date in both languages. Still there, for chapter 3: the module list in the roles class diagram (`05-class-roles`). Backup: `report-backups/2026-12-23-before-own-modules-only/`.

Four corrections applied 2026-12-23 ("yeah just make everything make sense, keep it simple"): role history, Administrator and HR, class names and manager dates, backlog rows. Stories for notifications and AI drafts are to be written with chapters 4 and 5. Waiting for the lock.

## LOCKED 2026-12-23: introduction, chapters 1 and 2
User: "sure", to the lock and to starting chapter 5 next. Copy: `report-backups/2026-12-23-locked-intro-ch1-ch2/`. Chapter 5 in progress.
