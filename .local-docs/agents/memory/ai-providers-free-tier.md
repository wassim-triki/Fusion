---
name: ai-providers-free-tier
description: Ask Fusion runs free on Gemini first, Groq behind; Groq's free caps, Gemini's quirks, and how to compare providers before proposing one
metadata:
  type: project
---

Since B-824 (2026-12-22) Performance and Core HR use the same order through `SharedKernel/Ai/AiProviders.cs`; Groq also stops at 100 requests a day. Performance keeps answers in memory, so a restart asks again.

Ask Fusion's model is an ordered provider list (`Assistant:Ai:Providers` in the Assistant's appsettings): Gemini `gemini-3.5-flash-lite` (`GEMINI_API_KEY`, AI Studio, free, no card) first, then Groq `openai/gpt-oss-120b` (`GROQ_API_KEY`). Both are Windows user variables. A service started by `stack.ps1` from a shell that predates a new variable doesn't see it: set `$env:` in the same command before the restart.

**Why:** user 2026-11-16: "we wanna keep it free for the demo, yet illustrate that it could be used with paid model". Paid later is a key change on the same entries (B-500).

**How to apply:**
- Groq free: 8,000 tokens a minute and 200,000 a day per model, and only 4 chat models were left. One question costs 2–3 turns × ~2,300 tokens, so live journeys burn the day fast: keep live-model calls to the few that prove something, and none on demo day.
- Cerebras needs a card for API access ($5 credits). gpt-oss-20b is too weak as a fallback (breaks its reply).
- Gemini quirks: errors come wrapped in a list; Gemini 3 tool calls carry `extra_content.google.thought_signature`, which must go back on the next turn; `gemini-2.5-*` is closed to new keys; occasional 503 "high demand". Google doesn't send its daily cap in replies (AI Studio shows it).
- The user was annoyed at being walked through Groq fixes and then Cerebras before hearing of Gemini: when a provider limit bites, compare the free options with a live probe first, then propose one. Related: [[groq-gpt-oss-tool-calls]].
