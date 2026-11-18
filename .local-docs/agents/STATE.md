# STATE - live handoff

**Last finished:** 2026-11-18, B-533 Fusion's brand as files (D2 Two halves), In review: `brand/` (logo set, app icons, the seam, the brand page, the generator); [brand page](https://claude.ai/artifact/L7JuytuuiR36NTwF5qzLFq). Before: B-536 brand round 2 ✓, the user picked D2 ("we will go with d2").

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | The brand where Fusion speaks as itself | B-332 (B-534) | Uses `brand/` (B-533; rules on `brand/index.html`). Pieces: the favicon and app icons from `brand/icons/` (replace the shell's `src/app/icon.svg` and `favicon.ico` route, today an old FY mark), the sign-in and invitation pages, the email template, the platform area. Round 2's explorer drew sign-in on a phone, the plan-approved email, the link preview, a 404 and an empty screen (`pPhoneSignin`, `pNotif`, `pLink`, `p404`, `pEmpty` in `plans/B-332-brand-explorer.round2.html`); port those literally. The platform area and desktop sign-in weren't drawn: draw them first as an explorer (memory `ui-decisions-shown-per-situation`), then build. D2's tokens stay out (B-537): use the brand's colours locally where Fusion speaks as itself, the company's colour inside a company (C3). Medium effort. |

In review: B-533 (the brand page and files). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
