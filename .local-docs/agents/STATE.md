# STATE - live handoff

**Last finished:** row 26, 2026-11-15: B-147's scope settled ([plan](plans/B-147-fusion-assistant.md)); retrieval hybrid at the user's ask. Before it: row 25, 2026-11-15: before hosting, scale. The shell's `/api` costs ~11 ms in production, nothing to fix (B-421 ○); Reports filter menus are searched on the server (B-255 ○). Before it: row 24, sign-on domains proved by DNS (B-296, In review).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 27 | The Fusion assistant's screen explorer | B-147 | High effort. Read `plans/B-147-fusion-assistant.md` first (settled scope, the user's words, C1 hybrid retrieval). Draw only the chosen scope, few words (user: the scope page was "too much text"): the panel, an answer with people cards, a number opened in Reports, a past-date answer, a drafted multi-person change with its check and Confirm, the no-AI fallback. Variants per situation, my pick preselected, answers in the artifact's db and saved to `plans/B-147-explorer.answers.json`. Then the build rows. |

In review: B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
