# STATE - live handoff

**Last finished:** the import redrawn (B-352 with B-245), 2026-11-14, In review. Before it: Core HR chapter 1 drawn and picked (D-126 to D-132).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 19b | Core HR, chapter 1: build Organization | B-371, B-420 | Drawing `plans/B-396-core-hr-1.html` (open it in a browser, or the [explorer](https://claude.ai/artifact/1wFHSxEfQB9aCELPcQMnwV)), picks in `plans/B-396-core-hr-1.answers.json`, D-130 to D-132: one chart with a People / Units switch, one header on every view, the selection panel with Invite (D-122), List with drag and drop, Plan (ghost move when empty, the line of months with a card per change), a manager's slider over their own team, every view on one dated history. |
| 20 | Core HR, chapter 2: drawings | B-374, B-380, B-384, B-385, B-386 | People and invitations, Roles and a role's page, Approvals, Changes and approvals, Change history. Explorer, then a build session. |
| 21 | Core HR, chapter 3: drawings | B-339, B-387, B-388, B-377, B-372, B-383 | Brand, Reports, Core HR's front page; polish of the person page, the Make a change panel and Team. Explorer, then a build session; B-396 closes when accepted. |

In review: B-352 (the import; screens in `plans/B-352-screens/`). Ready leftovers: B-442 (Help at the foot, needs sources).
