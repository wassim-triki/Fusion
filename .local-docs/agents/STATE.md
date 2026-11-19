# STATE - live handoff

**Last finished:** 2026-11-19, B-542 company sign-in addresses, In review. Before: B-534 Fusion's brand on sign-in and the platform area, In review.

## Active work

None.

## Next

Session queue (the user opens a fresh session with "next"): it takes the first open row, deletes the row when committed, sets it as Active work and moves its items to In progress. Each row is one session, one agent, one commit (code + board), medium effort unless noted; the commit's last message is the next row's prompt. Free memory yourself when a job (the commit hook too) is refused: stop the frontend, run it, restart only when the next step needs it.

**Phase (user 2026-11-19):** finish the app first; then a local walkthrough confirms it (B-548); only then hosting (B-547 and everything under it). Don't queue hosting or hosting-prep work before B-548 is signed off.

**How the user wants this work done (2026-11-13):** fast but clean; bugs before redraws; a redraw is an explorer first (drawn variants, labels not paragraphs, the user picks), then a build session that ports it literally. Feel: warm and friendly like BambooHR and Upwork. Every action says what happens before the click and confirms after (memory `actions-say-what-happens`). Memories: `ui-decisions-shown-per-situation`, `redesigns-bold-not-tweaks`, `port-accepted-drawings-closely`, `liked-parts-stay-as-built`. D-95 holds everywhere.

| # | Session | Board items | Notes |
|---|---|---|---|
| 1 | Fusion's colours and type across the app, scoped; sign-in light or dark; another company's account on a company's address | B-545, B-537, B-541 | User 2026-11-19: "we can batch them together", then "[batch] up 541 too". B-545 first (small, auth: send the person to their own company's address; `security-review`). Then one explorer for B-537 and B-541: what Fusion's colours and type change on screens, from the app chrome (round 3 S3 c, graphite sidebar with the seam), and sign-in in light and dark; the user picks. |
| 2 | Build Fusion's colours, type and sign-in light/dark as picked | B-537, B-541 | Ports row 1's picks literally (`port-accepted-drawings-closely`). |
| 3 | Core HR and Performance emails open at the company's address | B-543 | Backend; how those services learn the company's slug is the open question. |
| 4 | The public landing page | B-535 | Solo (user 2026-11-19: "we can leave 535 to be solo"); built on the brand's assets. |
| 5 | Local walkthrough, the gate before hosting | B-548 | Every surface on the demo data, one step at a time; what it finds becomes rows before sign-off. |

In review: B-542 (company addresses; Look at on the board), B-534 (sign-in and platform; Look at on the board), B-538 (icons, link preview, email; Look at on the board). Left out of the hosting batch: B-053 (evidence storage; no provider chosen yet, Needs discussion). The Groq key was replaced 2026-11-15 (B-485); AI features run live again.
