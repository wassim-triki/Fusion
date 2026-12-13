# Local demo data

Core HR and Performance databases dropped and recreated 2026-12-08 (B-669, migrations squashed to one each); Identity kept. The roster was rebuilt with `reset-platform-roster.mjs` then `seed-platform-roster.mjs --tidy`, the presets with `demo-preset.mjs reset` (fresh, planning, midyear 2026-12-08; lateyear, yearend, nextcycle 2026-12-09, B-672). `midyear` (midyear-20) and `lateyear` (lateyear-6) rebuilt 2026-12-09 for B-678/B-680: the round's dates come from the year's plan, `midyear`'s check-in two days before its day. All four rebuilt 2026-12-09 as a first year on Fusion's proposed dates (B-673, B-688): `fresh-10` (fronted), `planning-14`, `midyear-21`, `lateyear-7`; `yearend-5` and `nextcycle-7` dropped. `fresh` rebuilt 2026-12-12 as `fresh-11`, then `fresh-12`, then `fresh-13` (fronted), after the rehearsal launched the year on each: a launch has no undo, so a rehearsal that launches needs `demo-preset.mjs reset fresh` then `front fresh` (~a few minutes). Backups of the old two databases: `.work/b669/` (local, `pg_restore`-able, pruned with `.work/` after 7 days).

Reset completed 2026-10-16 (previously 2026-10-14). With the user's go-ahead, the local Identity, CoreHR, and Performance databases were dropped and recreated so Carthage could be rebuilt with its foundation dated 2026-09-01, before the FY2027 Cycle starts (B-074). The platform administrator was re-created on the empty Identity database through the Development bootstrap settings (`DevelopmentBootstrap__PlatformAdmin__Email` / `__Password`, set only for that one Identity start). The local Interview and Training databases are preserved. All ids changed; scripts read them from the manifest through `carthage-ids.cjs`.

## Platform administrator

- Email: admin@ey-hr.com
- Password: the local password, in the `FUSION_LOCAL_PASSWORD` environment variable (a Windows user variable locally, an environment variable in cloud sessions). `api.cjs` and every script here read it from there. Ask the user if it is unset.
- This account is a platform administrator and has no tenant membership.
- Every demo account uses the same password. It never goes into a file: this folder is tracked in a public repo.

Create future demo tenants and workforce records through the product workflows or supported API scripts. No prior tenant fixture scripts or account listings remain in this folder.

## Platform's demo roster (B-557)

