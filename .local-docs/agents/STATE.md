# STATE - live handoff

**Last finished:** 2026-11-19, B-542 company sign-in addresses, In review. Before: B-534 Fusion's brand on sign-in and the platform area, In review.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | Fusion's colours and type across the app, scoped; and another company's account on a company's address | B-537, B-545 | User 2026-11-19: "we can batch them together". B-545 first (small, auth: send the person to their own company's address; `security-review`). Then B-537's scoping: what changes on screens, from the app chrome (round 3 S3 c, graphite sidebar with the seam), drawn as an explorer for the user to pick; the build is its own row after the pick. |
| 2 | Real SSO for the demo, proved locally | B-546 | Free Entra tenant with made-up users + 2–3 Gmail accounts; app registrations with `http://localhost:3000` return addresses; the user creates the accounts (credentials never in git), the session writes the checklist in `plans/B-546-*.md` and proves the sign-ins on Carthage. |
| 3 | Plan the hosting | B-547 | Options with free-tier cost for the shell, services, PostgreSQL, mail, domain + wildcard DNS/TLS; the user picks; no deploy in this row. |

In review: B-542 (company addresses; Look at on the board), B-534 (sign-in and platform; Look at on the board), B-538 (icons, link preview, email; Look at on the board). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
