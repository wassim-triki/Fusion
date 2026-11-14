# STATE - live handoff

**Last finished:** B-484, the Reviews page before a round exists, as the Year's next step (2026-11-14); B-397 (Fusion-wide) closed with it. Before it: the overnight run (D-119 to D-124).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 18 | **Photos where the data names a person without an id** | B-483 | Server sends the employee id where a DTO names a person (Performance: update requests, Reviews' own/input/closed/not-acknowledged, the Year's next faces and waiting-on manager, a value's latest praise, the 1:1 start card; Shell: Home's company card, top bar search); the screen passes it to `PersonInitials`/`PersonFace` (B-382's lookup). Tests that the id reaches only who already sees the person. Medium effort. |
| 19 | Core HR, chapter 1: drawings | B-396: B-352, B-245, B-371, B-420 | An explorer for the import (What Fusion understood, Review, the done page as the wow, B-366's bug) and Organization as one surface on the People chart (List with drag and drop, Plan's empty state). The walk's notes on each item are the brief (`design/walkthrough-2026-11-09.md`). Then a build session from the picks. |
| 20 | Core HR, chapter 2: drawings | B-374, B-380, B-384, B-385, B-386 | People and invitations, Roles and a role's page, Approvals, Changes and approvals, Change history. Explorer, then a build session. |
| 21 | Core HR, chapter 3: drawings | B-339, B-387, B-388, B-377, B-372, B-383 | Brand, Reports, Core HR's front page; polish of the person page, the Make a change panel and Team. Explorer, then a build session; B-396 closes when accepted. |

In review: nothing. Ready leftovers: B-483 (photos where a DTO has no id), B-442 (Help at the foot, needs sources), B-478 (leavers during the year).
