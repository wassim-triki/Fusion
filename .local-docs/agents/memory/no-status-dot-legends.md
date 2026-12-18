---
name: no-status-dot-legends
description: "No coloured dot before each status/count, no segmented strip with a dot key; say it in words"
metadata:
  type: feedback
---

At rehearsal 3.4 (2026-12-16) the user rejected the Year page's goals strip (green/amber/red segments with a "● 664 on track ● 54 at risk" key): "let's not overuse the dot UI, the thing with the dots and colors for each status... too AI sloppy".

**Why:** it is the stock generated-dashboard look and makes the reader decode colours for facts words say faster.

**How to apply:** state it as a sentence with the remaining counts beside it, colouring only the number that needs attention (`StateLine` in `year-page.tsx`). "Overuse": a lone dot with a real job (unread, live) can stay. Related: [[no-dot-joined-status-lines]], [[color-for-kinds-not-people]].
