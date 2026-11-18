# STATE - live handoff

**Last finished:** 2026-11-18, B-540 Fusion's brand round 3 explorer (desktop sign-in, the platform area, the 404 and an empty page inside a company), In review for the picks. Before: B-538 Fusion's brand where it shows without a pick, In review.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | Build the brand where Fusion speaks as itself | B-534 | Waits on the picks in B-540's [explorer](https://claude.ai/artifact/PcnzYTPVNSG7pefuDYVkqX) (db doc `round3/main`; snapshot it to `plans/B-534-brand-explorer.answers.json`). Port the picked screens literally (memory `port-accepted-drawings-closely`) with round 2's phone sign-in (`pPhoneSignin` in `plans/B-332-brand-explorer.round2.html`); assets from `brand/`. Sign-in lives in `@repo/auth` (`signin-page.tsx`, the frame at its foot), the platform chrome in `apps/platform/src/shell/`. D2's tokens stay out (B-537). Medium effort. |

In review: B-540 (round 3 picks), B-538 (icons, link preview, email; Look at on the board). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
