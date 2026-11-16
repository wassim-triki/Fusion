# STATE - live handoff

**Last finished:** row 31, 2026-11-16: B-147 build 2a, Ask Fusion drafts (In review): a change of manager and praise drafted, checked by the module, one Confirm and Undo; search split to row 32. Before it: row 30, 2026-11-15: B-147 build 1, Ask Fusion answers (In review): the Assistant service with nine lookups as the asker, the corner bubble and window, Ctrl K entry, the company switch; journey 16/16. Before it: rows 28–29, 2026-11-15: B-147's screens settled ([explorer 2](https://claude.ai/artifact/5ex5fokX5VcQCMEsm3cjdY)): drawn on the real app, a round corner bubble with a hello, Ask Fusion first in Ctrl K. Before it: row 27, 2026-11-15: B-147's screens, round 1; shapes picked, the look sent back. Before it: row 26, 2026-11-15: B-147's scope settled ([plan](plans/B-147-fusion-assistant.md)); retrieval hybrid at the user's ask. Before it: row 25, 2026-11-15: before hosting, scale. The shell's `/api` costs ~11 ms in production, nothing to fix (B-421 ○); Reports filter menus are searched on the server (B-255 ○). Before it: row 24, sign-on domains proved by DNS (B-296, In review).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 32 | Ask Fusion, build 2b: it reads free text | B-147 | High effort. **Needs pgvector first**: the user installs it (from an x64 Native Tools prompt for VS 2022 run as admin: `set "PGROOT=C:\Program Files\PostgreSQL\18"`, then in pgvector 0.8.1's source `nmake /F Makefile.win` and `nmake /F Makefile.win install`); check with `CREATE EXTENSION vector` in a scratch database. Then: Performance embeds its own free text (goals, updates, feedback, praise, 1:1 notes) with a local multilingual model (multilingual-e5-small ONNX, sized for the 13.9 GB machine) into pgvector per tenant, a semantic search endpoint that re-checks each hit through the module's own read rules as the asker, and an Assistant `search_text` lookup. Mind Groq's rate limit (B-500). |

In review: B-147 builds 1 and 2a (the window and its drafts, see its Look at), B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
