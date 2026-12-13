# STATE - live handoff

**Last finished:** 2026-12-13, B-724 chapter D built (→ in review, uncommitted; evidence: Performance 325/0/1; type-check clean on performance, shell, core; performance reviews+year+calibration 7 files / 31 passed, shell home 11 / 23, core insights 1 / 4). Before: 2026-12-13, B-724 Explorer D picked (✓ D-183–D-189).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, sets it as Active work and moves its items to In progress, and deletes the row when done. Each row is one session, one agent, medium effort unless noted. **Commits only when the user asks (user 2026-12-11)**: leave finished work uncommitted with the board files updated. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**Phase (user 2026-11-19):** finish the app first; then a local walkthrough confirms it (B-548); only then hosting (B-547 and everything under it). Don't queue hosting or hosting-prep work before B-548 is signed off.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 9 | Rehearsal, chapter 3 onward (B-548) | B-548 | Copies rebuilt 2026-12-09 (B-673, B-688). Run restarted 2026-12-09 as five chapters (`plans/B-548-demo-run.md` §4, §6). Next: 3.1.4 Review questions on `fresh` (Rating scale and Competencies done, Values skipped; each step logged in the plan's §9 Run log), every section looked at and polished like a feature (the rehearsal is extensive, not only the big features), then Nadia sets up and launches the first year, 3.2 `planning`, 3.3 `midyear`, 3.4–4 `lateyear`, one step at a time; findings become board items. Then the sweep and sign-off. |

B-722 (chapter B built, uncommitted; checked at the rehearsal after C–D, user 2026-12-13), B-721 (chapter A built, uncommitted; checked at the rehearsal after B–D, user's call), B-727 (Explorer A redrawn; picks made), B-719 (the copies; Look at on the board), B-725 (what the map cut; Look at on the board), B-708 (Who's in; Look at on the board), B-706 (the year timeline; Look at on the board), B-697 (settings save as you go; Look at on the board), B-656 + B-657 (Roles side by side, settings title line), B-597 (invitation email), B-595 (Platform sidebar folds), B-594 (glass top bar, breadcrumb), B-592 (the scrollbar), B-585 with B-588 (what the brand editor sets; Look at on the board), B-566 (the walkthrough's company; Look at on the board), B-557 (Platform's demo roster; Look at on the board), B-563 (a company's page; Look at on the board), B-562 (opening a company; Look at on the board), B-561 (Platform's sidebar and Home; Look at on the board), B-553 (the 1:1s right column; Look at on the board), B-552 (the old tagline retired; Look at on the board), B-535 (the landing page; Look at on the board), B-537 and B-541 (colours and sign-in; Look at on the board), B-542 (company addresses; Look at on the board), B-534 (sign-in and platform; Look at on the board), B-538 (icons, link preview, email; Look at on the board). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
