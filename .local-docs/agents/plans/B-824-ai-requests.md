# B-824 Where our modules ask an AI, and what it costs

2026-12-22. Free tiers count requests per day (Groq: 100 for `openai/gpt-oss-120b`), so this counts requests, not words.
"Shared" below: Gemini first (`GEMINI_API_KEY`), Groq behind (`GROQ_API_KEY`), through `SharedKernel/Ai/AiProviders.cs`.

| Use | What sets it off | Provider before | Requests before | Requests now |
|---|---|---|---|---|
| Goal ideas, Performance | the plan page opens while the plan is written | Groq only | 1 to 3 on every full page load, again in every tab; lost if the page was left early | 1 or 2 the first time, then 0 for 12 h |
| Goal coach, Performance | by itself, 1.2 s after a goal's form has a title (also when an existing goal is opened to edit), or its button | Groq only | 1 per opening, 1 per click | 1 per different draft, 0 for the same draft again |
| Goal coach warm-up | every start of Performance | Groq only | 1 per start | 0, removed |
| What sits beside each review question | the review page opens while it is written | Groq only | 1 on every full page load | 1, then 0 until the year or the questions change |
| Review draft | a click | Groq only | 1 | 1 |
| Competency expectations | a click | Groq only | 1 | 1 |
| Import, columns the rules can't read | a file is dropped | Groq only | 1 per sheet that has such columns | same |
| Import, job families | a file is dropped, or a column answer brings new titles | Groq only | 1 when titles have no family; asked again only if it failed | same |
| Change from a sentence, Core HR | a click | Groq only | 1 | 1 |
| Ask Fusion | a question is sent | already shared | 2 or 3 a question, 5 rounds at most | same |

One more request can follow a failure: a provider that is overloaded is asked again after a second, then the next one is asked.

Colleagues, not changed: Interview (question generator 1 per click; grading several per open answer) reads its own `Groq:ApiKey`, not `GROQ_API_KEY`, and isn't in our stack; it eats into the same 100 only if that key belongs to the same Groq account. Learning's quiz writer uses another provider. Recruitment and Onboarding ask no AI.

## Why the ideas are still there without a wait
They are asked for when the plan page opens, not when the goal writer does, and kept by Performance per person and per what they were drawn from: job, unit, the goals above, the 1:1 lines. Adding a goal doesn't ask again while three kept ideas are left. Leaving the page doesn't lose the request: it finishes and is kept. Kept in memory, so restarting Performance forgets them: before going on stage, open Yasmine's plan once after the last start.

## Seeing the count
`pwsh -File .agents/skills/fusion-dev/scripts/ai-requests.ps1 [-Day 2026-12-22]`: requests that day by provider, service, feature and outcome. Every backend writes a line per request to `.work/logs/ai-requests.tsv`, kept across restarts, and to its own log.

## A full demo run
About 10 to 15 requests, counted from the code and the demo map, not measured: import 1 to 3, a job change from a sentence 1, Yasmine's ideas 1 or 2, records beside the questions in her review and Karim's 2, review drafts 2 to 4, one Ask Fusion question 2 or 3.

## Checked live (2026-12-22, after the 11:59 restart)
One Ask Fusion question: 2 requests, both answered by Gemini, both counted. Sent straight to Gemini, the goal ideas request put the agreed goal first in 3 of 3 tries. On `planning-20`, through the app's API: her agreed goal first under Karim's, 3 milestones, 1 request, 4.2 s; asked again, the same ideas in 45 ms and no request. Not yet seen live: Groq taking over, and Core HR's import and job change on Gemini.
