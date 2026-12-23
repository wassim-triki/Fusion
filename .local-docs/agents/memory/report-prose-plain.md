---
name: report-prose-plain
description: "PFE report prose must read as plain explanation a non-engineer follows; no slogan headings, contrasts or metaphors"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 795f8482-71f1-479e-ba24-4e4923325af7
  modified: 2026-11-22T13:23:37.030Z
---

Report prose (and samples shown to the user) must be plain explanation: the problem in HR terms, what we did, one concrete example (dates, names from demo data), what it costs. A sample with a slogan heading ("History is a row, not a column"), a "the price is" metaphor and abstract wording was rejected as AI slop and "unintelligible to a normal person" (2026-11-22).

**Why:** `rapport/style.md` already bans "not X but Y" contrasts and abstraction; the user treats any such sentence as breaking an agreed rule.
**How to apply:** before showing or writing report text, check each sentence against style.md's "Clear, not slop" list; no aphoristic or contrast headings, no figurative cost/price wording, explain mechanisms with a dated example. The same rule covers every word inside a diagram and its caption: a note states a fact (a value, a condition, a step), never a takeaway. When the user rejects the wording, reword it and keep the information; deleting it was "the baby with the bathwater" (2026-12-22). Rejected 2026-12-22 as "vibe coded slop": "The company comes from the token, never from what the user typed", "The role decides how much is sent back". Related: [[pfe-report]], [[presentation-diagrams]].
