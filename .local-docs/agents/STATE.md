# STATE - live handoff

**Last finished:** 2026-12-08, B-665 Identity tests cut (○; 705 → 323, 5:28 → 2:48). Before: 2026-12-08, B-666 Frontend tests cut (○; 1,114 → 554).

## Active work

None. Next: row 5 (B-667 dead code, deps, orphan keys). Plan: plans/B-661-test-gutting.md § Dead code found.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**Phase (user 2026-11-19):** finish the app first; then a local walkthrough confirms it (B-548); only then hosting (B-547 and everything under it). Don't queue hosting or hosting-prep work before B-548 is signed off.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 5 | Dead code, deps, orphan keys | B-667 | Re-grep each before deleting. |
| 6 | Working memory tidy | B-668 | |
| 7 | Migrations squash | B-669 | Core HR + Performance only; re-run demo data scripts. |
| 8 | Local walkthrough, the gate before hosting | B-548 | Every surface on the demo data, one step at a time; what it finds becomes rows before sign-off. |

In review: B-656 + B-657 (Roles side by side, settings title line), B-597 (invitation email), B-595 (Platform sidebar folds), B-594 (glass top bar, breadcrumb), B-592 (the scrollbar), B-585 with B-588 (what the brand editor sets; Look at on the board), B-566 (the walkthrough's company; Look at on the board), B-557 (Platform's demo roster; Look at on the board), B-563 (a company's page; Look at on the board), B-562 (opening a company; Look at on the board), B-561 (Platform's sidebar and Home; Look at on the board), B-553 (the 1:1s right column; Look at on the board), B-552 (the old tagline retired; Look at on the board), B-535 (the landing page; Look at on the board), B-537 and B-541 (colours and sign-in; Look at on the board), B-542 (company addresses; Look at on the board), B-534 (sign-in and platform; Look at on the board), B-538 (icons, link preview, email; Look at on the board). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
