# BACKLOG — the board

Open work only. Agents keep it current from the conversation; closed items leave the board and live in `LOG.md`.

| Lane | Meaning |
| --- | --- |
| In progress | An agent is on it (mirrors `STATE.md` Active work). |
| In review | Done, but only a human eye can tell if it's right. Says what to look at. |
| Ready | Agreed and actionable, in priority order. |
| Needs discussion | Not actionable until talked through. |

**Items**

```md
- [ ] **B-NNN** One-line outcome · Area · YYYY-MM-DD
      Context, evidence or "Look at: …" on indented lines. Links: [plan](plans/B-NNN-slug.md)
  - [ ] **B-NNN** A concrete piece of the parent
```

- **Hierarchy:** a parent is an outcome the user would recognise; children are its pieces. Two levels by default, three only when it helps. Agents split, merge, reparent, reorder and retitle freely; IDs never change.
- **IDs:** unique, never reused; next is one above the highest ever used (check `LOG.md`). **Next ID: B-524.**
- **Review gate:** only noticeable, judgment-dependent work goes to In review. Evidence-settled work (backend, refactors, config, small or as-asked fixes) closes straight to `LOG.md` with ○.
- **Closing:** user approval in conversation (or a ticked box) closes ✓; a complaint becomes a Ready child and the parent stays In review.

## In progress

_None._

## In review

- [ ] **B-527** (B-525 child) The manager's Home: the opened person's card must not cover the app's sidebar. User 2026-11-18, on Mariam's screen with Aicha open: "that Mariam open pop-up should not obscure the left sidebar of the application, which currently it does." Seen at 1440×900: no room below the row, so Radix flips it above and slides it left over the sidebar (`plans/B-510-screens/mariam-open.png`). To do: keep it inside the page's content area (collision boundary = the main column, not the viewport) and pointing at its face · Shell
      2026-11-18 built: the card is kept inside the people section (its collision boundary), so it opens above the row there and never over the sidebar, with a pointer at the clicked face. Look at: Mariam Gharbi, the manager, click Aicha (`plans/B-510-screens/mariam-open.png`).
- [ ] **B-525** (B-510 child) The manager's Home: the person opened from the dot grid floats over the page instead of growing the section. User 2026-11-18, on the panel under a team member: "I just think it shouldn't physically expand the section, maybe should be out of the page flow, with an x button". To do: a popover anchored to the face (out of the page flow) with a close button, Escape and an outside click to close; decide whether the most urgent person still opens on load or Home opens with nothing open · Shell
      2026-11-18 built: a popover anchored to the face (Close, Escape, outside click), out of the page flow. Agent's call: Home opens with nobody open; the count on each face already says who needs you, and a card covering the page on arrival would hide Needs you. Look at: Mariam Gharbi, the manager (Carthage · Mid-year, localhost:3000, `FUSION_LOCAL_PASSWORD`), click Sofiene's face.
