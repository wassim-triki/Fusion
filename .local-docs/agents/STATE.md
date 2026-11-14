# STATE - live handoff

**Last finished:** Core HR chapter 2 drawn (B-374, B-380, B-384, B-385, B-386), 2026-11-14: [explorer](https://claude.ai/artifact/59H7wzxzPJg2Nx827uLi5N), `plans/B-396-core-hr-2.html`; it waits for the user's picks. Before it: Organization's leftovers (B-488 to B-492), closed.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 20b | Core HR, chapter 2: build | B-374, B-380, B-384, B-385, B-386 | Only once the user has picked on the [explorer](https://claude.ai/artifact/59H7wzxzPJg2Nx827uLi5N) (db `picks/main`; the recommended pick is preselected on all six; People keeps today's cards and inviting is its own page, both decided with the user on 2026-11-14). First record the picks as decisions from D-133 and snapshot them to `plans/B-396-core-hr-2.answers.json`; then port the drawing literally, each screen's Decided list included. Likely two sessions: People and invitations with Changes and approvals, then Roles, Approvals and Change history. Giving a role to someone only invited touches authorization: server tests with negatives and `security-review`. |
| 21 | Core HR, chapter 3: drawings | B-339, B-387, B-388, B-377, B-372, B-383 | Brand, Reports, Core HR's front page; polish of the person page, the Make a change panel and Team. Explorer, then a build session; B-396 closes when accepted. |

In review: B-352 (the import; screens in `plans/B-352-screens/`), B-371 (Organization; screens in `plans/B-371-screens/`). Ready leftovers: B-442 (Help at the foot, needs sources).
