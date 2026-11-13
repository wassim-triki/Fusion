# STATE - live handoff

**Last finished:** Small fixes batch (B-436, B-437, B-469, B-429 closed ○; B-448 narrowed to its pickers), 2026-11-13. Before it: demo companies finish their setup (B-477).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| — | Queue empty | — | The next rows come from the Ready lane ; ask the user which first. |

Nothing in review: everything was accepted 2026-11-13. Ready leftovers: B-448 (Insights' pickers), B-442 (Help at the foot, needs sources), B-443, B-444.
