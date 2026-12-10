---
name: no-dot-joined-status-lines
description: "Never write \"A · B\" status/meta lines (\"Fusion's words · not used yet\"); say one thing cleanly or show nothing"
metadata:
  node_type: memory
  type: feedback
  originSessionId: d5e185b0-ea56-4fe5-9933-df5c64d56eba
  modified: 2026-12-10T14:55:14.045Z
---

The user hates meta lines that glue fragments with a middle dot ("Fusion's words · not used yet", "Fusion's default scale · no review has used it yet"). B-691, 2026-12-10: "i keep telling you i hate that format, its so sloppy, and doesnt add anything that cant be done more cleanly". Rewording it didn't help; the fix was to drop the line.

**Why:** it reads as filler, two half-thoughts stapled together, and the facts usually belong elsewhere (the save bar already says what saving does to reviews).

**How to apply:** before adding a status line under a title or on a card, ask whether the screen needs it at all; default to nothing. If it does, use one plain fact or sentence, no " · " joins. Drawings (explorers) carrying such lines are not authority for them. Related: [[ui-no-explanatory-text]], [[vibecode-tells-tinted-hero-cards]].
