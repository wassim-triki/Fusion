# STATE - live handoff

**Last finished:** the Performance stack (B-479), all built 2026-11-13; In review for the 1:1s list and the units with no goal. Before it: Performance without the year in the top bar (B-435, B-430).

## Active work

**B-397 overnight run** (row 16, unattended, started 2026-11-13). Brief: `plans/B-397-overnight.md`. Phases, a commit each:
1. Sweeps B-347, B-375, B-382, B-394. — *done, committed* (LOG entry "phase 1"; follow-up B-483).
2. Decisions D-119–D-124 in `design/decisions.md` + DESIGN.md rules. — *done, committed with 3a*
3. Builds: a top bar (*done*) · b empty states (*done*) · c loading (*done*) · d entity panel (*done*) · e invitation page (*done*) · f edges (*done*)
4. Close (*next*) · c loading · d entity panel · e invitation page · f edges.
4. Close: suites (Core HR, Performance full), cold builds, screens, board, LOG summary.

Where it stands: phase 1 committed (44042945); decisions written; 3a–3f committed; screens in `plans/B-397-screens/` (script: scratchpad `screens.cjs`, theme forced dark via localStorage). Next 4: full Core HR + Performance suites, cold builds of core, performance, shell (one at a time), board In review, LOG morning summary, STATE reset. Frontend stopped; backends up.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted (row 16 is one unattended session with a commit per phase); the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 16 | **Fusion-wide, the whole stack overnight** (unattended) | B-397: B-347, B-375, B-382, B-394, B-480, B-418, B-376, B-379, B-373, B-333 | Run `plans/B-397-overnight.md` end to end without asking: sweeps, then decide each taste item yourself (D-119 onwards, recorded with reasons, "agent's call overnight, to review"), build, screen, In review. A commit per phase (the user's call for this run), frontend stopped before each commit, never push. Effort high. If cut off, the next session resumes from Active work below and this row. |
| 19 | Core HR, chapter 1: drawings | B-396: B-352, B-245, B-371, B-420 | An explorer for the import (What Fusion understood, Review, the done page as the wow, B-366's bug) and Organization as one surface on the People chart (List with drag and drop, Plan's empty state). The walk's notes on each item are the brief (`design/walkthrough-2026-11-09.md`). Then a build session from the picks. |
| 20 | Core HR, chapter 2: drawings | B-374, B-380, B-384, B-385, B-386 | People and invitations, Roles and a role's page, Approvals, Changes and approvals, Change history. Explorer, then a build session. |
| 21 | Core HR, chapter 3: drawings | B-339, B-387, B-388, B-377, B-372, B-383 | Brand, Reports, Core HR's front page; polish of the person page, the Make a change panel and Team. Explorer, then a build session; B-396 closes when accepted. |

In review: B-479 (waits on B-482, the 1:1s list's right column, Ready). Ready leftovers: B-442 (Help at the foot, needs sources), B-478 (leavers during the year).
