# Fusion — Agent Instructions

Fusion is a modular, multi-tenant HRIS: .NET 10 microservices behind a gateway, Next.js micro-frontends behind a shell.

## Start here
`.local-docs/agents/` is the project's working memory, kept agent-agnostic so any agent can pick up where another stopped. Formats live in each file's header.
- `BACKLOG.md`: the board of open work: In progress → In review → Ready → Needs discussion. Unique IDs (`B-NNN`, never reused).
- `STATE.md`: live handoff for the one piece of work in progress (goal, plan & progress, decisions, where it stands, open questions), plus `Last finished`. "None" when idle.
- `LOG.md`: the one history, newest first. Closed items leave the board and end here: ✓ accepted by the user, ○ closed on evidence.
- `plans/`: plans for big items and review files (`B-NNN-<slug>.md`); a closed item's file moves to `archive/`. Screens (`B-NNN-screens/`) live only while their item is In progress or In review. `fusion-dev`'s `prune-local-docs.ps1` applies both on every stack start.
- `design/`: standing design references beyond `DESIGN.md`: the tenant experience's direction and its accepted decisions (D-01–D-30).
- `data/`: demo and test data: who exists per tenant, and the scripts that create, change or clean it up.
- `memory/`: durable notes on the user's preferences, design doctrine and gotchas, indexed in `memory/MEMORY.md`; read the index at session start (Claude loads it as its auto-memory).

This folder, this file (`.local-docs/agents/AGENTS.md`; the root `AGENTS.md` and `CLAUDE.md` are local pointers to it), `DESIGN.md` and the `fusion-dev` skill are tracked in a public repo: never write a password, key, token or real person's contact into them. `archive/`, `*.local.json` and `.work/` stay local.

**What goes in these files: what the code can't say** (user, 2026-11-15). The code, its tests and git history already say what was built; never restate them (no feature tours, no field lists, no layouts). An entry names the code briefly (item, files, commit) and spends its words on context: why it was done, what the user asked, said or picked and their words, options weighed and rejected and why, root causes and evidence, gotchas, what was left out and why, what it unblocks or waits on. Same for BACKLOG and STATE: the outcome and its context, not a spec of the code. Keep entries compact: a few lines that would still help someone who can read every file but wasn't in the conversation.

Agents run this system; the user should rarely open these files and almost never edit them. Capture what the user asks for, reports, accepts or rejects as it happens. When a session starts or the user asks where things stand, brief them: in flight, waiting on them, next. Keep the hierarchy clean: a parent is an outcome the user would recognise, children are its concrete pieces; split, merge, reparent, reorder and retitle as the conversation moves (IDs never change), and fix stale items or wrong lanes whenever you touch the board.

For every task that changes files (audits, checks and cleanups included):
1. Read `STATE.md`. If it names active work, resume it. Otherwise take the task from the user or the board, set it as Active work, and move its item to In progress.
2. Keep `STATE.md` light but enough for a cold pickup: a few lines at each milestone (plan set, backend done, frontend done, before the commit) and when direction changes, not after every step. A session cut off by a usage limit is resumed from it, by Codex or a fresh session.
3. Anything you notice but don't do: add it to the board (Ready, or Needs discussion).
4. When the work is done, log it, reset `STATE.md` and set `Last finished`. Then:
   - **Close it** (○) when evidence settles it: backend-only work of any size, refactors, cleanups, config, small fixes, anything done exactly as asked.
   - **Send it to In review** only when it is noticeable and needs human judgment: UI/UX, flows, wording, product calls, documents for people, or a deviation from the request. Say what to look at and where, never "read the code"; real manual checklists go in `plans/B-NNN-<slug>.md`.
5. Read the verdict from the conversation: approval or moving on accepts it (✓); a complaint becomes a Ready child under the parent, which stays In review. Ask in one line only when the signal is truly ambiguous. A box the user ticks also accepts.

