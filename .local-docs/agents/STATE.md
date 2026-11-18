# STATE - live handoff

**Last finished:** 2026-11-18, B-510 the Home picks recorded (D-147 to D-151, plan `plans/B-510-home.md`) and This week redrawn ([week explorer](https://claude.ai/artifact/DDmkxJzKhQmsV4281rvChs), waiting on the user's pick). Before: B-510 the Home explorer published. Earlier: LOG.

## Active work

B-510 Home build (queue row 1), started 2026-11-18. A Today committed (band, one-line week, year lead, org corner). Next: B for HR (`home-line.tsx` drafted: the 30 days from `/corehr/me/around?days=30` plus change requests waiting, amber), then C for a manager (`home-people.tsx` drafted). `homeLayout()` in `fusion-home.tsx` picks the layout.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | B-510 Home, the whole build in one overnight session (user 2026-11-18: "I'm going to sleep, so this next session better do a big chunk"). Week pick already saved (`plans/B-510-week.answers.json`: C One line everywhere; an empty week uses B's line with the week's dots); first write it into D-151. Then run `plans/B-510-home.md` sessions 1, 2 and 3 back to back without stopping to ask: the frame and A, then B for HR, then C for a manager. One commit per layout so a cut session keeps what's done; update this row after each commit. Blocked on data or a product call: take the drawing's simplest honest version, put the question on the board, carry on. | B-510 | D-147 to D-151. Vitest on touched Home parts per layout; one cold shell build at the end (background); screens as Amira, Mouna, Leila, Hatem, Mariam on Carthage · Mid-year beside the drawings; In review with what to look at. Heavy jobs one at a time. |

In review: B-090 with B-521 (Help, Learn Fusion, Show me from Ask Fusion), B-518 (tours on every screen, Show me around, the empty Year), B-514 (the setup guide's tours and the company open, as Amira on Carthage · Fresh; screens `plans/B-514-screens/`), B-512 (the Goals tour as Leila and Hela), B-441 (Settings › Details, the Public holidays block), B-296 (Settings › Sign-in, Email domains). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
