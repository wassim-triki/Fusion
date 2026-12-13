---
name: self-critique-before-handover
description: A first build of an accepted drawing is judged on craft at first glance; run a hard visual self-critique and polish pass before handing it over
metadata:
  type: feedback
---

A UI build that works and matches an accepted explorer's structure can still be rejected on sight as "sloppy, vibe coded" (B-708 → B-709, 2026-12-12: "with one look at it, you could see like 90% of this should be polished. The premise is right"). Functional screens and passing tests are not done.

**Why:** the user judges the first screen they see; a working-but-rough build costs a whole extra round and trust.

**How to apply:** before handing a new surface over, look at its screens as a critic against DESIGN.md §9 (Do's and Don'ts + checklist) and the vibecode tells: wrapping names, uneven heights, misaligned connectors, rainbow/muddy fills, repeated signals, grey sublines, empty boxes, no motion on change. Fix what you find, then send. Say in the handoff what you'd still polish. Related: [[slop-means-research-real-ui]], [[vibecode-tells-tinted-hero-cards]], [[port-accepted-drawings-closely]].
