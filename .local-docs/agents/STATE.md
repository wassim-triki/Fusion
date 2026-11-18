# STATE - live handoff

**Last finished:** 2026-11-18, B-528 closed: Home's first week only in Core HR's first seven days, not after putting off the welcome. Before: B-527 and B-525 accepted, the manager's opened person as a card over Home. Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | Home's screen findings in one go | B-529 (B-530, B-531, B-532) | Read `plans/B-510-screens/` first. B-530 is a data script through the API (never hand SQL, never Identity writes); B-531 and B-532 are shell Home. Retake the Mouna and Mariam (Aicha open) screens with `.work/b510-shots.cjs`; In review with B-510. |

In review: B-510 (Home per person; screens in `plans/B-510-screens/`; open findings in LOG 2026-11-18), B-090 with B-521 (Help, Learn Fusion, Show me from Ask Fusion), B-518 (tours on every screen, Show me around, the empty Year), B-514 (the setup guide's tours and the company open, as Amira on Carthage · Fresh; screens `plans/B-514-screens/`), B-512 (the Goals tour as Leila and Hela), B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
