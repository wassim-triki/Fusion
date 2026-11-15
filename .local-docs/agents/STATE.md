# STATE - live handoff

**Last finished:** the person page design picked (B-494: the gallery kept, the rail variant removed) and even gaps (B-495, accepted), 2026-11-15. Before it: Core HR chapter 3, build 2: person page, Make a change and Team (B-377, B-372, B-383), 2026-11-15, accepted (chapter 3 done). Before it: build 1 (front page, Reports, Brand), accepted.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 22 | Bugs, leftovers and the icon pass, together (user, 2026-11-15) | B-486, B-445, B-432, B-493 | One session, one commit, in this order. (1) B-486: open the import (`/core/import`) with the browser's network log, find the call that answers 403 on every step (the shell or the page loads it), stop it at its source; no 403 left is the evidence. (2) B-445: Identity's mail sender stalled for hours on 2026-11-12 until a restart; read its sender and the outbox loop for a swallowed exception or a dead loop, fix the cause, add a test that the sender carries on after a failed send. (3) B-432: the raw text sizes and radii left in Performance's `components/calibration/` (the design-role lint lists them), on the type and radius roles. (4) B-493: list every icon our apps use with its meaning, fix any that means two things (the mail icon on a person's card reads "email them"), record the map in `DESIGN.md`. (1) to (3) close ○ on evidence; (4) goes to In review with the list of icons changed, no screens unless asked. Backend suite for Identity only. |
| 23 | Pick the next big feature | B-442, B-090, B-105/B-116 | A decision page, not code: Help at the foot (needs its sources), the product tour, or server text in the person's language. The user picks; the build gets its own rows. |

In review: B-352 (the import; screens in `plans/B-352-screens/`), B-371 (Organization; screens in `plans/B-371-screens/`). Waiting on the user: B-485 (replace the expired local Groq key; AI features run on rules until then).
