# STATE - live handoff

**Last finished:** 2026-11-20, B-553 the 1:1s page's right column drawn (In review, waiting on picks). Before: B-550 Performance's Mailpit reminder test fixed (closed).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**Phase (user 2026-11-19):** finish the app first; then a local walkthrough confirms it (B-548); only then hosting (B-547 and everything under it). Don't queue hosting or hosting-prep work before B-548 is signed off.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 7 | The 1:1s page's right column, built | B-553 | After the user picks in the [explorer](https://claude.ai/artifact/JS2AGUCmYErV1guHHL8Zn7): read its db doc `round1/main`, save it as `plans/B-553-right-column-explorer.answers.json`, port the picks literally into `one-on-ones-workspace.tsx` (`OwedActions`, `ThisWeek`); a tick calls `setActionDone`; settle the empty states. Vitest the 1:1s tests. |
| 8 | Local walkthrough, the gate before hosting | B-548 | Every surface on the demo data, one step at a time; what it finds becomes rows before sign-off. |

In review: B-553 (the right column explorer; picks wanted), B-552 (the old tagline retired; Look at on the board), B-535 (the landing page; Look at on the board), B-537 and B-541 (colours and sign-in; Look at on the board), B-542 (company addresses; Look at on the board), B-534 (sign-in and platform; Look at on the board), B-538 (icons, link preview, email; Look at on the board). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
