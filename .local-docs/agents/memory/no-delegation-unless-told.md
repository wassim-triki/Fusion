---
name: no-delegation-unless-told
description: Never hand work to subagents or other models unless the user explicitly says to, for that task
metadata:
  type: feedback
---

User 2026-12-13: "do not delegate tasks unless told explicitly." This replaces the earlier delegate-builds-to-cheaper-models rule (Sonnet subagents building pieces under Opus review, B-723), which is withdrawn.

**Why:** the user's call after the delegated chapter builds; they want the work done in the session itself.

**How to apply:** build, fix and investigate inline. Use a subagent, Codex or another model only when the user explicitly asks for that task. A general approval to proceed is not permission. Related: [[one-thing-at-a-time]], [[minimize-eta-no-fluff]].
