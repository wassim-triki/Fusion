# STATE - live handoff

**Last finished:** row 28, 2026-11-15: B-147's screens, round 2 ([explorer 2](https://claude.ai/artifact/5ex5fokX5VcQCMEsm3cjdY)); look taken, three taste picks changed, the corner bubble to make bubblier. Before it: row 27, 2026-11-15: B-147's screens, round 1; shapes picked, the look sent back. Before it: row 26, 2026-11-15: B-147's scope settled ([plan](plans/B-147-fusion-assistant.md)); retrieval hybrid at the user's ask. Before it: row 25, 2026-11-15: before hosting, scale. The shell's `/api` costs ~11 ms in production, nothing to fix (B-421 ○); Reports filter menus are searched on the server (B-255 ○). Before it: row 24, sign-on domains proved by DNS (B-296, In review).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 29 | Ask Fusion's launcher bubble | B-147 | Small explorer. User on explorer 2: "the bubble needs to be more bubbly … see how the industry does this and incorporate it in a friendly UI". Look at how Intercom, HubSpot, Zendesk, Notion and similar draw the corner chat bubble (shape, size, open/close morph, hint), then add a "Bubble" moment with 2–3 friendly variants to `plans/B-147-explorer-2.html` (backdrops are real screenshots inlined as WebP; edit the built file directly), keep the user's picks, republish to the same artifact. Answers to `B-147-explorer-2.answers.json`. |
| 30 | Ask Fusion, build 1: the service and the window | B-147 | High effort (auth). Plan's Next 2(a): the Assistant service behind the gateway, Groq tool calls, first people lookups as the asker (authz + cross-tenant negatives, security-review), and the window ported literally from explorer 2 (corner bubble, Ctrl J, page context, lookups ticking). Later rows: the plan's 2(b)–(e). |

In review: B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
