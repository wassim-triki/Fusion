# STATE - live handoff

**Last finished:** Performance without the year in the top bar and Settings › Values as cards (queue row 15: B-435, B-430), 2026-11-13, In review. Before it: the explorer for them (row 14).

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 16 | Fusion-wide, the sweeps | B-397: B-347, B-382, B-375, B-394 | Evidence-settled, across our apps (shell, Core HR, Performance, `@repo/ds`): no AI tells (em dashes, dot-strung stat lines, fluffy words; tab titles first), a person's photo wherever they appear (about 40 of 45 avatar uses pass none), the facet filter's hover radius, optimistic updates where the walk saw lag (the org chart's move, invitations). Audit, fix, one commit. |
| 17 | Fusion-wide, the drawings | B-480, B-418, B-376, B-379, B-373, B-333 | An explorer: the top bar across Fusion (breadcrumbs for the whole app or none, where a module's context lives; B-480, the user's note on B-435), empty states (a family, per situation), loading shapes that match their page, sections' edges lined up, one panel for any entity's details (the Make a change panel's template), the invitation page. Variants, the user picks. Read the B-397 page (`plans/B-397-foundation.md`) first. |
| 18 | Fusion-wide, built from the picks | B-480, B-418, B-376, B-379, B-373, B-333 | Port the picks; may take two sessions (empty states and loading shapes are product-wide). B-397 closes when they're accepted. |
| 19 | Core HR, chapter 1: drawings | B-396: B-352, B-245, B-371, B-420 | An explorer for the import (What Fusion understood, Review, the done page as the wow, B-366's bug) and Organization as one surface on the People chart (List with drag and drop, Plan's empty state). The walk's notes on each item are the brief (`design/walkthrough-2026-11-09.md`). Then a build session from the picks. |
| 20 | Core HR, chapter 2: drawings | B-374, B-380, B-384, B-385, B-386 | People and invitations, Roles and a role's page, Approvals, Changes and approvals, Change history. Explorer, then a build session. |
| 21 | Core HR, chapter 3: drawings | B-339, B-387, B-388, B-377, B-372, B-383 | Brand, Reports, Core HR's front page; polish of the person page, the Make a change panel and Team. Explorer, then a build session; B-396 closes when accepted. |

In review: B-435 (no year in the top bar), B-430 (Values as cards), B-405 (the Year page's leftovers), B-465 (a count opens its people), B-406 (AI starters), B-448 (Insights' pickers), B-444 (carried goals). Ready leftovers: B-481 (an ended year's Goals offers adding), B-406 (units with no goal as outlines with Nudge), B-425 (the 1:1s list page), B-442 (Help at the foot, needs sources), B-478 (leavers during the year).
