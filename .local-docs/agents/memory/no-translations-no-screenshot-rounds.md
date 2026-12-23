---
name: no-translations-no-screenshot-rounds
description: Since 2026-12-21: new UI words in English only (no fr/ar), and no screenshot rounds (no dark+light passes) unless asked
metadata:
  type: feedback
---

New wording goes into the English catalogue only; don't add French or Arabic. Don't run screenshot passes (especially dark and light) before handover; type-check, lint and the touched tests are enough.

**Why:** 2026-12-21, B-800, mid-session. User: "stop translating these", then "Doing too much, man. Why these screenshotting and why on dark and light… Just get the shit done… It's not that deep."

**How to apply:** overrides [[check-ui-rendered-before-handover]] and [[i18n-speed-mode]]: render only when the user asks or when a layout bug can't be judged from code. Related: [[minimize-eta-no-fluff]].

**Later the same day (demo walk):** "stop testing so much, stop linting so much, stop translating so much, do only what is crucial". While walking the demo, a UI change gets the type-check only; tests and lint wait for the pre-commit checks.
