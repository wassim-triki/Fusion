# STATE - live handoff

**Last finished:** 2026-11-18, B-533 Fusion's brand scope settled from the user's picks (`plans/B-332-scope.answers.json`). Before: every In review item closed (B-090 with its tours, B-441, B-296). Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | Fusion's brand: three directions, drawn | B-332 (B-533) | Scope settled 2026-11-18: `plans/B-332-scope.answers.json` over the [scope page](https://claude.ai/artifact/HEHYkumo52exacoQ5nYzMy) (`plans/B-332-scope.html`). Draw three directions as an explorer, all **warm and precise, blended** (three takes on the mix, Q4), on **EY's black, yellow and white as the colour baseline** (Q1, Q2; no EY logo or line). Each direction: the wordmark "Fusion" with one or two letters drawn (Latin only), a symbol with an idea clear at 16 px (still, no movement), lockups including one beside a company's logo, a palette with roles in light and dark, a display + text type pair each with an Arabic partner, a story and tagline, voice principles with do/don't pairs, one graphic device; shown on a sign-in, an email and a landing hero. "Fusion HR" only where a descriptor is needed (Q3). Labels, not paragraphs (memory `ui-decisions-shown-per-situation`); researched from outside, never from today's screens (memory `brand-from-outside`). Medium effort. |

In review: none. Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
