# STATE - live handoff

**Last finished:** 2026-11-18, every In review item closed (B-090 with its tours, B-441, B-296); mishaps wait for the manual walkthrough. Before: B-510 and B-529 accepted, Home per person. Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | Fusion's brand: the scope page | B-332 (B-533) | No code, medium effort. The brand first; the landing page is the last step and not scoped now. User 2026-11-18: research from outside, not from the app ("what we have in Fusion right now is functional ... its job is not to be attractive"); today's screens are no reference for how the brand looks or feels. Research how HR and work SaaS brands are made (logo, wordmark, colours, type, voice; e.g. Linear, Notion, BambooHR, Rippling, Lattice, HiBob, Deel, Gusto) and what a brand for such a product needs. Publish a scope page (memory `scope-with-depth-ladders`): each piece with a 0–3 ladder and a recommended rung, a not-doing list, few words. Answers to `plans/B-332-scope.answers.json`. In review for the picks; drawn brand directions are the next session. |

In review: none (closed 2026-11-18; mishaps come up in the manual walkthrough). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
