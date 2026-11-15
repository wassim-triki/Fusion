# STATE - live handoff

**Last finished:** Core HR chapter 3 drawn and picked (B-339, B-387, B-388, B-377, B-372, B-383), 2026-11-15: D-141 to D-146 from `plans/B-396-core-hr-3.html`. Before it: Roles, Approvals and Change history built (accepted).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 21b | Core HR chapter 3, build 1: front page, Reports, Brand | B-388, B-387, B-339 | D-141 to D-143, ported from `plans/B-396-core-hr-3.html` (its Front page, Reports and Brand screens with the picks in `plans/B-396-core-hr-3.answers.json`). Brand's guide entry (B-340) stays as it is. One screen per surface, then In review. |
| 21c | Core HR chapter 3, build 2: person page, Make a change, Team | B-377, B-372, B-383 | D-144 to D-146, same explorer. Team's hero is today's code, polished only (D-146), not the drawing's hero. Approvals stay off for a new company (D-145). One screen per surface, then In review; B-396 closes when both builds are accepted. |

In review: B-352 (the import; screens in `plans/B-352-screens/`), B-371 (Organization; screens in `plans/B-371-screens/`). Ready leftovers: B-493 (icons mean one thing everywhere), B-442 (Help at the foot, needs sources).