`node .local-docs/agents/data/seed-platform-roster.mjs [--tidy]`: the companies Platform's Home shows, from [platform-roster.json](platform-roster.json), the one file with their names, domains (`.test`), colours, sizes, modules and story days (rename freely: the script keys on `key`). Each company is opened, activated from Mailpit (its administrator, the local password), given its people through Core HR's import and paused or archived through the product API; only its past is written by the Development-only endpoints: Identity's `PUT /api/identity/platform-admin/dev-history/companies/{id}` (operators: opened N days ago, every date of the company moved together; weekly sign-ins and module use as stand-in counts; `administratorsGone` turns its administrators' accounts off, which the product never allows) and Core HR's `PUT /api/corehr/dev-history/imports` (the company's administrator: first import N days ago). Re-running skips built companies and rewrites their past, so run it again on demo day to slide the weeks forward (paused, archived and administrator-less companies keep their import dates). `--tidy` archives every other company except the demo presets' copies of the walkthrough company (read from `demo-presets.local.json`) and any id in `keep` in `platform-roster.local.json` (empty since B-566 archived the Carthage tenants). The manifest `platform-roster.local.json` stays local.
- `node .local-docs/agents/data/brand-platform-roster.mjs`: logos for Platform's roster (B-574), a simple mark in each company's colour (`roster-logos.mjs`, by roster key), saved through `PUT /api/identity/brand` as the company's administrator; name, colour, language and welcome line kept. Companies whose administrator can't sign in (Sahel, Zitouna: not accepted / gone) or that are paused or archived (Tabarka, Tozeur) are skipped: only opening them gives a logo, which `seed-platform-roster.mjs` now does (`logoPng` at opening). Signing in counts as a sign-in this week (re-run the roster script to rewrite the weeks).
- `node .local-docs/agents/data/reset-platform-roster.mjs`: deletes every roster company in the manifest from Identity (Development only) and forgets it, so `seed-platform-roster.mjs` opens them all again whole. For when Core HR's database was rebuilt and the companies stand empty (B-669).
- `node .local-docs/agents/data/reopen-roster-companies.mjs <keys>`: archives roster companies through the platform API and forgets them in `platform-roster.local.json`, so `seed-platform-roster.mjs` opens them again (logo at opening, same story). Rename the entry in `platform-roster.json` first: an archived company keeps its name and address. Used 2026-11-28 for r08 Sahel Auto Parts → Kova Auto Parts and r09 Zitouna Distribution → Vantix Distribution (B-570's coined style, picked by the user).

## The walkthrough's company (B-566)

[demo-company.json](demo-company.json) is the one company the demo runs on: TMS Consult (Kairos Ingénierie until 2026-11-27), a made-up Tunisian engineering consultancy of 250 people, founded 2014, royal blue `#1D4ED8` with a white "K" tile, sites in Tunis, Sfax and Sousse. Five poles (Buildings, Infrastructure, Energy and Industry, Project Delivery, Corporate Services), 13 departments, 20 teams; mostly Tunisian names with eight foreign hires. No Tunisian company of that name turned up (checked 2026-11-26). Rename anything there freely, keeping it realistic: scripts key on codes, indexes and roles, never on a name (memory `carthage-was-testing`).

The story's cast, by role (the manifest's `personas` carry the role; scripts look people up by it):

| Role | Person | In the story |
| --- | --- | --- |
| `admin` | Nadia Ferjani, Head of People | Tenant administrator, HR; leads People Operations |
| `director` | Mourad Chebbi, Director, Buildings | Both managers' manager (weekly and monthly 1:1s) |
| `manager` | Karim Belhadj, Structural Engineering Manager | The employee's manager and reviewer |
| `generous` | Thomas Lefèvre, MEP Engineering Manager | Rates his team a point high (act 4's calibration) |
| `employee` | Yasmine Hamdi, Structural Engineer | The acts' employee |
| `peerA`, `peerB`, `peerC` | Ines Mejri, Ahmed Ben Slimane, Clara Weber | The employee's peers |

Act 1 again from step 6 (the chart): `node .local-docs/agents/data/rewind-to-review.mjs` (B-548, ~1 minute) deletes TMS Consult, opens it again, activates Nadia with her first record, drops the walkthrough workbook as her and prints the chart's link, its two questions open (Khalil's start date, One job or two?). With its logo and colour; your browser needs a fresh sign-in.

Act 1 again from the start: `node .local-docs/agents/data/delete-company.mjs "TMS Consult"` deletes the company opened in the last run from Identity (Development only, B-576), so the name, the address `tms-consult` and Nadia's email are free. Then `make-walkthrough-import-files.mjs tms-consult.test` for the workbook and logo.

Carthage Digital Group and its presets were a test (user 2026-11-26) and are archived since B-566; their scripts (`prepare-carthage-demo.mjs`, `carthage-ids.cjs`, `brand-carthage.mjs`, …) are in `archive/data/`. Scripts written before B-566 name Carthage's cast (Amira, Mariam, Aicha …); on presets built since, the same parts are played by the roles above.

## Demo presets (B-095)

Four presets, each its own copy of the company at one moment of the demo's chapters 2–4 (`plans/B-548-demo-run.md` §6), built through the product API at the gateway (`:5000`; sign-in goes through the shell, so the frontend must be up, `-Apps platform` is enough) with the Development-only demo clock (`X-Demo-Clock`, Performance refuses it outside Development). Every date counts from the day the build runs, so a preset shows the same situation whatever day it is built; rebuild it before a demo so its "today" is the demo day.

