---
name: no-delegation-unless-told
description: "No Codex and no subagents until the user explicitly says to delegate (2026-12-22); Claude codes itself"
metadata:
  node_type: memory
  type: feedback
  originSessionId: b47dbc92-c7c2-4c8f-80d4-1d73d82688ce
  modified: 2026-12-21T10:06:13.582Z
---

**Current rule, user 2026-12-22:** "codex is out of the picture for now until i say explicitly to deligate to it". Claude writes the code itself, light review and checks as below. The Codex setup that follows applies only once the user says to delegate again.

User 2026-12-21: "Can we actually do heavy coding and heavy shit that would tank my usage? Can we actually delegate those to Codex [Sol] 6.2 on Medium?" This updates the 2026-12-13 rule ("do not delegate tasks unless told explicitly").

**Why:** Claude usage runs out mid-task (the B-811 build was cut by the 5-hour limit); Codex carries the heavy edits.

**How to apply:** big rewrites, multi-file builds and build-fix loops go to the `codex-do` skill with `-Model gpt-6.2-sol -Effort medium -Root "C:\Code\EY\Fusion"`. Claude keeps the plan, the brief and a light review: user 2026-12-21, "Don't spend too much on reviewing and diff checking… I'll do the visual stuff. You make sure there are no obvious bugs." So: type-check, tests, lint, a skim for obvious bugs; no screenshot comparisons. Small edits stay inline. Claude subagents and other models still only when asked. Related: [[one-thing-at-a-time]], [[minimize-eta-no-fluff]].
