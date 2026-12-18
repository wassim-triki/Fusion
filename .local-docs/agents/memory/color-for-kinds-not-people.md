---
name: color-for-kinds-not-people
description: Avatars neutral; colour marks the kind of information (praise, feedback, question, task, goal, 1:1)
metadata:
  type: feedback
---
Avatars stay neutral (no per-person hue); colour goes to kinds of information: praise amber, feedback violet, question teal, task green, goal blue, 1:1 pink. Tokens `--kind-*` and `KindMark` / `KIND_TEXT` in `@repo/ds/shell` (B-548, 2026-12-16).

**Why:** user: "an avatar is pretty obvious that it's about a person, whereas the actions and the texts are not"; the demo will use generated photos for most people anyway.

**How to apply:** a new surface showing praise, feedback, asks, tasks, goals or 1:1s uses `KindMark` / `KIND_TEXT`; never reintroduce identity hues on faces. See [[no-side-stripe-accents]].
