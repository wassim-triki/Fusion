# STATE - live handoff

**Last finished:** 2026-11-18, B-510 the Home picks recorded (D-147 to D-151, plan `plans/B-510-home.md`) and This week redrawn ([week explorer](https://claude.ai/artifact/DDmkxJzKhQmsV4281rvChs), waiting on the user's pick). Before: B-510 the Home explorer published. Earlier: LOG.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | B-510 Home build 1, the frame and A: read the week pick (`ArtifactData get week/main` on https://claude.ai/artifact/DDmkxJzKhQmsV4281rvChs; not found: ask for `/login`; no pick yet: ask in one line), save it to `plans/B-510-week.answers.json` and D-151; then build per `plans/B-510-home.md` session 1. | B-510 | Port A and This week from the drawings (D-147, D-148, D-151). Cold shell build. In review with screens as Amira, Leila, Hatem. |
| 2 | B-510 Home build 2, B for HR, per `plans/B-510-home.md` session 2. | B-510 | D-149. |
| 3 | B-510 Home build 3, C for a manager, per `plans/B-510-home.md` session 3. | B-510 | D-150. |

In review: B-090 with B-521 (Help, Learn Fusion, Show me from Ask Fusion), B-518 (tours on every screen, Show me around, the empty Year), B-514 (the setup guide's tours and the company open, as Amira on Carthage · Fresh; screens `plans/B-514-screens/`), B-512 (the Goals tour as Leila and Hela), B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
