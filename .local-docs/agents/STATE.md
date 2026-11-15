# STATE - live handoff

**Last finished:** the person page design picked (B-494: the gallery kept, the rail variant removed) and even gaps (B-495, accepted), 2026-11-15. Before it: Core HR chapter 3, build 2: person page, Make a change and Team (B-377, B-372, B-383), 2026-11-15, accepted (chapter 3 done). Before it: build 1 (front page, Reports, Brand), accepted.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 22 | Bugs and leftovers | B-486, B-445, B-432 | Bugs before redraws. The import's 403s (find the call, stop it); why Identity's mail sender stalls until a restart; Calibration's raw sizes and radii under the design-role lint. Closes on evidence (○), no screens. |
| 23 | Icons mean one thing everywhere | B-493 | One pass over our apps: each icon one action or idea. Small visual change: In review with a short list of what changed, no screens unless asked. |
| 24 | Pick the next big feature | B-442, B-090, B-105/B-116 | A decision page, not code: Help at the foot (needs its sources), the product tour, or server text in the person's language. The user picks; the build gets its own rows. |

In review: B-352 (the import; screens in `plans/B-352-screens/`), B-371 (Organization; screens in `plans/B-371-screens/`). Waiting on the user: B-485 (replace the expired local Groq key; AI features run on rules until then).
