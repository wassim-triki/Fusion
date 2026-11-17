# STATE - live handoff

**Last finished:** 2026-11-17, B-090 product tour screens explorer published ([artifact](https://claude.ai/artifact/35cNwujZWD9NiAFjK6QWvA), `plans/B-090-explorer.html`), waiting on the user's picks (In review). Before it: 2026-11-17, B-090 scope accepted as picked (✓). Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | **B-090 picks, then the build plan**, medium effort, once the user has picked. Read the explorer's db doc (`ArtifactData get explorer/main`, artifact https://claude.ai/artifact/35cNwujZWD9NiAFjK6QWvA) and snapshot it to `plans/B-090-explorer.answers.json`; record the picks and notes in `plans/B-090-product-tour.md`; a complaint becomes a redraw of that moment in the explorer first. Then split the build into slices (engine and progress record in Identity, step card and spot in `@repo/ds`, the guide hand-over, the welcome and first week, screen tours, Show me, Learn Fusion, the message) as queue rows. | B-090 | Source `.work/b090/explorer.src.html`, `node .work/b090/build.cjs` rebuilds, `check.cjs m:s:v` renders a moment. |

In review: B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
