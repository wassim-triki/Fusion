# STATE - live handoff

**Last finished:** 2026-11-17, B-514 the administrator's track (In review): the setup guide's tours, Today's arrivals, Remind. Before: B-512 the tour's foundation. Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 3 | **B-090 session 3, the joiner's track**, medium effort. | B-516 | Settings' welcome message (preview, writing), kept by Core HR; Core HR tests. Joiner's welcome in Home (three stops; a manager's team), first-week items open their spot and tick. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; spec in `plans/B-090-product-tour.md` › Build plan. Engine from B-512: a tour is a `Tour` beside its screen handed to `<Tours>` in the app frame (Performance and Core HR mount it; the setup tours are in `core/src/features/guide/setup-tours.ts`), spots are `data-tour`, a waiting step ends with `tourStepDone`, cross-app starts are `<path>?tour=<id>`. |
| 4 | **B-090 session 4, tours on every screen**, medium effort. | B-518 | People, person page, Organization, org chart, Team, Insights, Settings; Show me around at the sidebar's foot on first visit. Goals, 1:1s, Feedback, Reviews, Team, year setup; same offer. Performance with no year as Three stops (`r2.empty.js`); Core HR's next-step empty states. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; spec in `plans/B-090-product-tour.md` › Build plan. Engine from B-512: a tour is a `Tour` beside its screen handed to `<Tours>` in the app frame (Performance and Core HR mount it; the setup tours are in `core/src/features/guide/setup-tours.ts`), spots are `data-tour`, a waiting step ends with `tourStepDone`, cross-app starts are `<path>?tour=<id>`. |
| 5 | **B-090 session 5, finding a tour again**, medium effort. | B-521 | The Assistant reads the tour list; Show me on an answer, window steps aside, spot lit (Change someone's manager as drawn). Assistant tests. Help menu at the sidebar's foot: Learn Fusion, Turn off tours, Start my tours over (B-442's first source). Closes B-090 into In review with a look-at list. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; spec in `plans/B-090-product-tour.md` › Build plan. Engine from B-512: a tour is a `Tour` beside its screen handed to `<Tours>` in the app frame (Performance and Core HR mount it; the setup tours are in `core/src/features/guide/setup-tours.ts`), spots are `data-tour`, a waiting step ends with `tourStepDone`, cross-app starts are `<path>?tour=<id>`. |

In review: B-514 (the setup guide's tours and the company open, as Amira on Carthage · Fresh; screens `plans/B-514-screens/`), B-512 (the Goals tour as Leila and Hela), B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
