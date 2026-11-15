# STATE - live handoff

**Last finished:** row 24, 2026-11-15: sign-on domains proved by DNS (B-296), In review for its Settings wording; re-checking proved domains boarded (B-498). Before it: row 23, the Gateway's log, forwarded addresses, a leaver's calendar feed and the company's country.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 25 | Before hosting: scale | B-421, B-255 | Measure the shell's `/api` proxy in a cold production build (background, one heavy job) and fix it only if it's the shell's cost; Reports filter values searched on the server within the viewer's scope. |
| 26 | Pick the next big feature | B-442, B-090, B-105/B-116 | A decision page, not code: Help at the foot (needs its sources), the product tour, or server text in the person's language. The user picks; the build gets its own rows. |

In review: B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). Waiting on the user: B-485 (replace the expired local Groq key; AI features run on rules until then).