Since B-673/B-688 (2026-12-09) every copy holds the company's first performance year and nothing before it, on the dates Fusion proposes on Set up the year (`demo-presets/proposed-year.mjs`: Performance's `YearSetup.Propose` on working days, then the page's step off Tunisia's public holidays; change it with those two), set up and launched on its first day as Nadia does live on `fresh`. The company arrived a month before the year. `list` and the build print each copy's dates; the cards between moments name the month the copy shows (3.4's is the month its reviews open).

| Preset | Tenant | What it shows on the build day |
| --- | --- | --- |
| `fresh` | TMS Consult · Fresh | Organization, workforce and accounts; 12 invitations still open (nobody in the cast, no manager); nothing in Performance. Chapter 2 and 3.1. |
| `planning` | TMS Consult · Planning | The year started 12 days ago; plans in every state (the employee submitted, peer A Draft, peer B returned with a change request, peer C approved, some not started). |
| `midyear` | TMS Consult · Mid-year | The proposed mid-year check-in came 2 days ago: every plan approved, monthly check-ins (the employee's first objective at risk), the manager's open update request to the employee. A joiner (Selim Haddad, in the manager's team from 3 weeks ago) and a leaver (the generous manager's last report, last day the build day): Performance's hourly scan adds the joiner within the hour and takes the leaver out the next day, so build it the day before it's shown. |
| `lateyear` | TMS Consult · Late year | The proposed review opening is about 3 days ahead (the start is picked so it lands there on a working day); the year's history behind it; the Year-end round drafted with the year's dates, opening by itself, so HR opens it live. |

`drop <key>` retires a copy whose preset left the demo (`yearend` and `nextcycle`, 2026-12-09).

Every build finishes the company's setup as an administrator would (B-477, `demo-presets/company.mjs`): the company's logo and colour, the Managers role described, job and manager changes waiting for HR, the opening-day moment closed. Every preset but `fresh` also holds, from the year's start, 1:1s (manager ↔ employee every two weeks with one due today, director ↔ manager weekly, director ↔ generous manager monthly), feedback, praise and development goals. The goals, notes and praise read as an engineering consultancy's (submissions, site safety, BIM, permits). Notifications older than a week are read. No AI output is seeded. The story isn't uniform on purpose: about one person in eleven (never a persona) skips a check-in round, two in five align a second objective; ratings (written by `meanwhile-lateyear.mjs`) spread about 10/30/45/13/2% from 5 to 1 (held at 3 with an off-track objective; the generous manager's team +1).

The cast (`demo-company.json` roles) adds `moved` since B-673: Oussama Gharbi, a structural engineer in Karim's team, the person Karim moves to Thomas's team in chapter 2 (Yasmine stays with Karim all year).

Names are unique among companies, so the copies are "Kairos Ingénierie · <Label>". `front <preset>` gives one copy the company's plain name for its act (its sidebar and sign-in read "Kairos Ingénierie"; people sign in again to see it) and gives the previous one its label back. Act 1's live company takes the plain name too: `front none` frees it before act 1, and act 1's company is archived or renamed before the first `front`, or the rename is refused.

Commands (stack up, Performance in Development):

