---
name: groq-gpt-oss-tool-calls
description: gpt-oss-120b on Groq often writes its final tool call as text or as a made-up tool; read failed_generation instead of retrying
metadata:
  type: project
---

With many tools in the prompt (Ask Fusion, B-147: eleven), gpt-oss on Groq regularly ends a turn by writing the reply's JSON as plain text or as `{"name": "response", "arguments": {...}}`, and Groq refuses it with 400 `tool_use_failed`. A retry with `tool_choice: auto` failed the same way. The refused body's `error.failed_generation` holds the intended reply: `GroqToolChat.Recovered` reads it (validated like any reply) or uses plain words. A third shape seen 2026-11-16 (B-502): `{"name": "response", "arguments": <bare words>` (not JSON at all); read as plain words.

**Why:** found live 2026-11-16; build 1's schema/retry fix stopped working once two draft tools were added.

**How to apply:** when a Groq tool loop fails with `tool_use_failed`, log `failed_generation` once (temporarily, in a gitignored file sink) before guessing. Free tier also rate-limits after one or two questions a minute (B-500). Related: [[perf-slice-2b-ai-alignment]].
