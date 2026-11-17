# STATE - live handoff

**Last finished:** 2026-11-17, B-090 build plan: eleven slices (B-512–B-522) as queue rows 1–11, specs in `plans/B-090-product-tour.md` › Build plan. Before: B-090 screens settled (B-511 ✓). Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | **B-090 slice 1, progress record**, medium effort, `security-review`. | B-512 | Identity: guidance on the signed-in membership (tours seen/finished/closed, guide hidden, tours off), `GET/PUT` self only, migration, `@repo/api` hook; the guide's localStorage Hide replaced and deleted. Identity suite; isolation negatives (another membership, another company). |
| 2 | **B-090 slice 2, engine, spot and card**, medium effort. | B-513 | `@repo/ds` spot (soft dim) and step card in its four states; `@repo/auth` runner: module-registered tours, `data-tour` anchors, skip absent spots, wait for the real click, Esc, resume across zones from B-512. Leila's Goals tour as proof. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; slice spec in `plans/B-090-product-tour.md` › Build plan. |
| 3 | **B-090 slice 3, guide hands over**, medium effort. | B-514 | Home opens on the guide after accepting (Q1); a tour per step's screen (Brand as drawn), ticked back on Home. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; slice spec in `plans/B-090-product-tour.md` › Build plan. |
| 4 | **B-090 slice 4, guide's finish**, medium effort. | B-515 | Today's arrivals from `r4.guide.js`, replacing Home's greeting; sign-in times from Identity (`LastLoginAt`, invite `AcceptedAt`); Remind the rest; the year's opening date. Port and polish, don't reopen. |
| 5 | **B-090 slice 5, welcome message**, medium effort. | B-516 | Settings' welcome message (preview, writing), kept by Core HR; Core HR tests. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; slice spec in `plans/B-090-product-tour.md` › Build plan. |
| 6 | **B-090 slice 6, welcome and first week**, medium effort. | B-517 | Joiner's welcome in Home (three stops; a manager's team), first-week items open their spot and tick. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; slice spec in `plans/B-090-product-tour.md` › Build plan. |
| 7 | **B-090 slice 7, Core HR screen tours**, medium effort. | B-518 | People, person page, Organization, org chart, Team, Insights, Settings; Show me around at the sidebar's foot on first visit. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; slice spec in `plans/B-090-product-tour.md` › Build plan. |
| 8 | **B-090 slice 8, Performance screen tours**, medium effort. | B-519 | Goals, 1:1s, Feedback, Reviews, Team, year setup; same offer. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; slice spec in `plans/B-090-product-tour.md` › Build plan. |
| 9 | **B-090 slice 9, Show me how on empty pages**, medium effort. | B-520 | Performance with no year as Three stops (`r2.empty.js`); Core HR's next-step empty states. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; slice spec in `plans/B-090-product-tour.md` › Build plan. |
| 10 | **B-090 slice 10, Show me from Ask Fusion**, medium effort. | B-521 | The Assistant reads the tour list; Show me on an answer, window steps aside, spot lit (Change someone's manager as drawn). Assistant tests. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; slice spec in `plans/B-090-product-tour.md` › Build plan. |
| 11 | **B-090 slice 11, Learn Fusion**, medium effort. | B-522 | Help menu at the sidebar's foot: Learn Fusion, Turn off tours, Start my tours over (B-442's first source). Closes B-090 into In review with a look-at list. Port the drawing closely (`.work/b090/`, `node build.cjs`, `node check.cjs m:s:v`), EN/FR/AR, Arabic mirrored; slice spec in `plans/B-090-product-tour.md` › Build plan. |

In review: B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
