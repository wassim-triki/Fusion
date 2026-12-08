# B-548 — The demo run

The one place for the demo: plan, story, acts, shots, open questions. The board and STATE only point here. Update in place; no second file.

**Index**
1. Status — where we are now
2. Brief — what the user asked
3. Plan — the seven steps
4. Story — architecture of the acts
5. Shots — the report's screens
6. Acts — beats per act
7. Open questions
8. Findings — from rehearsals (step 2 on)

## 1. Status
Step 1 (the demo itself). All acts drafted (1, 2, 3, 3b, 4, 5); the most inclusive run first, shaved later (user 2026-11-24). Prepared states drafted (§6). The company is cast and seeded (B-566, 2026-11-26): presets rebuilt on Kairos Ingénierie, act 1 rewritten for Open a company with its workbook. Next: step 2, rehearsal from the prologue and act 1 (B-548).

## 2. Brief
User 2026-11-23: a live demo on the hosted app in a couple of days, online, ≤10 min, supervisor and a technical jury who will ask questions. Local confirmation first, then hosting. "no half assing ... step by step with a good discussed plan, we discuss everything". One full run we're happy with regardless of time, timed, then carved.

## 3. Plan
1. The demo: story, acts, beats.
2. Local rehearsal of that run, one step at a time; findings into §8. It is also B-548's walkthrough: after the run, a sweep of the surfaces the run doesn't touch (settings, insights and reports, Platform's other pages, profile, notifications, the colleague modules only for breakage).
3. Fixes, re-rehearsed until clean; sign-off; shots captured.
4. Hosting: where, domain, settings, deploy; SSO and AI decided here.
5. Hosted rehearsal of the same run.
6. Run sheet: accounts, order, what to do when something fails.
7. Q&A prep for the technical jury.

## 4. Story (agreed in principle)
- Like an edited video: real use-case acts, an act card before each (number, title, the problem in one plain line, who), a journey strip. Live, each act starts from its own prepared state (tenant at the right moment, person signed in, own window), so a failed act doesn't spoil the next.
- Thread: a company's year, each act opening on an HR problem; cards name the problem, never the feature.
- Cast (B-566, `data/demo-company.json`): TMS Consult (renamed 2026-11-27); [HR admin] Nadia Ferjani, Head of People; [Manager] Karim Belhadj, Structural Engineering Manager; [Employee] Yasmine Hamdi, Structural Engineer; the generous manager in act 4 Thomas Lefèvre (MEP); their director Mourad Chebbi. Acts 2–5 still read the placeholders; each act's preset copy takes the plain name with `demo-preset.mjs front <preset>`.
- Acts: 1 Moving in · 2 People change · 3 The year starts · 4 The year ends · 5 The employee's side.
- AI only where it does the act's job: 1 the import; 2 Ask Fusion inside and outside the manager's reach; 4 drafts from the year (plan coach in 3 only if it reads in seconds).
- Builds on B-395's two acts and the presets (`data/README.md` › Demo presets).

## 5. Shots (agreed as a starting point)
A screen enters the report only if: (1) a sentence points at it; (2) it shows the job done, real data, the payoff state; (3) marked parity / improvement / new, the latter two first; (4) no other shot makes its point; (5) readable at half a page. Pool: beats tagged `shot`, crossed with the report's outline §3.7, §4.7, §5.7. The outline's "calibration nine-box" is calibration's full view since D-71: a grid of the rating against the goals' grade (potential not rated), faces dragged across; name it so in the report. ≈12 in the body, light theme, 1440×900, rest in annex C. Captured after sign-off.

## 6. Acts
Drafted from code and log; the rehearsal confirms each beat.

### Act 1 · Moving in (draft)
Card: "TMS Consult runs its 250 people in spreadsheets." Who: Fusion's team, then Nadia Ferjani, the Head of People.
Starts from: Fusion's admin on `/platform` (window A), Mailpit (B), the workbook and the logo on the desktop (`make-walkthrough-import-files.mjs <domain>`: `TMS Consult - Headcount <year>.xlsx` and `TMS Consult logo.png`); no live company of that name (archive the last run's; no preset holds the plain name).
1. Fusion's admin: Open a company in Platform's sidebar. One screen: the name (the address follows), the logo dropped in and the blue swatch (their sign-in previews beside it), modules as switches (Core HR always on), Nadia as first administrator (name and work email); "Open TMS Consult and invite Nadia". Home's timeline gets the new company at its first stage. `shot` 3.7
2. Mailpit: the invitation in TMS Consult's colours, linking to the company's own address.
3. Nadia opens it: TMS Consult's sign-in, sets a password, "Do you work at TMS Consult?" yes. `shot` 3.7
4. Home: "Set up TMS Consult".
5. Drops the workbook (two sheets, English headers: Headcount and Org structure, managers by full name, Joined as dd/mm/yyyy, a Gross salary column); Fusion reads it (AI: CoreHR `CompanyImportAi`, Groq) and says what it understood: the levels (Company, Division, Dept, Team), managers matched by name, the salary column left out, three people who left, four with no site, one with no start date, "Structural Eng." beside "Structural Engineer". `shot` 4.7, the payoff.
6. Reviews the chart from the file; answers what's left; brings it in.
7. People and the org chart filled; the guide moves on. Back on Platform (window A), the company's handover moves to "people in".

