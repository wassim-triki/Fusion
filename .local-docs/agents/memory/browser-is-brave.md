---
name: browser-is-brave
description: "Open pages in Brave, never Edge; tell delegated agents (Codex) the same in their brief"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 019c739b-d553-4c81-8fc6-774abb2bc6a8
  modified: 2026-11-28T19:31:49.191Z
---

Open anything in a browser with Brave, not Edge (the Windows default may be Edge). Applies to Codex and other workers too: put it in their brief.

**Why:** user 2026-11-28, while Codex drew the B-577 email explorer: "if hes trying to open somthing in edge, tell him to do so in brave".

**How to apply:** when a check needs a browser, launch Brave explicitly by its executable instead of `start <file>`; add "use Brave, not Edge" to any codex-do brief that opens a page.
