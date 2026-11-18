# STATE - live handoff

**Last finished:** 2026-11-18, B-538 Fusion's brand where it shows without a pick (tab and phone icons, link preview, email layout), In review. Before: B-533 Fusion's brand as files ✓.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | The brand where Fusion speaks as itself: what's left | B-332 (B-534) | Uses `brand/` (rules on `brand/index.html`; PNGs via `brand/source/raster.js`). First an explorer (memory `ui-decisions-shown-per-situation`): desktop sign-in on Fusion's own side and with a company, the platform area, and the 404 and an empty screen inside a company (round 2 drew them in D2's colours; C3 wants the company's colour inside a company). Round 2's phone sign-in (`pPhoneSignin` in `plans/B-332-brand-explorer.round2.html`) is accepted: port it with the desktop. After the picks, a build session. D2's tokens stay out (B-537). Medium effort. |

In review: B-538 (icons, link preview, email; Look at on the board). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
