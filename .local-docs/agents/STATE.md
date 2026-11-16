# STATE - live handoff

**Last finished:** 2026-11-17, B-090 product tour scope accepted as picked (✓, "everything looks good to me"): research, seven calls, rungs and two answers in `plans/B-090-product-tour.md`. Before it: 2026-11-16, B-509, less context per request (○). Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | **B-090 screens explorer**, medium effort. Read `plans/B-090-product-tour.md` (Settled scope, Next) and `DESIGN.md`; bring up the stack with `stack.ps1`, take real screenshots of Carthage · Mid-year (dark, 1440×900; Amira Khelifi the administrator, Leila Baccouche an employee, Mariam Gharbi a manager) and a fresh company for day one; draw only the tour's parts on top in the DS's tokens; publish `plans/B-090-explorer.html` with a db for picks; snapshot answers to `plans/B-090-explorer.answers.json` when the user picks. | B-090 | Precedent: `plans/B-147-explorer-2.html` (screenshots inlined as WebP). |

In review: B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
