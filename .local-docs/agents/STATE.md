# STATE - live handoff

**Last finished:** rows 28–29, 2026-11-15: B-147's screens settled ([explorer 2](https://claude.ai/artifact/5ex5fokX5VcQCMEsm3cjdY)): drawn on the real app, a round corner bubble with a hello, Ask Fusion first in Ctrl K. Before it: row 27, 2026-11-15: B-147's screens, round 1; shapes picked, the look sent back. Before it: row 26, 2026-11-15: B-147's scope settled ([plan](plans/B-147-fusion-assistant.md)); retrieval hybrid at the user's ask. Before it: row 25, 2026-11-15: before hosting, scale. The shell's `/api` costs ~11 ms in production, nothing to fix (B-421 ○); Reports filter menus are searched on the server (B-255 ○). Before it: row 24, sign-on domains proved by DNS (B-296, In review).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 30 | Ask Fusion, build 1: it answers | B-147 | High effort (auth). User 2026-11-15: "way too many [sessions], I need this quick and clean", so the build is two rows. The Assistant service behind the gateway with Groq tool calls; every read lookup as the asker (people, numbers + Open in Reports, past dates, Performance), authz + cross-tenant negatives, security-review; the window ported literally from explorer 2 (round corner bubble with its hello, Ctrl J, page context, lookups ticking); the Ctrl K entry (Ask Fusion first), the answers-off finder, the company switch, answers in the person's language. |
| 31 | Ask Fusion, build 2: it drafts and reads free text | B-147 | High effort. Drafted changes (dry run through the module's own command, one Confirm, Undo, "through the assistant" in history); semantic search over free text (pgvector on the native PostgreSQL, a local multilingual embedding model sized for the 13.9 GB machine, every hit re-checked by its module). |

In review: B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
