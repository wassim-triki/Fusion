# STATE - live handoff

**Last finished:** 2026-11-19, B-535 the landing page's proposal, six rounds to the accepted look and scope (D-153 structure, D-154 the page). Before: B-543 Core HR and Performance emails open at the company's address (○).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**Phase (user 2026-11-19):** finish the app first; then a local walkthrough confirms it (B-548); only then hosting (B-547 and everything under it). Don't queue hosting or hosting-prep work before B-548 is signed off.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 4 | The public landing page, built | B-535 | Port the accepted proposal (`plans/B-535-landing-r3.html`, [link](https://claude.ai/artifact/8zQFuARm78uaidzmKVupDG)) to `apps/site` as a static export (D-153, D-154): light and dark with the paired screens (re-capture with `.work/b535-shots.cjs`, stack up, Carthage branded by `data/brand-carthage.mjs`), EN/FR/AR, Request a demo without a pipeline, Privacy, Terms, 404; the shell rewrite for `/` signed out. |
| 5 | Local walkthrough, the gate before hosting | B-548 | Every surface on the demo data, one step at a time; what it finds becomes rows before sign-off. |

In review: B-537 and B-541 (colours and sign-in; Look at on the board), B-542 (company addresses; Look at on the board), B-534 (sign-in and platform; Look at on the board), B-538 (icons, link preview, email; Look at on the board). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
