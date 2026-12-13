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
Restarted 2026-12-09: the run is five chapters (§4, §6); chapters 1 and 2 rehearsed (findings §8, fixes on the board), chapter 3 next from 3.1 on `fresh`, then chapter 4 and the sweep. The copies were rebuilt for the new run 2026-12-09 (B-673, B-688).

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

## 4. Story (restarted from first principles, user 2026-12-09)
The old acts 3–5 lost the story (act 3 opened on a year that had already ended); the user restarted the plan and settled it question by question.
- **Map:** 0 What Fusion is · 1 A company arrives · 2 The people side · 3 The first performance year · 4 What HR sees · Q&A (architecture, isolation between companies, authorization, the AI).
- **One company, its first year:** TMS Consult moves off spreadsheets, then runs its first performance year on Fusion. No performance history before it (user picked "true first year").
- **Viewpoint:** everyone who matters (HR, manager, employee), grouped by person inside each moment so the audience isn't bounced around (user).
- **Live:** aim for fully live; the edited video, made anyway for the final jury (probably no live demo there), is the backup. Same structure and mechanism for both (user).
- **Jumps:** one copy of the company per moment, built before through the product API, a card between moments ("Three weeks later"), like an edited video. The first jump is between 1 and 2: chapter 1 ends with invitations out; chapter 2 opens with most people in (user caught it: a year can't launch on people who never signed in).
- **This rehearsal takes every feature we built,** woven into the story; the final rehearsal cuts (user).
- **Mine:** the ending (HR's view of the year, then a closing card); Yasmine stays with Karim all year, so chapter 2's move is another of Karim's people; joiners and leavers happen inside the year.
- Cast (`data/demo-company.json`): Nadia Ferjani, Head of People (HR); Karim Belhadj, Structural Engineering Manager; Yasmine Hamdi, Structural Engineer, in Karim's team; Thomas Lefèvre, MEP manager who rates generously; Mourad Chebbi, their director.
- Checked in the code 2026-12-09: the launch email reaches everyone in the year at their Core HR work email, signed in or not; joiners and leavers are picked up by an hourly scan (`YearJoiners`), so they are prepared in the copy, never live; Ask Fusion answers on goals (at risk, on track), 1:1s, plans, feedback and reviews; calibration's grid compares with last year, empty in a first year (see how it reads).

## 5. Shots (agreed as a starting point)
A screen enters the report only if: (1) a sentence points at it; (2) it shows the job done, real data, the payoff state; (3) marked parity / improvement / new, the latter two first; (4) no other shot makes its point; (5) readable at half a page. Pool: beats tagged `shot`, crossed with the report's outline §3.7, §4.7, §5.7. The outline's "calibration nine-box" is calibration's full view since D-71: a grid of the rating against the goals' grade (potential not rated), faces dragged across; name it so in the report. ≈12 in the body, light theme, 1440×900, rest in annex C. Captured after sign-off.

## 6. Chapters
Drafted from code and log; the rehearsal confirms each beat.

### Chapter 1 · A company arrives (rehearsed)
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

### Chapter 2 · The people side, "three weeks later" (rehearsed)
Card now "Three weeks later": most people have signed in (Platform's company page, Nadia's Home). Recast 2026-12-09: Karim moves Oussama Gharbi, a structural engineer in his team (cast role `moved`, B-673), to Thomas's team, not Yasmine, who stays with Karim all year.
Card: "[Employee] moves to another team on the 1st, and everything has to follow." Who: [Manager], [HR admin], then [Employee].
Starts from: a running company (a preset), [Manager] (window C), [HR admin] (D), [Employee] (E).
1. [Manager] (Karim) opens [Employee]'s page (Yasmine, his own engineer), Propose a change, writes it in plain words ("Yasmine joins Thomas Lefèvre's team from 1 January"); Fusion fills the change (AI, Core HR `ChangeDrafter`, Groq); sends it. `shot` 4.7 person page. (Recast 2026-12-04: a manager proposes only for their own people, by design; asking for another team's person was the script's error. "Request someone" stays an idea, not for the demo.) (2026-12-05: `fresh` asked approval for nothing, so Karim's change was scheduled at once and Nadia had nothing; presets now require HR approval for job and manager changes; act 1 shows Nadia setting it, beat 9.)
2. [HR admin]: Needs you shows the request; approves in place; it says when it applies.
3. Org chart: slide the date to the 1st; [Employee] moves under [Manager]. `shot` 4.7 org chart. (2026-12-06, user: next pass plans two changes, not one, so Plan's two-column layout fills.)
4. Who sees what: [Employee] sees their own page and team, not others' details; HR's Roles shows Managers held by rule from Core HR. `shot` 4.7 roles.
5. [Manager] asks Ask Fusion about [Employee] (answers), then, a minute later, about someone outside their team (nothing). (2026-12-07 rehearsal: the bubble was missing until the Assistant product was on, now on by default, B-659. Karim asked "how is yasmine doing on her goals?" → "no goals set yet" with her card and Show me: true on `fresh` but flat, so ask about something act 2 has, e.g. her team and her move. "what is ahmed ben slimane's salary?" → "Salary details are not available in employee profiles": nothing given away, but it reads as missing data rather than not his to see.)
6. [Employee] switches to Arabic: the app flips right to left.

### Chapter 3 · The first performance year (never rehearsed)
**3.1 Setup, same day as chapter 2** (`fresh`). Card: "First year on Fusion: everyone needs goals." Nadia: Performance settings brushed over (rating scale: + on Strong adds "Outstanding · set the standard the whole company works to", she drags it above Exceptional and saves, six levels from here on, B-695; competencies: three set up with every family's words (Technical Rigour, Safety First, Client Partnership), the matrix brushed over on Projects and Sites, then Add a competency, "Coordination" (a multi-discipline firm's own), she writes one of its cells herself, then drafts one or two more with Draft on hover (the one live AI moment), B-696; review questions, how goals are measured, 1:1 cadence, values, AI); set up the year (dates, who's in with "Who joins during the year" on, company objectives); Launch; everyone told (in-app and email).
  - First beat, before any feature (user 2026-12-09: "the settings part and the little eye on the configurability before we jump into actual features ... a chance to look at what we have there and polish it"): Performance's settings, as chapter 1 beat 9 does for Core HR. On stage a brush, about a minute, one live change the chapter needs; in the rehearsal every section opened and used in depth, findings to §8 and the board like any feature. How (user 2026-12-09): "we'll naturally just go through them like we would do in a demo, and whenever something is up, I will bring it up" — no per-section checklist from me; the user drives, I take notes.
  - The When step: Fusion's dates kept, no day-off fix on stage (B-687); every later copy runs a year on the same proposal from its own start (B-688, `data/demo-presets/proposed-year.mjs`), and the cards name the month the copy shows (`demo-preset.mjs list` prints each copy's dates).
**3.2 Goals, "12 days later"** (`planning`). Yasmine: her plan, goals suggested from her job and the company's objectives (AI), the coach sharpens one (AI), weights, aligned to a company objective, a development goal, submits. Nadia: the Year page, who hasn't sent a plan, Nudge (the email). Karim: Yasmine's plan in Needs you, approves (or asks for a change); his team's goals under the unit's. Nadia: closes planning, the preview names who it affects, the year at Execution.
**3.3 During the year, "six months later"** (`midyear`). Yasmine: monthly check-in, one goal at risk; asks a colleague for feedback. Karim: sees it on his team, asks her for an update; their 1:1 (agenda, actions owed, ticked); praise with a company value, shown Around the company; Ask Fusion "how is my team doing on goals?". Nadia: a joiner already in the year, a leaver out of it (prepared in the copy).
**3.4 Reviews, "<the month reviews open>"** (`lateyear`, built the day before: its round opens by itself the next working day, B-719). Nadia opens the round, the year at Review. Yasmine: self-review from a draft of her year (AI). Peers asked, one answers. Karim: her review beside her year, from its draft (AI). Off screen: about 80% of the company write theirs (`meanwhile-lateyear.mjs`). Nadia in calibration: Thomas's 5s and 6s and a 6 against missed goals flagged, one brought to 4 with a reason, the rest kept; the grid; release.
**3.5 The result** (`lateyear`). Yasmine: her result on Home, opens it (rating, Karim's words, the calibrated outcome), acknowledges; her year in one place.

### Chapter 4 · What HR sees
(`lateyear`, after the release.) Nadia: Insights › People, › Performance (how the year came out), Reports and a saved report. Closing card.

### Sweep (rehearsal only)
What no beat touches: Platform's other pages, profile, notification settings, Settings sections in depth, forgot password, the colleague modules for breakage.

### Prepared states
| Moment | Copy | Windows signed in | Also |
|---|---|---|---|
| 0 | none | signed out, `localhost:3000/` | — |
| 1 | opened live (archived after each run) | Fusion's operator on `/platform`; Mailpit | the workbook and logo |
| 2, 3.1 | `fresh`: most people signed in, a few invitations open | Nadia, Karim, the person moved | — |
| 3.2 | `planning` | Yasmine, Nadia, Karim | Mailpit for the nudge |
| 3.3 | `midyear`, a joiner and a leaver in the year (built the day before: the leaver leaves the year the day after their last day) | Yasmine, Karim, Nadia | — |
| 3.4, 3.5, 4 | `lateyear` | Nadia, Yasmine, Karim | the meanwhile, off screen |
Preset changes done 2026-12-09 (B-673, B-688): no previous year in any copy, each on Fusion's proposed dates; `fresh` leaves 12 invitations open; `midyear` holds a joiner (Selim Haddad, Karim's team) and a leaver (one of Thomas's people); `yearend` and `nextcycle` dropped (launching the next year and carrying goals over: Q&A).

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

Rehearsal, act 3, 2026-12-09.
- Beat 1, Nadia's Home on `nextcycle` opened on "TMS Consult is open" with the build's own sign-ins (user: "wtf am i looking at"): the presets finished the setup guide but never closed the opening-day moment (B-514). Fixed in `demo-presets/company.mjs` (HR closes it at build), and closed through the API on the six copies built now.

- 3.1.1 Rating scale (2026-12-09): "This page didn't load", only 401s. The browser still held Nadia's session on yesterday's `fresh-9`, retired when the copies were rebuilt: Identity kept renewing it while the gateway refused every request. Fixed (B-690): a paused or archived company's sessions are not renewed (the page lands on sign-in) and its people can't sign in. Before each rehearsal, sign in fresh on the current copy.
- 3.1.1 Rating scale again (2026-12-10): redrawn (B-691), then add after a row and drag to sort, a cleaner calibration bar (B-694), Save instead of "Use these words", the save bar's note only when reviews run on the scale, the Versions list removed ("less is more for Fusion"). The beat agreed: Outstanding added and dragged above Exceptional, saved on `fresh-10` (six levels); the other copies follow with B-695.
- 3.1.2 Competencies (2026-12-10): one matrix per family, name-only competencies, one-click rename and remove, add as a row, Draft per empty cell; presets at three, `fresh-10` trimmed (B-696 ✓).

## 9. Run log (what we actually do, in order; I lead the final rehearsal from this)
User 2026-12-11: "record the steps you're going through ... in the final rehearsal I don't want you to be lost on me. I want you the one advising me ... I would forget the chain of things we've done." Each step as rehearsed: where, who, what we do, what should happen, what to watch. Written when the step is done; corrections replace the line, the findings stay in §8.

**Before any run:** stack up (`stack.ps1`); sign in fresh on the current copy (an old copy's session lands on sign-in, B-690); `demo-preset.mjs list` for the copies and their dates. Copies now: `fresh-10`, `planning-14`, `midyear-21`, `lateyear-7`.

**Chapter 1, A company arrives** and **Chapter 2, The people side**: rehearsed 2026-12-05 to 12-09 as written in §6 (beats 1–9 and 1–6). Before the final run, rewrite them here beat by beat from §6 and §8.
- **1.9 Company settings** (decided 2026-12-12, user: "whatever company settings should be passed through before our current point in time… as far as the demo is concerned, it's already passed through"): stays in chapter 1 as the brush, and the AI page belongs to it (Company › AI: "everything AI does in Fusion, and you control each piece", the goal coach off and on). Not re-run now. The Company pages get an off-the-record look (polish only, not a demo step); any change to the beat is written here.

**Chapter 3, The first performance year · 3.1 Setup** (`fresh-10`, Nadia Ferjani, the HR administrator, `nadia.ferjani@fresh-10.tms-consult.test`). Performance settings, top to bottom of the settings sidebar. Every page saves as you go: a small "Saving…" → "Saved" toast, no Save button (B-697).
1. **3.1.1 Rating scale** (`/performance/settings/rating-scale`, done 2026-12-10). On a level's row, + adds a level after it: "Outstanding", "Set the standard the whole company works to"; drag it above Exceptional; six levels from here on (the other copies have them too, B-695). Watch: the toast says Saved; no "reviews keep the old words" line, as no review runs yet.
2. **3.1.2 Competencies** (`/performance/settings/competencies`, done 2026-12-11). The three are there: Technical Rigour, Safety First, Client Partnership. Brush over the matrix on the Projects and Sites families. Add a competency "Coordination"; write one of its cells by hand; Draft one or two more on hover (the live AI moment). Watch: each change shows Saving… → Saved.
3. **3.1.3 Values**: page removed from Settings 2026-12-12 (user: "get rid of values tab"; before that: "we wont be showing this page"). The copies keep Fusion's starters (Own the outcome, Clients first, Learn out loud, One team); the praise in 3.3 names one of them.
4. **3.1.4 Review questions**: no longer its own page; the questions are the bottom of Settings › Reviews, and adding the safety question is part of 3.1.5. History, done 2026-12-11: beat re-run after the polish, Nadia added "How did they keep their sites safe?" to the manager's card, ran clean. The beat (agreed 2026-12-11): "what we ask at review time, and who answers": the person, their manager, peers. Seven starters (three for the person, two for the manager and peers, B-702). Live touch: Nadia adds the manager's third, TMS Consult's own: "How did they keep their sites safe?"; Karim answers it in 3.4 (B-703 puts it in `lateyear`). A new round now starts with these questions picked (B-699), so this page is the company's questions and the round follows it. Page polished (B-700): serif card titles by who answers, numbered questions (the number is the drag handle), click the words to edit, remove on hover, add as a field; spinners in place.
5. **3.1.5 Reviews** (`/performance/settings/reviews`), ~30 s, agreed 2026-12-11 (user: "we drop in, make a move on calibration bands… add our question and dip"). Beat: (1) drag the **Low** line left so only *Needs improvement* is low, saying (drag on the third sentence): "Calibration is when HR and the managers sit together before results go out, so a 'Strong' from one manager means the same as a 'Strong' from another. They place everyone on this grid: how well they performed, and how far they can grow. Here we decide which ratings count as low, middle or high performance. At TMS, Developing means on track, so it moves out of low." (2) Under **Asked of the manager**, add "How did they keep their sites safe?" — "our managers get asked about safety, because that's what our work is." (3) Leave. Parts and deadlines are not touched. **Before the final run:** Low back to 1–2 and the safety question removed, so both moves are live; `lateyear` must carry the question (B-703).
6. **3.1.6 Planning** (`/performance/settings/planning`), agreed 2026-12-12 (user: "good enough… make sure we have good defaults, we might either brush off here or just skip the whole thing"). On stage: a glance or skipped; nothing changed live. What's on it, so the defaults carry the later acts: goals per plan **3 to 6** (a plan outside it can't be sent: in `planning`, Yasmine's 2-goal draft shows "Add at least 3 objectives", which 3.2 resolves), plans due **30 days** after the year starts, files kept **36 months**, goals linked to a company goal **at least one**, 1:1s **every two weeks**, a new goal measured as **a number**. The year keeps the rules it launched with.
7. **3.1.7 Conversations**: page removed 2026-12-12 (user: "sure"): its one setting, how often 1:1s happen, is on Planning.
8. **3.1.8 AI and data**: page removed 2026-12-12. AI is Company › AI (see 1.9); file retention is on Planning.
9. **3.1.9 Set up the year** (`/performance/year/setup`), started 2026-12-12. Step 1 When: Nadia keeps Fusion's dates, says "First year on Fusion: Fusion has already proposed the calendar, we take it", Next: Who's in. Looked at: the band became one lane per chapter over the cards (B-706, built before the run goes on). Check-in picture: people and talk bubbles, not initials (B-707). Step 1 done (B-706, B-707 accepted: "perfect"). Step 2 Who's in: reworked (B-708) and polished (B-709) before the run, 2026-12-12: the tree is the view (List removed, user: "get rid of lists entirely"), Teams beside it; a person, a manager's whole team (them included), a unit or a group can be left out, in red with an X; the top of the company is "Top of the company", not a problem; the joiners switch reads "New hires join this year" (user didn't understand "Joiners take part from their first day"). Step 2 rehearsed 2026-12-12, ran clean (groups card removed during it, user: "remove it entirely"). The beat: (1) land, "Fusion already knows the company from Core HR… Hédi at the top, nobody reviews the top of the company", 249 of 249; (2) pick Karim Belhadj: reviewed by Mourad, reviews 14; (3) Find someone "Bechir", Enter, the chart flies to him; (4) red Leave Bechir out, "seconded to a client this year", 248; (5) Karim › Leave Karim's team out (24), 224, then Bring Karim's team back, 248; (6) point at "New hires join this year" (on); (7) Next: Launch for 248 people. Then step 3 Launch: What comes along reads "Your first year: goals start fresh"; company objectives are not set here (to settle before the run). Step 3 Launch looked at 2026-12-12 before launching: the pad now recaps who's left out (Bechir by name, rules with counts) and new hires as an icon (B-713), faces as avatars capped at 20 per division with a stack ending in +N; step 1's timeline zoomed onto its chapters (B-714). The beat: (1) "248 people take part" over their faces, team by team; (2) point at the recap: "1 left out", Bechir; (3) the dates, each with Change; (4) Company goals left empty (B-712 undecided); (5) hold to launch, the wave runs, "248 people are told". Launched on `fresh-10` 2026-12-12; the moment after the hold was underwhelming, so it became a pop-up (B-715) and `fresh` was rebuilt to launch again; `fresh-11` launched without the pop-up showing (page swapped to next year, fixed), so `fresh-12`. It starts clean: Outstanding is in the presets, but the live moves of 3.1.2 (Coordination) and 3.1.5 (Low, the safety question) are not, as the final run needs. Step 3 rehearsed on `fresh-13` 2026-12-13: button spins "Launching…", the pop-up (rocket, confetti, faces, counts) opened; user: "beautiful". 3.1.9 done. After the pop-up, Open the year lands on the Year page; user found it "horrendous". It stays (3.2 and 3.4 run from it), so B-716 redesigns it before 3.2 goes on.

**The journey so far (on stage, in order):** 1.1–1.8 as §6 · 1.9 Company settings brush, AI page included · 2.1–2.6 as §6 · 3.1.1 Rating scale: add Outstanding · 3.1.2 Competencies: add Coordination, write a cell, Draft one · 3.1.5 Reviews: drag Low, add the safety question · 3.1.6 Planning: glance or skip · 3.1.9 set up the year (keep the dates, leave Bechir out) and hold to launch · 3.2 (next).

