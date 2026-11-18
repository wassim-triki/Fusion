# STATE - live handoff

**Last finished:** 2026-11-18, B-533 Fusion's brand: three directions drawn as an [explorer](https://claude.ai/artifact/BbaE6sBNX5QRDHAtqWQQoJ) (`plans/B-332-brand-explorer.html`), In review for the picks. Before: the brand scope settled from the user's picks (`plans/B-332-scope.answers.json`). Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | Fusion's brand: the picked direction as files | B-332 (B-533) | Waits for the user's picks on the [explorer](https://claude.ai/artifact/BbaE6sBNX5QRDHAtqWQQoJ) (`plans/B-332-brand-explorer.html`, db doc `directions/main`). First read the doc (`ArtifactData get directions/main`) and snapshot it to `plans/B-332-brand-explorer.answers.json` (memory `artifacts-one-account`); on notes that ask for changes, redraw only those parts on the same page and stop. Once settled: the logo, symbol, lockups and app icons as SVG in the repo (the explorer's `LAYOUT` and `SYM` drawings, wordmark outlined from the font), colour and type as tokens for `@repo/ds`, and a brand page (scope B1 rung 2), then B-534 next. Medium effort. |

In review: B-533 (the brand explorer, waiting for picks). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
