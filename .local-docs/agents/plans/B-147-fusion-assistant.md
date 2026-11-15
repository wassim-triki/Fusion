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

## Next
A screen explorer for this scope, fewer words than the scope page: the panel, an answer with people cards, a number opened in Reports, a past-date answer, a drafted multi-person change with its check and Confirm, the no-AI fallback. Then the build rows.
