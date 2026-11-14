# STATE - live handoff

**Last finished:** Core HR chapter 2 picked (D-133 to D-140), 2026-11-14: `plans/B-396-core-hr-2.html` with `plans/B-396-core-hr-2.answers.json`. Before it: Organization's leftovers (B-488 to B-492), closed.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 20b | Core HR, chapter 2: build People, inviting and requests | B-374, B-385 | Port D-133, D-134 and D-139 literally from `plans/B-396-core-hr-2.html` (screens People and invitations, Changes and approvals) with their Decided lists. Touched tests; one screen per new surface. |
| 20c | Core HR, chapter 2: build Roles, Approvals and Change history | B-380, B-384, B-386 | Port D-135 to D-138 and D-140 from the same drawing. D-137 changes who can hold a role (someone only invited, Administrators too; today an invitation naming Administrators is refused): server tests with negatives, cross-tenant included, and `security-review`; high effort. |
| 21 | Core HR, chapter 3: drawings | B-339, B-387, B-388, B-377, B-372, B-383 | Brand, Reports, Core HR's front page; polish of the person page, the Make a change panel and Team. Explorer, then a build session; B-396 closes when accepted. |

In review: B-352 (the import; screens in `plans/B-352-screens/`), B-371 (Organization; screens in `plans/B-371-screens/`). Ready leftovers: B-442 (Help at the foot, needs sources).
