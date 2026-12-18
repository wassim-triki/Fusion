---
name: built-is-not-trusted
description: "Never label an existing feature \"built, only needs rehearsing\"; judge every built piece from first principles for the product and the demo story"
metadata:
  node_type: memory
  type: feedback
  originSessionId: d360bf59-d64f-4ce4-8b7a-68fc558ec574
  modified: 2026-12-13T00:04:53.057Z
---

User 2026-12-13 (B-717 product map): "We cannot assume that what's been built before makes sense for the product as it should be and for the story we're demoing ... that it only needs to be rehearsed as is." Everything after the rehearsed part is taken with a grain of salt: is it needed, is it the right shape, is it wired in correctly (data, notifications, handoffs between people), is it displayed correctly — checked in the running app, not from code.

**Why:** "built, not rehearsed" made old work look done-but-unpolished and led to wasted discussion on polishing things that should have been rethought or cut.

**How to apply:** in audits and maps, no "built" status as a pass; give each feature a verdict on those four questions with evidence from walking the demo copies. Also list what should exist and doesn't. Related: [[slop-means-research-real-ui]], [[redesigns-bold-not-tweaks]], [[engineering-first-agent-workflow]].

Repeat 2026-12-15 (3.3 Feedback, B-759), user angry: "see again and again and again what makes me angry". I found the feedback request was coupled to a goal and explained it as fine ("optional context") because the plan already used it, instead of asking whether the coupling was right. Rule: when the code contradicts what I said or what the plan assumed, first judge the design from first principles and say if it's wrong; never argue backwards from what's built or planned.
