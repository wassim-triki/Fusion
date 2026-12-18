---
name: check-ui-rendered-before-handover
description: Every UI change is rendered and looked at briefly (Playwright screenshot) before it goes to the user; replaces "rendered QA only on request"
metadata:
  type: feedback
---

Before handing over any UI change, render it (the repo's Playwright, a screenshot of the changed state or two) and compare it with its drawing; fix what's off, then send. Brief is fine; skipping is not.

**Why:** 2026-12-14, B-738: I handed the company goal idea cards over unrendered; they were bunched at the top, missing the proposed owner and smaller than the drawing. User: "you should make efforts with rendering and checking even briefly to ensure quality".

**How to apply:** recipe in [[rendered-verification-playwright]]; keep it to the changed screens. Overrides the "on request only" line there and AGENTS.md's "Only visuals: nothing unless asked" for UI work. Related: [[self-critique-before-handover]], [[port-accepted-drawings-closely]].
