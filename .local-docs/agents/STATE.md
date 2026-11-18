# STATE - live handoff

**Last finished:** 2026-11-18, B-533 Fusion's brand scope page published, In review for the picks ([page](https://claude.ai/artifact/HEHYkumo52exacoQ5nYzMy)). Before: every In review item closed (B-090 with its tours, B-441, B-296). Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | Fusion's brand: three directions, drawn | B-332 (B-533) | Waits on the user's picks on the [scope page](https://claude.ai/artifact/HEHYkumo52exacoQ5nYzMy) (db doc `scope/main`). First read the doc and save it to `plans/B-332-scope.answers.json`, close the scope in LOG with the user's words. Then draw three brand directions as an explorer (memory `ui-decisions-shown-per-situation`): each with wordmark (Latin and Arabic), symbol and its one movement, palette light and dark, type pair, a voice sample, the device, shown on a sign-in, an email and a landing hero; labels, not paragraphs. Researched from outside, never from today's screens (memory `brand-from-outside`). Medium effort. |

In review: B-533 (the brand scope's picks). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