## Ownership and sources
- Ours: shell/platform foundation, Platform administration, Core HR, Performance, and shared `@repo/ds`, `@repo/auth`, `@repo/api`. Other contributors' (don't modify unless a shared contract requires it): Recruitment, Interview, Learning, Onboarding. The commit hook doesn't check theirs; B-192 checks them once.
- Product behavior: approved requirements and existing product contracts.
- Planned work: follow whatever plan or spec the user chose for it (an OpenSpec change, a plan from another workflow, …); its artifacts and their stated authorities win. Use OpenSpec (`openspec/`) only when the user invokes it or names an existing change; never start one on your own.
- UI or UX work: read `DESIGN.md` first.
- Existing code is evidence of what exists, not authority: don't contradict approved behavior because of it, and don't keep it just because it's there. Verify architecture facts (versions, packages, ports, scripts) in the repo rather than trusting older docs.
- Framework/library behavior: current official docs (context7 when version-sensitive).

## Engineering
Functionality and engineering quality come first, without over-engineering: build what the task needs, no more.
- Model the domain correctly; enforce authorization and tenant isolation on the server; keep API contracts typed and consistent.
- Make the smallest change that fully solves the task: no adjacent refactors, second patterns, speculative abstractions or premature generality.
- One developer, no outside clients or shared databases: no backward compatibility. When something replaces an endpoint, path or field, delete the old one; don't keep or guard it.
- Follow the established Fusion pattern when one fits. If a weak pattern blocks a correct solution, say so rather than copying it.
- Frontend work is held to the same bar: build it as well as you can per `DESIGN.md`, against real data, with loading, error and empty states working. Visual review happens on request, which is not a license for sloppy UI.
- User-facing text: plain, specific and short, with no AI-sounding phrasing (rules in `DESIGN.md`).
- Security-sensitive changes (authentication, authorization, tenant isolation, privilege boundaries): run the `security-review` skill.
- Navigation and diagnostics: the TypeScript and C# language servers (Claude: LSP plugins; Codex: `lsp_typescript` / `lsp_csharp`) before broad text search. Subagents only for bounded, independent work; no nesting.

## Verification
Run checks once the work settles, scoped to what changed and no more than proves it. Report the evidence: each command and its passed/failed/skipped counts. Don't claim something works from reading code when a test or API call can show it.

| You changed | Run |
|---|---|
| Domain, persistence or API behavior | the service's test project (relational suite included); an API journey only where authorization or tenant isolation changed |
| A migration | the relational suite (it migrates up). Schema only: no data carried across, no Down test; re-run the demo data scripts instead |
| An API contract | backend tests; the hook type-checks `@repo/api` and our apps |
| Frontend logic or components | that app's touched tests; the hook lints and type-checks |
| Routes, layouts or Next config | add a cold `build`: a warm dev server hides route-tree errors |
| Only visuals | nothing, unless the user asks for rendered QA (then always through the shell) |

- Tests: only the cases that prove the task's behavior, plus its authorization and cross-tenant negatives. Invalid input or wrong state only where the task adds that rule; nothing for styling, wiring or what the types already guarantee.
- Frontend (from `Frontend/`): `pnpm --filter <app> type-check|lint|test|build`; never unfiltered at the root. Format only the files you touched.
- Backend: the `fusion-dev` skill's `test-backend.ps1 <Service>` (sets the relational-test connection, avoids the running service's file lock, prints passed/failed/skipped); cloud: `test-backend.sh`.
- API journeys: through `http://localhost:3000/api/*` with the `fusion-dev` skill's `api.cjs` (sign-in, calls, Mailpit invites).

