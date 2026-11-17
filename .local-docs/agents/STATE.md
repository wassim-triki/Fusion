# STATE - live handoff

**Last finished:** 2026-11-17, B-090 explorer rounds 1 and 2 picked (`plans/B-090-explorer*.answers.json`); the guide's finish ("still sloppy") redrawn as round 3 on the same [artifact](https://claude.ai/artifact/35cNwujZWD9NiAFjK6QWvA), waiting on the user's pick (In review). Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | **B-090 round 3 pick, then the build plan**, medium effort, once the user has picked. Read `ArtifactData get explorer/round3` (artifact https://claude.ai/artifact/35cNwujZWD9NiAFjK6QWvA), snapshot it to `plans/B-090-explorer.round3.answers.json`, record in `plans/B-090-product-tour.md` (rounds 1 and 2 are there); a new complaint is one more redraw. Then split the build into slices (engine and progress record in Identity, step card and spot in `@repo/ds`, the guide hand-over and finish, the welcome and first week, screen tours, empty pages' Show me how, Show me, Learn Fusion, the message) as queue rows. Home's own overhaul is B-510, not in this build. | B-090 | Source `.work/b090/explorer.src.html` (earlier rounds kept as `explorer.r1/r2.src.html`), `node .work/b090/build.cjs` rebuilds, `check.cjs m:s:v` renders a moment. |

In review: B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
