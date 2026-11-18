---
name: next-build-checks-split
description: "Our apps' `next build` only compiles; `build:checked` runs type-check, lint, then build. Which to run when."
metadata:
  node_type: memory
  type: project
  originSessionId: 78a712fa-d377-4349-b5ac-83d0d4ebdcb2
  modified: 2026-11-18T10:52:11.953Z
---

2026-11-18: the shell's cold build was killed twice for memory (last night it crashed with 0xC0000142 in "Linting and checking validity of types", which I first misreported). User: "your change is fine, but what if we wanna build when we don't have a commit?" then "make sure it's noted for you so you don't miss it. And know exactly what to run in every situation."

Shell, core, performance and platform `next.config.ts`: `eslint.ignoreDuringBuilds`, `typescript.ignoreBuildErrors`, `experimental.cpus: 2`. Each app's `build:checked` = `type-check && lint && next build`.

**Why:** lint + type-check + compile + 8 page workers inside one `next build` peaked past the free RAM on the 13.9 GB machine; run in sequence they fit. The checks aren't lost: the commit hook and CI run them on their own.

**How to apply (from `Frontend/`, background, after `memory-check.ps1 -NeedGB 4`):**
- Routes, layouts or Next config changed, not committed yet: `pnpm --filter <app> build:checked`.
- Same, after the commit hook passed: `pnpm --filter <app> build`.
- Only checks: `pnpm --filter <app> type-check` / `lint`.
- A plain `build` passing is never evidence of types or lint.
- Colleague apps (interview, learning, recruitment, onboarding) unchanged: their `build` still checks.
Related: [[machine-memory-checks]], [[commit-hook-and-message-shape]].