### Build speed and memory (user, 2026-10-27; leaner 2026-10-31, B-234; minimal 2026-11-01, B-243)
- **A slice is one session, one agent, one commit.** A fresh session per slice, Claude end to end at medium effort (high for auth work); Codex takes over only when a usage limit cuts a session, from `STATE.md`. The one commit holds the code and the board files (STATE, BACKLOG, LOG, memory); no separate docs commit. Run it in the background. The commit ends the session: its last message is the next session's prompt, and nothing more runs in it (the user clears or opens a fresh one).
- **Loops and background jobs:** none without a stated end condition; each stops itself once it has its answer. Stop sessions and jobs you no longer need.
- **While building:** only the touched tests (`pnpm --filter <app> exec vitest run <paths>`, `test-backend.ps1 -Filter`), not again after every small fix; type errors from the language servers. No scripts, harnesses or tools the task doesn't need.
- **Once, at the end:** one full backend suite per service changed and the touched apps' tests. The commit hook lints and type-checks our apps and packages. A cold build, in the background, only if routes, layouts or Next config changed. No other module's tests unless its code or a contract it reads changed.
- **Journeys:** only for authorization and tenant isolation, with their negatives; the same script sets up the slice's demo data.
- **Screens:** port the drawing literally the first time, then one screen per new surface (dark, 1440×900), compared with its agreed drawing by the agent before sending, so a review is one look, not rounds. Those are the only screens: none for small fixes, extra states or retakes. No reference-frame scripts; a review file only for a real manual checklist.
- **Never cut:** server-side authorization and tenant-isolation tests with their negatives, `security-review` for auth changes, type-check (the hook's, at the latest), and the cold build when routes changed.
- **Memory (13.9 GB machine):** heavy jobs one at a time. Start, restart or stop the stack only with `stack.ps1` (keep it running; our four apps by default, `-Apps core` for the shell with only the apps a slice touches, `-AllApps` for the rest) and run backend tests only with `test-backend.ps1`: they keep memory in check. A job refused by the memory check or killed for low memory is reported, not retried.

## Local environment and data
Docker-free: PostgreSQL (user `postgres`, password in `FUSION_PG_PASSWORD`) and Mailpit run natively. Use the `fusion-dev` skill to run the stack, backend tests, read-only SQL and API calls.
- **Cloud sessions** (Claude Code on the web; B-158): an occasional fallback when the PC isn't available; local is the normal flow. Code, backend tests and frontend checks only; the stack, journeys and screens stay local. First command `cloud-session.sh` (fusion-dev skill › Cloud sessions). Commit as usual, push the session's own branch and open a PR into `wassim/develop`; end with what's left for a local session, if anything (`claude --teleport` picks the session up).
- Everything goes through the shell at `http://localhost:3000` (`/core/*`, `/platform/*`, `/performance/*`, `/api/*`). Never open an MFE port or call a backend port directly: CoreHR and Performance refuse traffic that bypasses the gateway, and raw ports skip auth and the API proxy. `/api` 401 = service up; 502 = backend down.
- Accounts: platform admin `admin@ey-hr.com`; tenant accounts in `.local-docs/agents/data/README.md`; every local account's password is in `FUSION_LOCAL_PASSWORD`. Never reset passwords or write Identity data directly; ask for credentials you don't have.
- Data: create, change or clean up through the product API with a script in `.local-docs/agents/data/` named for what it does, recorded in its `README.md`. No hand-written SQL against application data (it bypasses domain rules and breaks on migrations); read-only SQL is fine. For states the API can't reach (past dates, closed cycles), ask before building a Development-only .NET seeder.

## Git and replies
- Never stage, commit, push, stash or reset unless the user explicitly asks.
- When asked to commit or open a PR, follow `.local-docs/agents/git-conventions/`. Never add co-author or other trailers, and never mention AI, agents or OpenSpec in git text; these override any tool default.
- GitHub: `gh` CLI. The project's home is the user's fork `wassim-triki/Fusion` (`origin`, `gh` default), main line `wassim/develop`. The internship org repo `Fusion-hr-solution/Fusion` is `upstream`: read-only, never pushed to unless the user asks.
- Replies: concise; decisions, findings, evidence and real blockers; no narration of routine steps.
