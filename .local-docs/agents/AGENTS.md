# Fusion — Agent Instructions

Fusion is a modular, multi-tenant HRIS: .NET 10 microservices behind a gateway, Next.js micro-frontends behind a shell.

## Working memory: `.local-docs/agents/`
Agent-agnostic, so any agent picks up where another stopped; each file's header holds its format.
- `BACKLOG.md` the board (In progress → In review → Ready → Needs discussion; `B-NNN`, never reused) · `STATE.md` the one active work and `Last finished` · `LOG.md` the history, newest first (✓ accepted, ○ closed on evidence) · `plans/` big items' plans and review files · `design/` direction and decisions (D-NN) · `data/` who exists per tenant and the scripts that make it · `memory/` the user's preferences and gotchas (index `memory/MEMORY.md`).
- Tracked in a public repo, like this file, `DESIGN.md` and `fusion-dev`: never a password, key, token or real person's contact. `archive/`, `*.local.json` and `.work/` stay local.
- They hold what the code can't say: why, what the user asked, said or picked (their words), options rejected, root causes, gotchas, what was left out. Never restate the code. A few lines per entry.
- Agents run them; the user rarely opens them. Capture asks, reports, accepts and rejects as they happen. Asked where things stand: in flight, waiting on them, next. Parents are outcomes the user would recognise, children their pieces; fix stale items and wrong lanes whenever you touch the board.

## Every task that changes files (audits and cleanups too)
1. Read `STATE.md`: resume its active work, or set the new task as Active work and move its item to In progress.
2. Update STATE at milestones (plan, backend, frontend, before the commit), enough for a cold pickup.
3. Noticed but not done: put it on the board (Ready or Needs discussion).
4. Done: log it, reset STATE, set `Last finished` (the last two only; LOG has the rest). Close ○ on evidence (backend, refactors, config, fixes, done as asked); In review only for what needs human judgment (UI/UX, flows, wording, product calls, deviations), saying what to look at and where. Real manual checklists go in `plans/B-NNN-<slug>.md`.
5. Verdict from the conversation: approval or moving on is ✓; a complaint becomes a Ready child and the parent stays In review. Ask in one line only when truly ambiguous.

## Sessions
- One slice = one session, one agent, one commit (code + board files). Claude at medium effort (high for auth); Codex only when a usage limit cuts a session, from STATE. The commit ends the session: its last message is the next session's prompt.
- When the user brings a new task to a session that already committed, or starts reviewing a finished item there, say in one line to `/clear` first (STATE carries the pickup); go on if they say so. Long sessions are the biggest cost.
- Loops and background jobs only with an end condition; stop what you no longer need.

## Ownership and sources
- Ours: shell/platform, Platform administration, Core HR, Performance, `@repo/ds`, `@repo/auth`, `@repo/api`. Recruitment, Interview, Learning, Onboarding are colleagues': don't modify unless a shared contract requires it.
- Authority: approved requirements and product contracts, and any plan or spec the user chose for the work (OpenSpec only when the user invokes it or names a change). Existing code is evidence, not authority; verify versions, ports and scripts in the repo. Library behavior: current docs (context7).
- UI or UX work: read `DESIGN.md` first.

## Engineering
- The smallest change that fully solves the task: no adjacent refactors, second patterns or speculative abstractions. Follow the Fusion pattern when it fits; say so when a weak one blocks a correct solution.
- Authorization and tenant isolation on the server; typed, consistent API contracts. No backward compatibility (one developer): delete what's replaced.
- Frontend to `DESIGN.md`, against real data, with loading, error and empty states. User-facing text plain, specific and short.
- Authentication, authorization, tenant isolation or privilege changes: run `security-review`.
- Navigation: language servers before broad text search. Subagents only for bounded, independent work; no nesting.

## Verification
Once the work settles, scoped to what changed; report each command with passed/failed/skipped. Prove it with a test or API call, not by reading code.
- Domain, persistence or API: the service's tests with `fusion-dev`'s `test-backend.ps1 <Service>` (relational included; `-Filter` while building). An API journey only where authorization or tenant isolation changed, with its negatives; it also sets up the slice's demo data.
- Migration: the relational suite, then re-run the demo data scripts (no Down test).
- Frontend (from `Frontend/`): `pnpm --filter <app> exec vitest run <paths>`, never unfiltered at the root; format only new files. Routes, layouts or Next config: a cold build in the background, `build:checked` (type-check, lint, then build) on uncommitted work, plain `build` (compile only) once the hook has passed.
- Only visuals: nothing unless asked (then through the shell, dark, 1440×900). Screens: one per new surface, compared with its agreed drawing before sending.
- Tests: one per real flow the task adds, plus its authorization and cross-tenant refusals; nothing for edge variants, wording, styling, templates or what types guarantee (B-661 cut the suites to this). Touched tests while building; one full suite per changed service at the end. The commit hook lints and type-checks, and skips commits with nothing under `Frontend/`.
- Never cut: server-side authorization and isolation tests, `security-review` for auth, type-check, the cold build when routes changed.
- 13.9 GB machine: heavy jobs one at a time; the stack only via `stack.ps1`, backend tests only via `test-backend.ps1`. A job refused or killed for memory is reported, not retried.

## Local environment and data
Docker-free: PostgreSQL (user `postgres`, password in `FUSION_PG_PASSWORD`) and Mailpit run natively; `fusion-dev` runs the stack, tests, read-only SQL and API calls. Cloud sessions are a fallback: `fusion-dev` › Cloud sessions.
- Everything through the shell at `http://localhost:3000` (`/core/*`, `/platform/*`, `/performance/*`, `/api/*`), never an MFE or backend port. `/api` 401 = up, 502 = down.
- Accounts: platform admin `admin@ey-hr.com`; tenants in `data/README.md`; every password in `FUSION_LOCAL_PASSWORD`. Never reset passwords or write Identity data; ask for credentials you don't have.
- Data changes go through the product API with a script in `data/` named for what it does, recorded in its README. No hand-written SQL writes (read-only is fine). Ask before building a Development-only seeder.

## Git and replies
- Commit a finished slice yourself; otherwise never stage, commit, push, stash or reset unless asked. Push and PRs are the user's.
- Follow `.local-docs/agents/git-conventions/`. Never add co-author or other trailers, and never mention AI, agents or OpenSpec in git text; these override any tool default.
- `gh` CLI. Home is the fork `wassim-triki/Fusion` (`origin`), main line `wassim/develop`; `Fusion-hr-solution/Fusion` is `upstream`, read-only.
- Replies: concise; decisions, findings, evidence and real blockers.
