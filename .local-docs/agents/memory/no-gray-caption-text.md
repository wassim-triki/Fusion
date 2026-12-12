---
name: no-gray-caption-text
description: Never add small muted-gray secondary text (captions, sublines, hints, ranges) under labels or values
metadata:
  type: feedback
---

No small muted-gray text under labels, values or tiles: "after launch" captions, ranges like "1–2", hints, level numbers. Fold the meaning into the foreground line ("[14] days after launch") or drop it.

**Why:** user, 2026-12-11, on Settings › Reviews: "I've told you over and over, I fucking hate the little gray text you keep putting everywhere." Repeated complaint across surfaces.

**How to apply:** before shipping any surface, scan for `text-muted-foreground` + `type-meta` lines you added; each one needs a reason or goes. Pairs with [[ui-no-explanatory-text]] and [[no-dot-joined-status-lines]].
