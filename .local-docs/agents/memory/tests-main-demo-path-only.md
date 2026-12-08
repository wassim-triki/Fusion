---
name: tests-main-demo-path-only
description: Frontend/feature tests cover only the main demo path; no extra edge-case tests or repeated runs.
metadata:
  node_type: memory
  type: feedback
  originSessionId: bb993b96-0be7-4c40-aa3a-a780713a3c24
  modified: 2026-11-29T11:39:38.645Z
---

Write and run tests only for the main demo path of a slice: one case per real flow the demo walks. No extra edge-case tests (resets, validation blocks, small branches), no re-running suites beyond what proves the change. Server-side authorization and tenant-isolation tests stay (AGENTS.md "never cut").

**Why:** User, 2026-11-29, mid-B-590: "plaese stop excessivly tessint gif you are, we dont need nothing beyond the main demo path cases".

User 2026-12-08: "i wanna gut that shit, so we only actual needed tests remain" — the existing suites were cut to the same rule (B-661, moderate: every refusal and cross-tenant check kept).

**How to apply:** one test for the slice's main flow, then type-check and let the commit hook do the rest. Related: [[minimize-eta-no-fluff]], [[next-takes-top-row]].
