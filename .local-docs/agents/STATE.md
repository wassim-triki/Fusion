# STATE - live handoff

**Last finished:** Core HR chapter 1 drawn (B-352, B-371 explorer), 2026-11-14, waiting on the user's picks. Before it: B-478, leavers during the year (D-125).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 19 | Core HR, chapter 1: build | B-396: B-352, B-245, B-371, B-420 | Drawn 2026-11-14: `plans/B-396-core-hr-1.html`, [explorer](https://claude.ai/artifact/1wFHSxEfQB9aCELPcQMnwV), picks in its db at `picks/main` (seven questions, the recommended one preselected; each screen's Decided list is settled without asking). First: read the picks and the note (`ArtifactData get`), save them as `plans/B-396-core-hr-1.answers.json`, record the decisions in `design/decisions.md`. If the doc doesn't exist the user hasn't picked: ask once whether the recommended picks stand. Then build, porting the drawing literally; likely two sessions (the import with B-245 and B-366's proof; Organization with B-420), so split the row if the first fills a session. |
| 20 | Core HR, chapter 2: drawings | B-374, B-380, B-384, B-385, B-386 | People and invitations, Roles and a role's page, Approvals, Changes and approvals, Change history. Explorer, then a build session. |
| 21 | Core HR, chapter 3: drawings | B-339, B-387, B-388, B-377, B-372, B-383 | Brand, Reports, Core HR's front page; polish of the person page, the Make a change panel and Team. Explorer, then a build session; B-396 closes when accepted. |

In review: nothing. Waiting on the user: the picks in chapter 1's explorer (row 19). Ready leftovers: B-442 (Help at the foot, needs sources).
