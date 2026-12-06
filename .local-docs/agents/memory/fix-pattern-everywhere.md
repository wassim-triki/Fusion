---
name: fix-pattern-everywhere
description: "A UI fix the user asks for on one control applies to every control of that kind, without being told again"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 9034060e-e865-4a1c-b187-5976b4a0d425
  modified: 2026-12-04T12:25:37.736Z
---

When the user asks for a behaviour on one control (e.g. a spinner in a search box while results load), apply it to every control of that kind across Fusion in the same change, at the shared component when there is one (DS `SearchMark`, `DataTableSearch`), not only the instance named.

**Why:** 2026-12-04, rehearsal: after the spinner went into four server searches, People's table/card search still sat still: "i dont have to explicitly tell you to do it for every similar search field".

**How to apply:** before closing a UI fix, grep for siblings (same component, same pattern) and either fix them or say in one line why they differ. Related: [[actions-say-what-happens]], [[polish-includes-uiux-and-refactor]].
