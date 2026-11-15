# B-147 Fusion assistant: settled scope

Scope page: `B-147-scope.html` ([artifact](https://claude.ai/artifact/RtGnHHCh3JdgkbAQW96LpM)), answers in `B-147-scope.answers.json`. Settled 2026-11-15. The user kept every pick, pulled N9 back in and added three notes (below).

## What the user said
- "we are talking about a rag system right? cuz thats what i want." Yes. C1 now reads **hybrid retrieval** (below).
- Q2 (who gets it, everyone): "could be part of subscription model, parked for later discussion. for now tho its good." → B-499.
- Q3 (which hero first): "its the same feature no?" Yes: the two heroes are two moments of one assistant, built together. No lead hero.
- Pulled back N9: a connector for Claude or ChatGPT (MCP) over the same lookups.
- Feedback on the page itself: "too much text". The explorer should use fewer words.

## Scope (rungs)
K1 people and org 3 (past dates) · K2 numbers and lists 3 (opens in Reports) · K3 performance 2 (own + team) · K4 help with Fusion 1 (names and opens the screen) · D1 changes to people 3 (several people, each checked, one Confirm) · D2 performance actions 2 (drafted, sent on confirm) · D3 Describe it on the assistant's engine 1 · E1 where it opens 3 (panel, shortcut, knows the page) · E2 suggestions 2 (by role and page) · E3 conversations 1 (one, cleared on close) · T1 what it looked at 2 · E4 company controls 1 (one switch) · E5 languages 2 · N9 MCP connector: in.
Q1 "Ask Fusion" · Q2 everyone, each within their reach.
Not doing: N1 policies/handbook, N2 pay, N3 time off, N4 acting without confirm, N5 colleagues' modules, N6 Slack/Teams/email, N7 voice, N8 data health (B-171), N10 training on company data.

## Architecture calls
- **C1, revised: hybrid retrieval as the asker.** Facts and numbers through lookups (tool calls into Core HR and Performance through the gateway with the asker's sign-in), because vector search answers "how many" and "who reports to whom" badly. Free text (goal descriptions, updates, feedback, praise, 1:1 notes) also through semantic search: embeddings per tenant in PostgreSQL (pgvector), made by a local multilingual model so the text never leaves Fusion to be indexed, and every hit re-checked against the asker's access by the owning module before the model sees it. Still rejected: AI-written SQL (skips Reports' field rules). To verify in the build: pgvector on the native Windows PostgreSQL, the embedding model's size against the 13.9 GB machine.
- C2 its own Assistant service behind the gateway; modules add compact read lookups where a screen's endpoint is too big.
- C3 it never acts alone: drafts, a dry run through the module's own command, a Confirm; history marks "through the assistant".
- C4 Groq gpt-oss-120b with tool calls (today's transport is structured output only, no tool calls); the company AI switch; without AI it still finds people and pages.
- C5 only what the question's lookups returned leaves Fusion.
- C6 company text is data: lookups run as the asker and actions wait for a click, so injected text can't widen reach or act.

## Screens, round 1 (2026-11-15)
Explorer `B-147-explorer.html` ([artifact](https://claude.ai/artifact/MznSKygSJmtXYTphN8armb)), answers in `B-147-explorer.answers.json`.
- Picks: the panel **floats** over the page (changed from docked); people as **rows**; a number with **bars** and Open in Reports; a past date as a **timeline** (changed from the date chip); a change **drafted in the panel** with one Confirm; without AI the panel **still finds people and pages**.
- User: "both as a standalone floating product assistant … and also incorporated leanly and appropriately in search if needed". So: the floating window is the assistant; Ctrl K search gets a lean way in (a typed question offers to ask it), not a second assistant.
- User: "the specific ui/ux needs to be much cleaner, better, less AI slop and more of our design rules, and the friendliness and wow factors". The round-1 drawing was a quick mock on the old explorer frame (stock sparkle icon, chat bubbles, generic cards); the shapes stand, the craft doesn't.

## Next
Round 2: redraw the picked shapes at full craft, per `DESIGN.md` and `design/direction.md` (friendly, BambooHR/Upwork warmth, one wow moment), plus the lean search entry. Variants only where taste is still open. Then the build rows.
