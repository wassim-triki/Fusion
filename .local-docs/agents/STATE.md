# STATE - live handoff

**Last finished:** Core HR chapter 2's People, inviting and requests built (B-374, B-385, In review), 2026-11-14: screens in `plans/B-374-screens/`. Before it: Core HR chapter 2 picked (D-133 to D-140).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 20c | Core HR, chapter 2: build Roles, Approvals and Change history | B-380, B-384, B-386 | Port D-135 to D-138 and D-140 from `plans/B-396-core-hr-2.html`. D-137 changes who can hold a role (someone only invited, Administrators too; today an invitation naming Administrators is refused): server tests with negatives, cross-tenant included, and `security-review`; high effort. |
| 21 | Core HR, chapter 3: drawings | B-339, B-387, B-388, B-377, B-372, B-383 | Brand, Reports, Core HR's front page; polish of the person page, the Make a change panel and Team. Explorer, then a build session; B-396 closes when accepted. |

In review: B-374 with B-385 (People, inviting, requests; screens in `plans/B-374-screens/`), B-352 (the import; screens in `plans/B-352-screens/`), B-371 (Organization; screens in `plans/B-371-screens/`). Ready leftovers: B-442 (Help at the foot, needs sources).
