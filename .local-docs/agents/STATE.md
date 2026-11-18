# STATE - live handoff

**Last finished:** 2026-11-18, every In review item closed (B-090 with its tours, B-441, B-296); mishaps wait for the manual walkthrough. Before: B-510 and B-529 accepted, Home per person. Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | Fusion's front door: the scope page | B-332 | No code, medium effort. Gather what Fusion shows as itself today (sign-in, invitation, emails, platform area, the bare `/auth/signin` door) and how others do it (Linear, Notion, BambooHR, Rippling, Lattice, HiBob). Publish a scope page (memory `scope-with-depth-ladders`): the long list (identity: logo, wordmark, colours, type, voice; where it shows; the landing page), a 0–3 ladder per piece with a recommended rung, a not-doing list, few words. Answers snapshot to `plans/B-332-scope.answers.json`. In review for the picks; the screen explorer is the next session. |

In review: none (closed 2026-11-18; mishaps come up in the manual walkthrough). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