- [ ] **B-510** Home, rethought from the ground up: what each person lands on in their company. User 2026-11-17 (B-090 explorer): "the home page in general ... is bad, we will need to rethink it from the ground up, but keep it as deferred overhaul"; and "i like this welcome thing, why haven't we used [it] more generally in home pages? ... some cool clean and curated version of it for each login user". To gather first: every part of the app Home should reference and show (the setup guide, the welcome and first week, approvals, 1:1s, goals, celebrations, Ask Fusion) · Shell, Core HR, Performance · 2026-11-17 Picked by the user 2026-11-18 ("510 for sure").
      2026-11-18 explorer published: [explorer](https://claude.ai/artifact/1VsAuNNFoXbYgGQTvd6eH5) (`plans/B-510-explorer.html`). Three Homes for each of five people on Carthage · Mid-year: A Today, curated (the welcome's band every day), B The week's line (today by the hour, then the week), C Your people (your corner of the org chart, each face with its one thing). Recommended: A for Amira, Leila, Hatem; B for Mouna (HR); C for Mariam (manager).
      2026-11-18 picked, every recommendation kept (`plans/B-510-explorer.answers.json`): A Today, curated for the administrator, the employee and the joiner; B The week's line for HR; C Your people for the manager. Note (on Amira, "same for other roles"): This week's empty days leave too much empty space; redraw it before the build.
      2026-11-18 decided D-147 to D-151, plan `plans/B-510-home.md` (three build sessions: A, then B for HR, then C for a manager). This week redrawn: [week explorer](https://claude.ai/artifact/DDmkxJzKhQmsV4281rvChs) (`plans/B-510-week.html`), A Fit the days (recommended), B Only what's on, C One line.
      2026-11-18 week picked: C One line; an empty week is B's line with the week's dots (D-151).
      2026-11-18 build 1 of 3, A Today: the band (company and day, greeting, the lead per person, the actions, the org corner) for the administrator, the employee and the joiner; This week as one line with faces (upcoming moments now carry their person); the administrator's year strip became the band's lead; the manager's team row and the side column are gone.
      2026-11-18 build 2 of 3, B for HR (`core.employee.manage`, not an administrator): the greeting with Give praise and Add a person, the next 30 days on one line (anniversaries, joiners, returns from leave from Core HR's around read at 30 days; a change waiting for HR in amber on its date, leading to its answer in Needs you), then Needs you, Around, Your year. Left out: approved changes ahead (not in a read Home can reach yet).
      2026-11-18 build 3 of 3, C for a manager (team access, not HR, not an administrator): the greeting and the actions over the org chart's dot grid, their manager above, them, each report with their one thing and a count; the most urgent opens in place under the row with their Needs you row (lines, their words, Ask for an update), their page and Talk it over; any face opens theirs. Their own work that isn't about a report stays in Needs you; then This week, Your year, Around.
      Look at (localhost:3000, Carthage · Mid-year, `FUSION_LOCAL_PASSWORD`): Amira Khelifi, the administrator (band with the year line and Nudge them, her reports in the corner); Leila Baccouche, an employee (her goals as the lead, her team beside her); Mariam Gharbi, a manager (C, the dot grid with the urgent person open); Mouna Kooli only shows B if she holds `core.employee.manage` (on Mid-year nobody holds HR). Beside the drawings in `plans/B-510-explorer.html` and `plans/B-510-week.html`. Not screenshotted: the machine ran out of memory.
      2026-11-18 cold shell build passed (`build:checked`: type-check, lint, build, 169 s, B-526). Screens not taken yet.
- [ ] **B-090** Product tour: an interactive walkthrough that takes a new tenant from the platform admin's invite through its first real use of Fusion · Shell, Core, Performance · 2026-10-20
      User: another wow factor that, done right, also carries a realistic demo from the tenant's point of view, "taking over after the initial platform admin invite". Open: where it starts and ends, who it's for (tenant admin, HR, manager, employee), guided steps vs. checklist vs. contextual hints, and whether it runs on real or demo data.
      User 2026-10-29: onboard the person in real time, a tutorial that shows them around and guides them to set up their things; would carry the demo too. 2026-10-30: "i would want a product tour, its a good prio feature"; it needs cleanly engineered features first (now built), its storyline is B-166's journey.
      User 2026-10-30, checkpoint 2: one guidance system with B-164's setup guide (F1): the setup guide on Home is the tour's administrator track; each step opens the real screen where the tour takes over. B-167 built the guide for the tour to extend.
      2026-11-16: research done, scope page published, [scope](https://claude.ai/artifact/MCkKPtGxfhNWDdvuz6Ty8R) (`plans/B-090-scope.html`), [notes](plans/B-090-product-tour.md). 2026-11-17 scope accepted as picked ("everything looks good to me"); screens explorer published the same day.
      2026-11-17 round 1 picked (`plans/B-090-explorer.answers.json`); three moments sent back and redrawn.
      Round 2 picked except the guide's finish; rounds 3 rejected ("ai slop"), round 4 picked (Today's arrivals). Every moment picked 2026-11-17. Build plan 2026-11-17: five sessions, STATE's queue rows 1–5 ([plan](plans/B-090-product-tour.md) › Build plan).
      2026-11-17 all five sessions built (B-512, B-514, B-516 ✓, B-518, B-521); the product tour as a whole is in review through its pieces below.
- [ ] **B-521** (B-090, the product tour) Finding a tour again: Help at the sidebar's foot with Ask Fusion and Learn Fusion (every tour the person can take, seen ones ticked), Start my tours over, Offer tours on new pages; Ask Fusion's Show me runs the how-to on the real page · Shell, Core HR, Performance, Assistant · 2026-11-17
      Look at: as `amira.khelifi@midyear-14.example.test` (local password), `http://localhost:3000/core/people`: Help at the sidebar's foot (or "?"): Ask Fusion, Learn Fusion with "On this page" first, Core HR and Performance, Seen ticks, Start my tours over, Offer tours on new pages. Ask Fusion "How do I change someone's manager?": Show me and Open People under the answer; Show me puts the window aside (green dot on the bubble), lights the first row ("From Ask Fusion", Click a name), a name opens their page at step 2, then Make a change waits on the change being saved and says what changed. From a Performance page the same answer goes to People and starts there. Each finished notice now says "Find it again in Help". Arabic mirrored.
- [ ] **B-518** (B-090, the product tour) Tours on every screen: Show me around at the sidebar's foot on a first visit; Performance with no year as Three stops with Show me how · Core HR, Performance · 2026-11-17
      Look at, as `amira.khelifi@midyear-14.example.test` (local password): `http://localhost:3000/core/people` (the foot's "People in 4 steps", Show me around, × Not now), then a person, Organization, My team, Insights, Settings, and in Performance 1:1s, Feedback, Reviews, the Team tab; each tour's wording. As `amira.khelifi@fresh-5.example.test`: `http://localhost:3000/performance` (No year yet as Three stops, Show me how leading into the year's setup). Arabic mirrored. Also judge: the offer takes the setup's place at the foot while it stands; tours were written without drawings beyond People's first step.
- [ ] **B-514** (B-090, the product tour) The administrator's track: each setup step's button opens its screen with its tour, ticked back on Home ("Done just now"); once all five are done, Home opens on the company open, Today's arrivals · Shell, Core HR, Performance · 2026-11-17
      Look at, as `amira.khelifi@fresh-5.example.test` (local password), `http://localhost:3000/`: the guide's open step's button, then on its screen the tour (Brand as drawn: logo, colour, Save each waiting on the real thing; Organization, Invite, Roles, the year three stops each, the card saying "Setup guide: …"). With every step done: the logo stamping in, "Carthage · Fresh is open", faces on today's line at their sign-in times, Remind the N, Next: the year, the × closing it for good; the sidebar's foot says All done meanwhile. Arabic mirrored. Screens: `plans/B-514-screens/` (`data/screens-b514-setup-guide.cjs`). Also judge: on tall spots (the year's dates) the card sits over the spot's lower part; the soft dim is darker than the drawing (B-512's).
- [ ] **B-512** (B-090, the product tour) The tour's foundation: progress kept per person by Identity, the soft-dim spot and step card, the runner; Leila's Goals tour as proof · Identity, DS, Performance · 2026-11-17
      Look at: `http://localhost:3000/performance/goals?tab=you&tour=performance.goals` as `leila.baccouche@midyear-14.example.test` (local password): the spot and card per step, Update progress waiting on a real save then Saved in the card, the finished notice. As `hela.ben.amor@midyear-14.example.test` the fourth step, her team's plans. Arabic mirrored. Screens: `plans/B-512-screens/`.
- [ ] **B-441** The company's country sets its public holidays: Settings › Details, beside the work week, with the next three holidays; the year setup follows it (default Tunisia) · Core HR, Performance · 2026-11-12
      Look at: `/core/settings/details`, the Public holidays block: where it sits, and whether three upcoming holidays is the right amount.
- [ ] **B-296** A sign-on domain is proved only by a DNS TXT record carrying the company's own token; Settings › Sign-in shows the record to copy and a Check DNS button · Identity, Core HR · 2026-11-05
      Look at: `/core/settings/sign-in`, Email domains, as `amira.khelifi@sso-mw3qfmtb.example.test` (local password): its domain lost its old test-sign-in proof, so it shows the record. Whether the two copy lines and "Waiting for its DNS record" read clearly.

## Ready

### Big features

Each is a project of its own: a decision page first, then sessions.



### Polish


### Cleanup and tooling


### Parked

Kept so they aren't lost; don't offer them unprompted.

- [ ] **B-230** Parked by the user, 2026-11-06; reaffirmed 2026-11-14: demo fixes belong to a separate demo-dedicated pass; the app and its code come first. Demo photos for Carthage's people (slice 6's row); every page draws initials today · Core HR · 2026-10-31
- [ ] **B-116** Server text in the person's language: emails per recipient, notification and error codes rendered on screen, change history as data; AI output (plan coach, review starters, calibration summaries) in the person's language too (B-114 D8) · Identity, Core HR, Performance · 2026-10-25
      The rest of internationalization (B-105) is done: every screen in EN/FR/AR. User 2026-10-26: "skin b116 for now"; 2026-10-30: low priority. Parked 2026-11-15.
      For Arabic work: the CSS build maps logical insets to left/right through `:lang(ar …)`, so `<html lang>` must be set with `dir`; sheet sides, slide animations and time-axis charts are still physical.
- [ ] **B-169** Core HR extras chosen at checkpoint 2 for later (B-164's scope page, brief §6b); each is the next rung above what B-167 built · Core HR, Shell · 2026-10-30
  - [ ] **B-170** Companies arrange the person page's sections from their own fields (P1 rung 3). User: "Showcase is a nice to have, record it for now".
  - [ ] **B-171** AI data health: likely duplicates, odd job titles, managers with too many reports, with proposed fixes (P4 rung 3). User: "Keep ai for later nice to have potentially".
  - [ ] **B-172** A weekly people digest by email: joiners, leavers, changes, celebrations (D1 rung 3). User: "Record Weekly digest for later".
  - [ ] **B-174** E-signature: HR sends documents to sign; people sign in Fusion; the signed copy and signing record stay on the person. User: "e-signature can stay on nice to haves for now recorded". Shape if built: brief §6b (E1).

## Needs discussion

### Big features


- [ ] **B-442** Help at the sidebar's foot (D-93's second half; the setup half shipped with B-474): search help, what's new with a count, asking the people team with who answers. Nothing feeds it yet: no help articles, no release notes, no "who answers" setting; decide the sources before building. B-521 built the menu (Ask Fusion, Learn Fusion, the tours' switches); search, what's new and asking the people team still need their sources · shell · 2026-11-12
- [ ] **B-499** Subscription plans: which features a company's plan includes (the assistant first; B-503 makes it a module a company has, so a plan only switches modules). User 2026-11-15, on B-147's "who gets it": "could be part of subscription model, which could be parked for later discussion" · Platform · 2026-11-15
- [ ] **B-332** Fusion's front door: agree on Fusion's own identity (logo, wordmark, colours, type, voice) and carry it everywhere Fusion speaks as itself (email template, sign-in and invitation pages, the platform area), then the public landing page before sign-in · Shell, Identity, `@repo/ds` · 2026-11-09
      Merged with B-111 (the landing page) 2026-11-15: two faces of one front door. Today visitors who aren't signed in go straight to `/auth/signin`; the company's own web address belongs here, with hosting (B-164 scope).

### Before hosting

- [ ] **B-506** Ask Fusion's skill endpoints have no rate limit of their own: `/api/assistant/ask` is limited per person, but a signed-in person can call `POST api/{module}/assistant/skills/{name}` directly, and one draft of a change fans out to ~30 Gateway calls (each within the caller's own reach, so no data risk). Before hosting: a per-person limit on the skill endpoints (one shared policy in SharedKernel) · Core HR, Performance · 2026-11-16
- [ ] **B-501** Ask Fusion's text search at scale (applies to the shared `EY.HRPlatform.TextSearch` library, Performance and Core HR): each search re-reads the tenant's texts to catch up and builds the asker's readable ids in memory, then scans vectors exactly; fine for demo companies (~600 texts), not for thousands. Before hosting: index on write instead of per search, and an approximate index that keeps the reach filter (pgvector iterative scans) · Performance, Core HR · 2026-11-16
- [ ] **B-500** Ask Fusion's AI budget before hosting: on free tiers it now runs Gemini (gemini-3.5-flash-lite) first and Groq (gpt-oss-120b) behind it (2026-11-16); Gemini's free daily cap is unknown (only AI Studio shows it) and both free tiers refuse now and then. For hosting: a paid key on the same settings, and a lighter prompt (each question is 2–3 turns, ~2,300 tokens each) · Assistant · 2026-11-15
      Found in build 1's journey: a second question within a minute got "busy". The window says so and offers Try again.
- [ ] **B-053** Complete the production evidence storage gate · Performance · 2026-10-08
      The tenant retention setting and app-side expiry are implemented under B-056. Production use remains gated until a private shared object store is selected, backup/restore is tested, and malware scanning is in place. Provider selection is still undecided. See [plan](plans/B-053-performance-evidence-storage.md).
- [ ] **B-498** Re-check proved sign-on domains: once proved by its DNS record (B-296), a domain stays proved even if the record goes or the domain changes hands. Periodic re-checks (and what happens when one fails while the requirement is on) are a product call · Identity · 2026-11-15
