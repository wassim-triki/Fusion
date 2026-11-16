# Memory archive

Notes kept out of the always-loaded index. Read one when its area comes back.

## Replaced work
- Auth and invites (history): [surfaces](auth-invite-surface-redesign.md) · [unified](invite-surfaces-unified.md) · [administrators page](administrators-page-redesign.md) · [access activation](workforce-access-activation.md) · [shell/auth runtime](stabilize-shell-auth-mfe-runtime-archived.md)
- Workforce domain (history): [profile](worker-profile-consolidation.md) · [foundation](workforce-foundation-hardening.md) · [establishment 1](workforce-people-establishment-slice1.md) · [People rebuilt](people-experience-reengineering.md) · [temporal maintenance](temporal-workforce-maintenance.md)
- Imports (history): [AI UX](f4a-org-import-ai-ux.md) · [stages](org-import-stage-architecture.md) · [semantic help](org-import-semantic-assistance.md) · [review 1](org-import-review-phase1.md) · [on-ramp](import-onramp-unified.md) · [workforce](workforce-import-establishment-proposed.md) · [demo pass](workforce-import-demo-readiness-pass.md) · [audit](workforce-import-experience-audit.md) · [reconciliation](workforce-import-platform-reconciliation.md) · [org chart polish](org-chart-interaction-polish.md)
- Before the rework (history, replaced by B-390): [cycle & goals](perf-cycle-goals-proposed.md) · [chunk A](perf-cycle-goals-chunk-a.md) · [B/C/D](perf-cycle-goals-chunks-bcd.md) · [frontend pass](perf-frontend-reengineering-pass.md) · [org-objective publication](perf-org-objective-publication.md) · [scope authority](perf-org-objective-scope-authority.md) · [IA](performance-ia-overview-record.md) · [org goals](perf-org-goals-scoped-planning.md) · [composer](perf-org-composer-modal.md) · [setup](perf-cycle-setup-refactor.md) · [population](perf-cycle-setup-population-step.md) · [setup review](perf-cycle-setup-review-redesign.md) · [My Plan draft](perf-my-plan-populated-draft.md) · [execution](perf-my-plan-execution.md) · [reviewer plan](perf-reviewer-plan-surface.md) · [roster](perf-team-your-people.md) · [evaluation](performance-evaluation-execution-overhaul.md) · [audit](performance-audit-remediation-proposed.md)

## Feature notes (gotchas for these areas)
- [Reports engine](reports-engine.md) — B-189/B-190: one engine for Reports, exports and the front page; dated snapshots, viewer field policy.
- [Tenant record redesign](tenant-record-redesign.md) — `/platform/tenants/{id}` 4 tabs (B-120) + archival (B-099).
- [Home company and manager contracts](home-company-manager.md) — B-247/B-248: work week, self-only manager, first-week card.
- [Workforce invitation lifecycle](workforce-invitation-lifecycle.md) — B-235: lookup, row locking, credential rotation, cache refresh.
- [First person's imported start](first-person-import-start.md) — B-246: activation provenance, earlier-date offer.
- [People org chart](people-org-chart-proposal.md) — B-094 card design C, open roles B-128; own transform stage, not React Flow.
- [People changes redesign](people-changes-redesign.md) — B-139: change records + one panel; manager lookups key on employee.
- [Change requests dry run](change-requests-dry-run.md) — B-179: staged in a rolled-back tx; profile hooks above early returns.
- [First-principles rework](perf-first-principles-rework.md) — B-065: module rebuilt; agent owns domain/contracts/surfaces, user agrees add-ons and wow.
- [Target-state change](perf-target-state-change.md) — main specs = as-built baseline, not authority for reworked areas.
- [Design reference surfaces](perf-design-reference-surfaces.md) — extend approved surfaces; no bland row-list mockups.
- October slices (gotchas inside): [2a plan pages](perf-slice-2a-plan-pages.md) · [2b AI + alignment](perf-slice-2b-ai-alignment.md) (Groq strict schema) · [3 conversations](perf-slice-3-conversations.md) · [5 calibration](perf-slice-5-calibration.md) · [6 overview/team](perf-slice-6-overview-team-insights.md)

## Rules AGENTS.md now carries (the notes keep the user's words)
- [Local dev auth](local-dev-auth.md) — platform admin `admin@ey-hr.com` via shell :3000; ASK for tenant credentials.
- [Dont reset demo passwords](dont-reset-demo-passwords.md) — never rewrite identity hashes; try the known password, then ask.
- [fusion-dev skill](fusion-dev-skill.md) — stack, backend tests, read-only SQL, API helper.
- [Machine memory & checks](machine-memory-checks.md) — 13.9 GB RAM; one package at a time, vitest `--maxWorkers=2`; free memory yourself.
- [No screens for small changes](no-screens-for-small-changes.md) — minor fixes: tests + commit.
- [Dark, 1440×900 only](ds-dark-only-verification.md) — rendered QA and screenshots: dark, one laptop size.
- [Agent-run board](agent-run-board.md) — agents run `.local-docs/agents`; the user rarely touches it.
- [Board holds context, not code](board-holds-context-not-code.md) — LOG/STATE/BACKLOG say why and what the user said; never retell the code.
- [STATE for every task](state-for-every-task.md) — set Active work before the first edit, audits included.
- [Build speed mode](build-speed-mode.md) — one slice = one session, one agent, one commit; only proving tests; never cut authz/isolation tests.
- [Agent commits everything](agent-commits-everything.md) — commit finished work yourself, then hand over the next prompt; push/PR stay the user's.
- [Review gate](finished-is-not-accepted.md) — only taste work goes In review; the rest closes ○; verdict read from conversation.
