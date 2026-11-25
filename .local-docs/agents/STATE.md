# STATE - live handoff

**Last finished:** 2026-11-26, B-563 a company's page from the explorer (In review). Before: B-562 opening a company from the explorer (In review).

## Active work

B-548, the demo run, discussed step by step with the user. One file holds it all: `plans/B-548-demo-run.md` (read its §1 Status first).

B-556 (Platform rethought): scope picked and all three screens accepted 2026-11-24 ([explorer](https://claude.ai/artifact/6My91SFYoy9omkk2qmKLn8), `plans/B-556-platform-explorer.html` is the drawing to port, `plans/B-556-platform-explorer.answers.json` the verdict). Build planned 2026-11-24 in five slices (`plans/B-556-platform-build.md`, queue rows 3–7); B-559 (slice 1) done 2026-11-24. B-560 (slice 2) and B-561 (slice 3, In review) done 2026-11-25; B-562 (slice 4, In review) done 2026-11-25. B-563 (slice 5, In review) done 2026-11-26: the build is complete; B-557 seeds the roster next. Act 1 of the rehearsal waits on it; B-557 seeds its roster before the demo. Fusion's own team (I1) comes after the demo.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**Phase (user 2026-11-19):** finish the app first; then a local walkthrough confirms it (B-548); only then hosting (B-547 and everything under it). Don't queue hosting or hosting-prep work before B-548 is signed off.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 7 | Platform's demo roster | B-557 | Several companies at every stage with weeks of sign-ins and module use; history can't be backdated through the API, so ask before any Development-only seeder. |
| 8 | Local walkthrough, the gate before hosting | B-548 | Every surface on the demo data, one step at a time; what it finds becomes rows before sign-off. |

In review: B-563 (a company's page; Look at on the board), B-562 (opening a company; Look at on the board), B-561 (Platform's sidebar and Home; Look at on the board), B-553 (the 1:1s right column; Look at on the board), B-552 (the old tagline retired; Look at on the board), B-535 (the landing page; Look at on the board), B-537 and B-541 (colours and sign-in; Look at on the board), B-542 (company addresses; Look at on the board), B-534 (sign-in and platform; Look at on the board), B-538 (icons, link preview, email; Look at on the board). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
