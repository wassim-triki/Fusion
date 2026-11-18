---
name: pnpm-add-walks-up
description: pnpm add in a scratch folder without package.json installs into the nearest parent project, ~/package.json included
metadata:
  type: feedback
---

`pnpm add <pkg>` in a scratch folder with no `package.json` walks up and adds the package to the nearest parent project; from the job tmp dir that was `C:\Users\wsmtr\package.json` (B-533, 2026-11-18). npm isn't on PATH in Git Bash.

**Why:** it silently edited the user's home project and rewrote its lockfile.
**How to apply:** write `{"name":"x","private":true}` into the scratch folder first, then `pnpm add`; for scripts outside the repo, pass `NODE_PATH` to the scratch `node_modules`.