8. (B-581, user 2026-11-28 "do it then") Nadia turns on Microsoft in Settings › Sign-in; the next person she invites sees "Continue with Microsoft" on their invitation and comes in through it (Development's made-up Microsoft provider locally; hosted needs Fusion's own Microsoft app or stays local-only, decided in step 4). A new company starts on password only, so before this beat nobody sees Microsoft or Google.
9. Settings, a brush over how much the company can shape (user 2026-12-05: "configurability is a big part of demoability ... just brush over how much configuration a tenant can do"). About a minute: Nadia opens Settings and the sections scroll past (brand, details, employee fields, lists, jobs, places, roles, approvals, checklists, sign-in, notifications), each opened for a second; she changes one thing live, the one act 2 needs: Approvals, Job and Manager on, so a manager's move waits for HR. Brand and sign-in were already shown (steps 1 and 8); Roles comes back in act 2 step 4; Performance's own settings are act 3 step 1. The presets carry the same approvals (`company.mjs`).

### Act 2 · People change (draft)
Card: "[Employee] moves to another team on the 1st, and everything has to follow." Who: [Manager], [HR admin], then [Employee].
Starts from: a running company (a preset), [Manager] (window C), [HR admin] (D), [Employee] (E).
1. [Manager] (Karim) opens [Employee]'s page (Yasmine, his own engineer), Propose a change, writes it in plain words ("Yasmine joins Thomas Lefèvre's team from 1 January"); Fusion fills the change (AI, Core HR `ChangeDrafter`, Groq); sends it. `shot` 4.7 person page. (Recast 2026-12-04: a manager proposes only for their own people, by design; asking for another team's person was the script's error. "Request someone" stays an idea, not for the demo.) (2026-12-05: `fresh` asked approval for nothing, so Karim's change was scheduled at once and Nadia had nothing; presets now require HR approval for job and manager changes; act 1 shows Nadia setting it, beat 9.)
2. [HR admin]: Needs you shows the request; approves in place; it says when it applies.
3. Org chart: slide the date to the 1st; [Employee] moves under [Manager]. `shot` 4.7 org chart. (2026-12-06, user: next pass plans two changes, not one, so Plan's two-column layout fills.)
4. Who sees what: [Employee] sees their own page and team, not others' details; HR's Roles shows Managers held by rule from Core HR. `shot` 4.7 roles.
5. [Manager] asks Ask Fusion about [Employee] (answers), then, a minute later, about someone outside their team (nothing). (2026-12-07 rehearsal: the bubble was missing until the Assistant product was on, now on by default, B-659. Karim asked "how is yasmine doing on her goals?" → "no goals set yet" with her card and Show me: true on `fresh` but flat, so ask about something act 2 has, e.g. her team and her move. "what is ahmed ben slimane's salary?" → "Salary details are not available in employee profiles": nothing given away, but it reads as missing data rather than not his to see.)
6. [Employee] switches to Arabic: the app flips right to left.

### Act 3 · The year starts (draft)
Card: "Everyone needs goals by the 31st, and HR chases them by email." Who: [HR admin], [Employee], [Manager].
Starts from: `nextcycle` (next year drafted) for beat 1; `planning` (12 days in) from beat 2, after a "12 days later" card.
1. [HR admin]: the year set up as a draft (dates, who's in, company objectives, competencies); Launch.
2. [Employee] starts their plan: Fusion suggests goals from their job and the company's objectives (AI, Performance `PlanStarters`); the coach sharpens one (AI, `ObjectiveCoach`); weights; aligned to a company objective; submits. `shot` 5.7 goals.
3. [HR admin]: the year at Planning, who hasn't sent a plan; Nudge them (the reminder in Mailpit).
4. [Manager]: Needs you on Home, [Employee]'s plan; approves (or asks for a change).
5. [HR admin] closes planning: the preview names who it affects; the year at Execution.

### Act 3b · During the year (draft)
Card: "Goals drift during the year, and nobody notices until September." Who: [Employee], [Manager].
Starts from: `midyear` (about 180 days in).
1. [Employee] records a monthly check-in; one goal at risk.
2. [Manager] sees it on the team, asks [Employee] for an update.
3. Their 1:1: the agenda, the actions owed ("tick it here", Undo). `shot` 5.7 1:1s.
4. Feedback and praise: [Manager] gives praise, it shows Around the company on Home.

### Act 4 · The year ends (draft; B-395 act 2)
Card: "September: reviews are due, and managers rate differently; one gives everyone a 5." Who: [HR admin], [Employee], [Manager].
Starts from: `lateyear` (about 330 days in, the round drafted, opening in 3 days).
1. [HR admin]: the year-end round ready, and the HR setup behind it (questions from the library, competencies and what each level asks, the rating scale); opens it today; the year at Review.
2. [Employee] writes their self-review from a draft of their year (AI, Performance `ReviewDraft`). `shot` 5.7 review.
3. Peers: [Employee]'s peers asked; one answers.
4. [Manager] writes [Employee]'s review beside the year, from its draft (AI).
5. Meanwhile (`meanwhile-lateyear.mjs`, run off-screen): about 80% of the company write theirs.
6. [HR admin] in calibration: a generous manager's 5s and a 5 against off-track goals flagged; brought to 4 with a reason; the rest kept; the full view's grid (rating against goals' grade, D-71). `shot` 5.7 calibration.
7. Releases: the year reads Results out; the rest "still being written".

### Act 5 · The employee's side (draft)
Card: "[Employee] opens their results." Who: [Employee].
Starts from: `nextcycle` (results out, next year drafted from tomorrow).
1. Home: their result is in; opens it: the rating, the manager's words, the calibrated outcome.
2. Acknowledges it.
3. Their year in one place: goals, check-ins, 1:1s, praise, last year beside it.
4. Next year: unfinished goals carried over, ready when planning opens.

### Prepared states (draft)
Each act on its own copy so no act changes another's; presets per `data/README.md` › Demo presets, rebuilt (`reset`) before each rehearsal and the morning of the demo.
| Act | Copy | Windows signed in | Also |
|---|---|---|---|
| Prologue | none | signed out, `localhost:3000/` | — |
| 1 | the company opened live (archived after each run) | Fusion's admin on `/platform`; Mailpit | the workbook and logo (`make-walkthrough-import-files.mjs`) |
| 2 | `fresh` (Core HR only, nothing in Performance) | [Manager], [HR admin], [Employee] | check the setup guide doesn't distract |
| 3 beat 1 | `nextcycle` (launch next year; unfinished goals carried) | [HR admin] | — |
| 3 beats 2–5 | `planning` | [Employee], [HR admin], [Manager] | Mailpit for the nudge |
| 3b | `midyear` | [Employee], [Manager] | — |
| 4 | `lateyear` | [HR admin], [Employee], [Manager] | `meanwhile-lateyear.mjs` run off-screen at beat 5 |
| 5 | `lateyear`, right after act 4's release | [Employee] | — |
Changed from the acts above: act 5 continues act 4's company ([Employee] opens the results just released) instead of `nextcycle`, because act 3 launches `nextcycle`'s next year; act 5's "next year" beat is shown by act 3 beat 1's carry-over.

## 7. Decisions and open questions
Decided (mine, 2026-11-24):
- A1 starts from Fusion's side: multi-tenancy is report ch. 3's claim; the easiest beat to cut later.
- A1 gets a demo workbook shaped like a real HR export (French headers, managers by name, dd/mm/yyyy dates, a few blanks), so what the AI reads shows. The no-AI path is rehearsed too.
- Prologue = the opening (user 2026-11-24: "opening is great, lets us explain fusion with a landing page as support"): the hosted landing page explains Fusion and proves it's live; the hero and the first scroll (import) carry it, then act 1. Its headline "Move your HR out of the spreadsheet" is act 1's problem.

Decided with the user:
- Renamed (user 2026-11-27, rehearsal 2): "Kairos Ingénierie" was mine alone ("that name is stupid af ... lose this french bullshit"); Stratum Engineering applied without asking was rejected too ("you should've suggested and waited for confirmation"). Picked from a longer list: TMS Consult, `tms-consult.test`, code TMS, logo a white "TMS" on the blue tile; "we don't care about real life" (real firms with the name are fine). The act 1 workbook is English now (Headcount: Emp ID, Surname, First name, Work email, Job title, Dept, Reports to, Office, Joined, Gross salary, Status; Org structure: Code, Unit, Parent, Level; levels Company, Division, Dept, Team). People's names kept. Presets keep the old name until `reset` (before act 2).
- Data (user 2026-11-26): Carthage and its presets were testing, not the demo's company. First Platform's roster (B-557), then a new company seeded for this story (B-566).
- The company, mine (2026-11-26, B-566): Kairos Ingénierie kept (no Tunisian company of that name found); a bureau d'études with five poles (Buildings, Infrastructure, Energy and Industry, Project Delivery, Corporate Services), sites in Tunis, Sfax and Sousse, a white "K" on the blue tile, eight foreign hires among 250. The cast above sits in Buildings so acts 2–4 share one team (Karim's structures team, Thomas's MEP team next door). Open a company's blue swatch is `#2563EB`, not `#1D4ED8`: act 1's company shows the slightly lighter blue until its HR changes it in Brand; the presets use `#1D4ED8` (step 3: add the swatch, or keep).
- The demo company's taste (user 2026-11-26, picked from options; "i will keep the rest for you"): an engineering consultancy (working name Kairos Ingénierie, renameable), about 250 people, royal blue `#1D4ED8`, an international mix of names (mostly Tunisian, a few foreign hires). Left to me: the final name (checked against real Tunisian companies), logo, sites, departments, the cast for [HR admin], [Manager], [Employee], and the generous manager in act 4. Mine against my recommendations: they picked consultancy over a solar installer, 250 over 120, and blue over teal.
- AI, free only (user 2026-11-24: "we cant afford a paid ai key right now, but we have to showcase ai"). Agreed 2026-11-24 ("okay"); layer 1 goes on step 3's fix list:
  1. Core HR and Performance take Ask Fusion's provider list (Gemini first, Groq behind) instead of Groq alone; a live probe of Gemini on their structured calls first. App work, before sign-off.
  2. Separate buckets: Groq's free caps are per model (8,000 tokens/min, 200,000/day), Gemini's apart; services spread so one act can't drain another's.
  3. Budget: tokens per AI beat measured in rehearsal; no AI beat closer than a minute to another; no AI calls on demo day before the demo.
  4. Backup per AI beat: the same step already done, real output from the rehearsal, in a prepared window.
| Beat | Feature | Provider | When it fails |
|---|---|---|---|
| A1.5 | Import reads the columns | Groq (CoreHR) | Goes on without AI: columns left for the person to match; the act works, its payoff is gone |
| A2.1 | The change written in plain words, filled in | Groq (Core HR) | Fields filled by hand |
| A2.5 | Ask Fusion | Gemini, then Groq (Assistant) | "busy" with Try again |
| A3.2 | Goal suggestions and the coach | Groq (Performance) | No suggestions; goals written by hand |
| A4.2, A4.4 | Self-review and review drafts | Groq (Performance) | No draft; write by hand |
Risks on free tiers: per-minute limits (bursts in a demo), daily caps (Gemini's unknown, B-500), refusals now and then.

## 8. Findings
Rehearsal 1, 2026-11-24 (the user's notes, kept in their words where it matters).

**Prologue · landing page (B-535)**
- F1 Rework the landing page: "more clean and high quality animations throughout", "less generic, less cluttered, less descriptive, less dumping out text, more creative, more clean, more visual without getting out of scope".
- Keep and enhance (on the right track): the hero screenshot, the big serif title, the next section (import) with its title and cards made out of screenshots.
- The rest (Core HR, Performance, Ask, Company, Security, close) "looks pretty boring".
- F2 Bug: the hero's grey half-disc (the symbol's left half) is clipped flat on its left side; the yellow half overflows on the right by design, the left shouldn't be cut. Seen in the hero, dark theme.

**Act 1 · Platform**
- F3 Platform as a whole (user: "looks and feels like absolute ai slopfest"; the one app never reworked). My first-principles review, 2026-11-24, from screens of the list, New, a tenant's Overview and Access:
  - Speaks engineer, not Fusion: tenant, provision, slug, entitlements, handoff, "Tenant HR Administrator"; the rest of Fusion says company.
  - Template dashboard: four counters (60 / 0 / 60 / 0) that say nothing; a 4-step stepper and an "About tenant setup" text panel for a form (both on our tells list); badges everywhere; activity reads "Product turned on — An update was recorded".
  - The jobs it must do: open a company and hand it over; see each company's health (admin in, data in, people signing in, modules in use); switch modules; rescue a locked-out administrator; see what happened in plain words.
  - Proposed shape: companies shown as companies (logo, colour, address, people, where the handover stands, last activity); New company as one screen (name → address, modules, first administrator), the rest left to the company's administrator; a company's page as its handover timeline (invited → activated → imported → people signing in), modules as switches, rescue as an action, activity in sentences.
  - Scope proposed 2026-11-24 (user: "discuss and scope this down ... architecturally and business ... make this feature actually worthy"), rungs 0–3, mine in bold, waiting on the user:
    A companies list **2** (as companies, handover stage, people, last activity) + a "needs you" lane for stalled handovers · B open a company **2** (one screen; address, modules, first administrator; their sign-in previewed) · C handover and adoption **2** (timeline from real events; counts only) · D modules **2** (switches saying what changes; plans stay B-499) · E rescue **2** (one action, its rule shown) · F activity **2** (sentences, who and what) · G lifecycle **2** (pause, resume, archive, rename in plain words) · H privacy boundary **2** (Fusion's team sees counts, never people; said on screen) · I Fusion's own team (more platform admins) **0**.
    Architecture: Platform stays its own app on Identity's platform-admin API; C needs one internal summary per company (Identity: activation, sign-ins; Core HR: people, import done), counts only; B keeps time zone, language and industry as defaults the company's administrator changes.
  - Moved to its own item, B-556; scope page [published](https://claude.ai/artifact/Qf1Gqgekxb4zmx65xfBxKF) (`plans/B-556-platform-scope.html`, db doc `scope/main`). Picked 2026-11-24 (`plans/B-556-platform-scope.answers.json`): A3 B3 C3 D2 E2 F3 G2 H2 I1, "sounds good". Above my picks on B (logo and colour at opening), C (adoption counts), F (one feed across companies) and I (invite more Fusion staff). Variants drawn ([explorer](https://claude.ai/artifact/6My91SFYoy9omkk2qmKLn8)); user: rehearse act 1 on the new Platform, so act 1 waits for B-556's build. Home accepted 2026-11-24 (one timeline, three ways to look, quick look, actions in place), on condition of B-557: seed Platform's roster full before the demo.
  - Local list full of journey leftovers ("AI Import Check …", "SSO Journey …"): tidy before rehearsals; hosted starts clean.

**Act 1 · the workbook (B-566, through the API, 2026-11-26)**
- F4 The French org sheet reads as Unknown and is left out (B-567): units come only from people's Service, so the chart loses its poles and departments. Everything else in the workbook read as meant: 249 managers matched by name, the salary column and the three leavers left out, three sites; two questions asked (one person with no start date, "Structural Eng." beside "Structural Engineer"). Read in 8 s. Re-run with `data/rehearse-act1-import.mjs [--bring-in]`.

Rehearsal 2, 2026-11-27 (slow, one step at a time).

**Prologue · landing page**
- Unchanged since rehearsal 1. User: the rework "can wait till we do the important stuff, of course it's needed though because the prologue as agreed will be what puts audience into context". On the board as B-569, after the demo-critical fixes, before sign-off.

**Platform, my review (user 2026-11-28: "review how the current /platform looks and behaves and tell me where it sucks"; screens in the session's scratchpad, not kept)**
- Data: the six preset copies sit on Platform as real companies (1,500 of 2,379 people, a spike on All of Fusion, "250 people brought in this week" six times); 100 archived leftovers (AI Import Check…, B486 mwhlcj6f, Carthage · … retired) listed one per row at the bottom of Home.
- Engineer text leaks: "Initial administrator authority established through bootstrap activation." in Activity; an old delivery failure stays a red alarm after the person activated.
- Open a company with nothing typed: "them's first day", "Welcome, them", "Setting up Your company"; no blue swatch matching the demo's.
- Rescue form: tiny checkbox, long label, faint disabled button, a caption under it.
- Numbers unformatted in Home's line ("1912 … 1420 more"); "Hover to see any week" is a caption; Home shows ~5 s of skeleton on a cold load.
- Zitouna's lane mixes periods ("38 of 72 people signed in last week" beside "Signed in this week 32").

**Act 1 · step 1, Open a company (2026-11-28)**
- The logo is a bare PNG-only input (512 KB, no crop), not the editor Brand and the profile photo use (user: "how come the logo picker doesnt share the profile picker/editor"). B-575.
- Rehearsal 2 retake, 2026-11-29: the form with the logo editor read "clean and polished for the most part" (user); no finding.

**Act 1 · step 2, the invitation (2026-11-29)**
- F5 The real email does not match the preview (user: "idk if its consistent throughout previews tho"): different title, body and button, logo touching the title, first line indented. B-597.

**Act 1 · steps 3–4, activation and Home (2026-11-29)**
- F6 Home after activation reads plain (user: "ugly and plain boring"). B-598.
- F7 Import table headers: theirs vs Fusion's unclear (user). B-600.
- F8 "How the files fit together" redrawn as the column-to-Fusion flow (B-600, accepted).
- F9 Review "to settle" box confusing (user). B-601, explorer first.

**Index from act 1 step 5 on (2026-11-30 to 2026-12-07).** Each finding lives on the board with the user's words; this lists where. Act 1 rest: B-602, B-607, B-608, B-609, B-612, B-613, B-614, B-615, B-617 (local pages stall), beat 9 Settings › Changes and approvals B-643.
- Act 2 setup: runs on the rebuilt `fresh` preset (B-636); sign-in and addresses B-630, B-634, B-635; profile and search B-631, B-632, B-633.
- Step 1, Karim proposes Yasmine's move: first visit opens on Home B-637; a colleague's team on their profile B-638; relation tags B-639; the change drawer B-640; a manager can't take back a scheduled change B-642 (Ready); presets require HR approval (step notes).
- Step 2, Nadia approves: a team move read as a job B-645; Needs you answers with a toast and Undo B-646; settings skeletons B-644.
- Step 3, org chart on the 1st: chart top B-647; Organization › Plan B-655 (next pass plans two changes).
- Step 4b, HR's Roles: redrawn B-656 on the shared settings frame B-657 (side by side, Sentences panel, accent main action, reach steps, hover, back from See as); per-rule sign-in counts B-658.
- Step 5, Ask Fusion: the bubble missing, now on by default B-659; "not yours to see" vs "there isn't any" vs "can't look that up" (LOG 2026-12-07); ask about something act 2 has, not goals (step notes).
- Step 6, Yasmine in Arabic: "seems fine" (user), no finding.
- After act 2 (user notes): the guided tour never tried in a rehearsal yet (B-583); the Team page has found no use (B-660, Needs discussion).
