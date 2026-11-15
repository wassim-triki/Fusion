# STATE - live handoff

**Last finished:** Core HR chapter 3, build 2: person page, Make a change and Team (B-377, B-372, B-383), 2026-11-15, In review. Before it: build 1 (front page, Reports, Brand), accepted.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|

In review: B-495 (even vertical gaps; before/after in `plans/B-377-screens/`), B-494 (the person page's other design at `/people/{key}/rail`, a switch on both, to decide), B-377, B-372, B-383 (person page, Make a change, Team; screens in `plans/B-377-screens/`), B-352 (the import; screens in `plans/B-352-screens/`), B-371 (Organization; screens in `plans/B-371-screens/`). Ready leftovers: B-493 (icons mean one thing everywhere), B-442 (Help at the foot, needs sources).
