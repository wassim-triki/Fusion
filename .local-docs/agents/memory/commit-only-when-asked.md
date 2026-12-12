---
name: commit-only-when-asked
description: Since 2026-12-11, commit only when the user says so or something truly needs committing; overrides AGENTS.md's "commit a finished slice yourself" and "next … then commit".
metadata:
  type: feedback
---

User, 2026-12-11, after I committed a B-697 follow-up while they were still reviewing it: "why are you committing anyway?" then "for now we will commit only explicitly or when something needs to be committed".

**Why:** they review the work in the running app before it is committed; an unasked commit gets ahead of that review.

**How to apply:** finish the work, update the board files, report, and leave it uncommitted. Commit when the user asks, or when something truly needs a commit (e.g. a step that only works from a clean tree), and say why. "next" still runs the row end to end but stops before the commit. Overrides [[next-takes-top-row]]'s final commit and AGENTS.md's Git rule until the user lifts it.