- `node .local-docs/agents/data/demo-preset.mjs list`: what is built, when, at which domain.
- `node .local-docs/agents/data/demo-preset.mjs build <preset>`: builds it; does nothing if it is already built.
- `node .local-docs/agents/data/demo-preset.mjs tidy`: archives every retired or failed preset tenant still in the platform list.
- `node .local-docs/agents/data/demo-preset.mjs reset <preset>`: builds a new one, then retires the previous one. If the new build fails, the previous one stays as it was.
- `node .local-docs/agents/data/demo-preset.mjs front <preset>`: that copy takes the company's plain name (above).
- `node .local-docs/agents/data/journey-demo-preset.cjs <preset>`: read-only checks that the preset reached its state (on its proposed dates), plus the demo clock's refusals.
- `node .local-docs/agents/data/rehearse-demo-two-acts.mjs [1|2]`: B-395, walks the demo's two acts through the API on today's clock (act 1 on `planning`, act 2 on `lateyear`, with the meanwhile and real AI drafts) and prints what the Year says after each move; the first refusal stops it. It spends both tenants: `reset planning` and `reset lateyear` afterwards.
- `node .local-docs/agents/data/meanwhile-lateyear.mjs [share]`: B-395 act 2's meanwhile: once the round is open on `lateyear`, about 80% of the company (never the employee) self-assess and their reviewers write the review, with the story's ratings, so calibration has real flags (the generous manager's 5s, a 5 against off-track goals).

### The demo in two acts (B-395)

Superseded by the five chapters in `plans/B-548-demo-run.md`; kept as `rehearse-demo-two-acts.mjs`'s script, which predates the first-year copies (B-673) and needs adapting before it runs again. Two copies, each at its moment (`reset planning`, `reset lateyear` the morning of the demo; a copy built days before has moved on by itself). Sign in at `http://localhost:3000` as each person (`<first>.<last>@<preset>-<n>.kairos-ingenierie.test`, local password; `list` prints them):

**Act 1, planning (`planning`).** HR opens Performance: the year at Planning, who hasn't sent a plan, Nudge them. The manager opens the employee's plan from Home's Needs you and approves it. HR closes planning: the preview names who it changes for, then the year is at Execution.

**Act 2, the year's end (`lateyear`).** HR's Year: 330 days in, the Year-end round drafted and opening in 3 days, and the HR side behind it (questions from the library, competencies, the rating scale). HR opens it today: the year moves to Review. The employee writes their self-review from its draft; the manager writes theirs beside the year. Meanwhile (`meanwhile-lateyear.mjs`) about 80% of the company write theirs. HR looks at calibration (the generous manager's 5s and a 5 against off-track goals flagged; brought to 4 with a reason) and releases: Results out, the rest "still being written" (D-72). The employee reads their results and acknowledges them. HR sets up next year and launches it.

- `node .local-docs/agents/data/enable-ask-fusion.cjs`: B-503, turns Ask Fusion (the `Assistant` product) on for every active company as the platform administrator, through the Products switch; already on is left alone. Run it once on any database from before B-503, where every company starts without it; people see the bubble from their next sign-in.

Timing at 250 people (2026-11-26): `fresh` 5 minutes, `planning` 8, `midyear` 9, `lateyear` 12, `yearend` 14; one at a time on this machine (two builds side by side ran it out of memory). Performance's own 1:1 job runs on the real clock during a build and may complete a back-dated meeting first; the build then skips that meeting's agenda line. Builds run detached-safe: one dropped call or gateway blip is retried; a build that dies leaves a "· build <n>" tenant that the next build of that preset retires; never run two builds of the same preset at once.

Built 2026-11-26 on Kairos Ingénierie: `fresh-6` (13/0), `planning-12` (20/0), `midyear-17` (19/0), `lateyear-3` (no journey checks; sign-ins pass), `yearend-4` (20/0), `nextcycle` (see LOG B-566).

Accounts: all 250 people of each preset are activated through the invite flow with the local password, at `<first>.<last>@<preset>-<n>.kairos-ingenierie.test`, where `n` counts that preset's builds (accounts are global, so every build needs its own domain). `list` and the build output print the current domain and the cast by role.

Retired tenants: Fusion has no tenant deletion, so a reset renames the previous tenant "<its name> · retired <date> #<n>" and archives it; a failed build is renamed "· failed …" and archived. Archived tenants leave the platform tenant list but stay in the local databases (their record opens by URL). Tenants retired before archival existed (renamed and deactivated) are archived by the next build of their preset. `demo-presets.local.json` records the presets, their tenants, cycles, employees and the retired ones; `demo-presets/.work/` holds the generated import workbooks. Both are local only.

## Scripts

One-off journeys, screen scripts and Carthage seeds from finished items moved to `archive/data/` (local, untracked) on 2026-12-08 (B-668); what they did is in LOG and the items' plans. Copy one back to run it: they import their `./` siblings.


B-278 accepted and closed 2026-11-03. Reusable shell verification remains below. Its standalone preview probes are preserved locally under `archive/data/`; the plan, wrappers and captures are in `archive/plans/`. Those local design artifacts are not committed. Acceptance and commands are in LOG.

- [start-walkthrough-company.mjs](start-walkthrough-company.mjs): act 1 without its first beat (B-566): opens the walkthrough company under its plain name (Performance on) as the platform admin, with its HR administrator at `act1-<stamp>.kairos-ingenierie.test` (or a given domain), and prints the invitation link; `--link <email>` reprints it. Needs the plain name free (`demo-preset.mjs front none`).
- [close-open-reviews.cjs](close-open-reviews.cjs): B-331, closes every review in a round still before its manager review "without result", as the administrator through the API (review ids read with read-only SQL, no API lists them), so a walk with one finished review can calibrate and release. `node … <admin email> <round id> [reason]`. Ran 2026-11-09 on the walkthrough's "2026 H2 review": 92 reviews, 91 closed, Aicha's kept.
- [make-walkthrough-import-files.mjs](make-walkthrough-import-files.mjs): act 1's workbook (B-566), as the company's HR would export it: one .xlsx, "Effectif" (French headers, managers by full name, dd/mm/yyyy text dates, a salary column, three leavers, four people with no site, one with no start date, "Structural Eng.") and "Organigramme" (Code, Libellé, Rattachement, Niveau), plus the company's logo PNG, into `demo-presets/.work/walkthrough/`. `node … <company email domain>`. Writes no application data.
- [rehearse-act1-import.mjs](rehearse-act1-import.mjs): B-566, act 1 from its third beat through the API: opens the company, activates its HR administrator, drops the workbook and prints what Fusion understood (sheet kinds, facts, open checks, left out); `--bring-in` leans and brings everyone in; archives the company at the end unless `--keep`. One AI call. 2026-11-26: the people sheet reads fully, the org sheet is Unknown (B-567).
- [trim-review-questions.mjs](trim-review-questions.mjs): `node .local-docs/agents/data/trim-review-questions.mjs <admin email>` takes a copy's review questions down to Fusion's seven starters (B-702): the two dropped starters deleted, or archived once a round used them; the company's own questions stay. Run on `fresh-10` 2026-12-11.
- [set-up-competencies.mjs](set-up-competencies.mjs): `node .local-docs/agents/data/set-up-competencies.mjs <admin email>` makes a copy's competencies the presets' three (others deleted, or archived once rated) and drafts and applies every family's words. Run on `fresh-10` 2026-12-10.
- [set-change-approvals.cjs](set-change-approvals.cjs): `node .local-docs/agents/data/set-change-approvals.cjs <admin email> [types]` sets which changes wait for HR (default job, manager), as the administrator. Ran 2026-12-05 on fresh-8 (Nadia): job, manager, then `none` so the rehearsal sets it in Settings (act 1 beat 9). Presets now set the same in `company.mjs`.

- [demo-preset.mjs](demo-preset.mjs): B-095 demo presets (`list | build | reset | front <preset|none> | tidy`), each its own copy of the walkthrough company; see Demo presets above.
- [journey-demo-preset.cjs](journey-demo-preset.cjs): B-095 read-only journey per preset (`<preset>`): personas sign in, the preset's state, and the demo clock refusing a future and a malformed value.
- [check-org-import-ai-live.mjs](check-org-import-ai-live.mjs): live check that the company import's AI reads columns its rules can't (rewritten for the B-352 import, 2026-11-15). Provisions a fresh company "AI Import Check <stamp>" each run (administrator `ai.import.check.<stamp>@example.test`, local password) and uploads a small people file it writes itself, with English headers so the sheet is recognised and French ones only the AI reads; leaves an import not brought in. Needs `GROQ_API_KEY`. Ran 2026-11-15 (B-485): PASS, job title and place read by the AI.
