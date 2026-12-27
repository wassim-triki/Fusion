# Fusion HR Platform — Project Memory

## Project & environment
- [Project overview](project-overview.md) — EY Tunisia HRIS; user owns Core HR + Performance; colleagues own the other modules.
- [OpenSpec CLI](openspec-cli.md) — not in use since 2026-11-18; skills archived in `archive/openspec-skills/`.
- [EF migration while running](ef-migration-while-running.md) — `UseArtifactsOutput`/`ArtifactsPath` + restore, then `dotnet ef migrations add` (B-202).
- [Next dev/build output split](next-dev-build-output-split.md) — dev → `.next-dev`, build → `.next`.
- [Build vs build:checked](next-build-checks-split.md) — our apps' `build` only compiles; `build:checked` before a commit, `build` after.
- [Browser is Brave](browser-is-brave.md) — open pages in Brave, never Edge; say so in Codex briefs.
- [Rendered verification via Playwright](rendered-verification-playwright.md) — repo Playwright, hydration-tolerant sign-in.
- [Render UI before handover](check-ui-rendered-before-handover.md) — superseded by the next line since 2026-12-21.
- [No translations, no screenshot rounds](no-translations-no-screenshot-rounds.md) — English words only; no dark+light screenshot passes unless asked.
- [Report and jury diagrams](presentation-diagrams.md) — B-825: `refrences and academic stuff/diagrams/`, D2 + `render.sh`; from the code, never from the November draft.
- [Audit/history deferred](audit-history-deferred.md) — change-history UI waits for a unified Perf+Core audit.
- [Artifacts: one account](artifacts-one-account.md) — on "not found" ask for `/login`; snapshot answers to `plans/*.answers.json`.
- [Cloud sessions, fallback](cloud-sessions-partial.md) — local is normal (B-158); fork `wassim-triki/Fusion` is `origin`, org repo read-only `upstream`.

- [pnpm add walks up](pnpm-add-walks-up.md) — a scratch folder needs its own package.json first, or ~/package.json gets the package.

## Design system & doctrine
- [Radius role system](radius-role-system.md) — radii are roles (surface 28 / control 18 / …), lint-guarded.
- [Surface tone ladder](surface-tone-ladder.md) — canvas → `bg-section` → `bg-card` → `bg-inlay`; no translucent fills at rest.
- [Document + sidebar layout](layout-document-sidebar.md) — frame objects not columns; unframed sticky sidebar; actions in header.
- [Friendly, not enterprise](design-friendly-not-enterprise.md) — BambooHR-like warmth; read `design/direction.md` first; style frame before big generations.
- [Person pages: lively](person-pages-lively-not-document.md) — band grammar (big photo, glance row, tabs in band, left rail), B-166.
- [Layout from first principles](layout-from-first-principles.md) — pick the layout for the screen's job; a sidebar isn't mandatory.
- [Data table kit](data-table-kit.md) — `@repo/ds/data-table` on TanStack v9.
- [Icon set: Hugeicons](icon-set-hugeicons.md) — via `src/lib/icons.tsx` adapters (lint-guarded).
- [No edge-stripe accents](no-side-stripe-accents.md) — never a coloured border/bar on any side of a card; user hates it (B-083, B-709).
- [One thing at a time](one-thing-at-a-time.md) — no batches of explorers; one with full effort, built on what's accepted.
- [Self-critique before handover](self-critique-before-handover.md) — working ≠ done; polish pass on the screens before sending (B-709).
- [Refine the liked version](vibecode-tells-tinted-hero-cards.md) — "could be nicer" = polish, not redraw; steppers and tinted hero cards read vibe-coded.
- [Slop means research real UI](slop-means-research-real-ui.md) — after "AI slop", study shipped products for that moment, then one real idea.
- [Landing page taste](landing-page-taste.md) — never the demo company, people or story on the public page; real screens; Granola liked, simpler.
- [Beyond primitives](bespoke-ui-beyond-primitives.md) — crafted UI for specific moments; front pages: wow first, offer variants.
- [Anti-vibecode governance](design-governance-antivibecode.md) — DESIGN.md §33 tells→rules, §34 test.
- [DS preset provenance](ds-preset-provenance.md) — shadcn preset b6GMQMg3l; 5 deliberate overrides.
- [Groq gpt-oss tool calls](groq-gpt-oss-tool-calls.md) — replies written as text or a fake tool; read `failed_generation`.
- [AI providers, free tier](ai-providers-free-tier.md) — Ask Fusion: Gemini first, Groq behind; free caps and Gemini quirks; probe options before proposing.
- [No useEffectEvent under Next 15.5](next-bundled-react-no-useeffectevent.md) — type-check passes, page crashes; use a ref.
- [replaceState(null) for Next](next-replacestate-null-state.md) — a state carrying `__NA` skips the useSearchParams sync (B-419).
- [DS Spinner animation](ds-spinner-animation.md) — custom keyframes tree-shaken in TW4 prod; use `animate-spin`.
- [@repo/ui consolidation](repo-ui-consolidation.md) — our apps on `@repo/ds`; interns' modules still on `@repo/ui`.
- [Loading architecture](loading-architecture.md) — B-280 pending contract and stable Home frame; hydration guards kept.
- [Roles model](roles-model.md) — B-177: areas over profiles, holders by rule from Core HR, chosen = user ids.
- [Section titles inside sections](section-titles-inside-sections.md) — title + actions in the container; fields darker than surface; DS pickers only.
- [Failure pages](page-failure-family.md) — `PageFailure` (`@repo/auth`) picks, `PageState` (DS) draws; no hooks in `page-states.tsx`.
- [Permission-gate: hide, don't deny](permission-gate-hide-not-deny.md) — hide inaccessible nav and actions.
- [Colour for kinds, not people](color-for-kinds-not-people.md) — neutral avatars; `KindMark` hues for praise, feedback, question, task, goal, 1:1.

## ASP.NET gotchas
- [Record validation attributes](aspnet-record-validation-attributes.md) — `[property: MaxLength]` on a request record 500s; use parameter targets.
- [Dictionary query binding](aspnet-dictionary-query-binding.md) — `[FromQuery] Dictionary` swallows every key; parse `fields[...]` by hand.

## Performance
- [Slice close settles everything](slice-close-settles-everything.md) — check each slice against its accepted canvas; settle open questions before closing.
- [Canvas first for taste rework](canvas-first-for-taste-rework.md) — rejected-on-taste UI: HTML canvas per state, approval, then code.

## User preferences
- [Engineering-first workflow](engineering-first-agent-workflow.md) — features over process; rendered QA on request.
- [Commit only when asked](commit-only-when-asked.md) — since 2026-12-11: no commits unless asked or needed; overrides the rows below.
- [`next` takes the top row](next-takes-top-row.md) — "next" runs STATE's top queue row end to end (commit only if asked, see above).
- [Queue order is considered](queue-order-is-considered.md) — the plan's order is a starting point; re-judge it before running the next row.
- ["Proceed" is not "next"](proceed-is-not-next.md) — accepting a review item never starts the next row; one big feature per decision page.
- [Rehearse again after polish](rehearsal-rerun-after-polish.md) — a polished step is re-run as its beat before the next step.
- [Rehearsal run log, I lead](rehearsal-run-log-i-lead.md) — log each step in the plan §9 as done; in the final run I drive.
- [Demo video first, live now first](demo-video-first.md) — 2026-12-16: live demo is the priority, planned in `plans/B-756-live-demo-map.md`; video later.
- [Rehearsal ≠ live demo map](rehearsal-vs-live-demo-map.md) — B-548 rehearsal (surfaces, fixes) and B-756 map (own session) are separate; never touch the map here.
- [Live demo map style](live-demo-map-style.md) — one step at a time from the start, compact, with accounts, data and scripts; brush a role's screen on its only visit.
- [Demo video: pace and cuts](demo-video-pace.md) — show every navigation click, hard cuts, no fades, short rests, no camera until agreed.
- [Demo beats by title](demo-beats-by-title.md) — say "Roles, the last setup step", never "1.14".
- [No dead demo time](demo-no-dead-time.md) — every wait shows feedback sized to the data; long acts open their result running, then land.
- [Demo wording: no jargon](demo-wording-no-jargon.md) — scripted texts in everyday words; rewritten in the story overhaul.
- [Cross-cutting features stand alone](cross-cutting-features-standalone.md) — languages, settings, Ask Fusion, the tour: one beat each, can ride another scene.
- [Fresh session for applies](fresh-session-for-applies.md) — each coding task in a new session; cold-pickup recipe in STATE first.
- [No Codex until told](no-delegation-unless-told.md) — since 2026-12-22: Claude codes itself; no Codex or subagents until the user explicitly says to delegate.
- [Minimize ETA, no fluff](minimize-eta-no-fluff.md) — shortest path, checks in background, few screenshots.
- [Tests: main demo path only](tests-main-demo-path-only.md) — one test per real flow; no edge-case extras or repeat runs.
- [Commit hook + message shape](commit-hook-and-message-shape.md) — hook = lint + type-check of our apps (minutes, background it); blank line after the subject.
- [Prettier reflows whole files](prettier-reflows-whole-files.md) — prettier only new files.
- [No cosmetic history rewrites](no-cosmetic-history-rewrites.md) — leave commits as they are.
- [Review notes: board, fix later](review-notes-board-later.md) — review notes become Ready items; fix only when told.
- [Review handoff](review-handoff-screens-or-credentials.md) — screenshots inline, or email + password with every localhost link.
- [Short replies, keep the rest](short-replies-keep-the-rest.md) — ALWAYS one to three sentences, outcome first, details only when asked; the user has repeated this many times.
- [Name items, not just IDs](name-items-not-just-ids.md) — say what B-NNN is in plain words.
- [Names of people and roles](names-people-and-roles.md) — Employee, Manager, HR, Administrator, Platform Administrator, everywhere; reference `plans/names.md`.
- [Name people with their roles](name-people-with-roles.md) — "Amira Khelifi, the administrator".
- [Walkthrough: one step at a time](walkthrough-one-step-at-a-time.md) — one step per message, stable numbering.
- [Hosting: detailed heads-ups](hosting-user-drives-aws.md) — agent does the work since 2026-12-23, but says what, how and why before each step.
- [Board categories](board-essentials-definition.md) — Big features · Polish · Before hosting · Cleanup and tooling · Parked.
- [Colleague modules must not break](colleague-modules-only-must-not-break.md) — don't wait on them; product plans may hide or replace them.
- [Built is not trusted](built-is-not-trusted.md) — judge every built feature: needed, right shape, wired, displayed; walk it, don't assume.
- [Rewrites acceptable](rewrites-acceptable.md) — no bias toward refactor-in-place; deviate from issue wording when the architecture fits better.
- [Prefers minimal-overhead fix](prefers-minimal-overhead-fix.md) — smallest root-cause fix; hardening as a footnote.
- [Polish includes UI/UX + refactor](polish-includes-uiux-and-refactor.md) — audit-then-fix, not wording.
- [Fix the pattern everywhere](fix-pattern-everywhere.md) — a fix on one control goes to every control of its kind, at the shared component.
- [Architecture-durable planning](architecture-durable-planning.md) — cycle-aware identity, one authz policy, capabilities not personas.
- [Decide yourself, show an explorer](decide-surface-architecture-yourself.md) — product/architecture calls are mine; ask only on taste.
- [Scope with depth ladders](scope-with-depth-ladders.md) — big reworks: open long list, a 0–3 depth ladder per feature.
- [UI decisions: shown, per situation](ui-decisions-shown-per-situation.md) — draw the variants, labels only; one chapter per session.
- [Explorers show only new screens](explorers-show-only-new-screens.md) — accepted screens stay in the decisions file.
- [Artifact db snapshots are frozen](artifact-db-snapshots-frozen.md) — clone `snap.data()` before using it as state.
- [Port accepted drawings closely](port-accepted-drawings-closely.md) — build to the explorer's specs; reviewed side by side.
- [Demo side pieces: pretty](demo-side-pieces-pretty.md) — around the main flow, panels and sidebars look good at a glance, not label lists.
- [Liked parts stay as built](liked-parts-stay-as-built.md) — what the user likes is kept from the code and polished, never redrawn.
- [Redesigns: bold, not tweaks](redesigns-bold-not-tweaks.md) — change structure from the surface's job.
- [Reuse only if it fits](reuse-only-if-it-fits.md) — judge an existing pattern against the target design.
- [Brain dumps are examples](brain-dumps-are-examples.md) — named features are signals, not rules.
- [Brain dumps are surface overhauls](brain-dumps-are-surface-overhauls.md) — screen complaints = rethink the surface; one item per surface.
- [UI: no explanatory text](ui-no-explanatory-text.md) — carry state with structure, not captions.
- [No gray caption text](no-gray-caption-text.md) — the user hates small muted sublines; fold into the main line or drop.
- [No status-dot legends](no-status-dot-legends.md) — no coloured dot per status, no strip with a dot key; one sentence plus counts.
- [No dot-joined status lines](no-dot-joined-status-lines.md) — never "A · B" meta lines; one plain fact or nothing.
- [Actions say what happens](actions-say-what-happens.md) — a button tells its outcome before the click and confirms after.
- [Fusion does the bookkeeping](fusion-does-the-bookkeeping.md) — nothing typed or ticked that Fusion can compute (D-35, D-40).
- [No reduced-motion gating](no-reduced-motion-gating.md) — plain `animate-*`.
- [Graduation demo and report](graduation-demo-and-report.md) — jury audience, real HRIS; report marks parity / improvement / new.
- [PFE report](pfe-report.md) — LaTeX, English, ~40 pages, outside git; scope, framing, no AI mention; backups in `report-backups/`.
- [School forms: human voice](school-forms-human-voice.md) — bilans + journal de bord in `deliverables/`, French, one at a time, draft → docx → PDF.
- [No em dashes](no-em-dashes.md) — none in replies, drafts or deliverables.
- [Academic writing: original](academic-writing-originality.md) — report and forms: fresh, specific, varied; no planted errors.
- ["Why" needs a real reason](why-answers-need-a-reason.md) — report and defence: a need of Fusion, never "it's the standard" or "it's new".
- [Report: less text](report-short-paragraphs.md) — two to four sentences per paragraph, one example at most, no repeats of a table or figure.
- [Report prose: plain](report-prose-plain.md) — plain HR-terms explanation with a dated example; no slogan headings or contrasts.
- [Plain figure captions](plain-figure-captions.md) — short names only ("Global class diagram"); legends go in the text.
- [No language reports](no-language-reports.md) — do fr/ar silently, never mention them in replies.
- [i18n speed mode](i18n-speed-mode.md) — FR+AR just working, no polish.
- [Demo shows configurability](demo-shows-configurability.md) — settings an act needs are set on stage; presets carry them; act 1 brushes over Settings.
- [App before demo](app-before-demo.md) — app and code first; demo fixes are a separate pass, never offered alongside (B-230 parked).
- [Carthage was testing](carthage-was-testing.md) — seed data never tied to a name; names realistic, not demo-ish (B-557, B-566).
- [Finish app before hosting](finish-app-before-hosting.md) — phase over since 2026-12-23, hosting is live; see STATE.
- [No disuse cleanup on thin window](no-disuse-cleanup-thin-window.md) — don't disable tools from low usage over short windows.

## Working notes
- [Memory archive](HISTORY.md) — replaced work, feature notes (Reports, org chart, people changes, Performance slices…) and rules AGENTS.md now carries.
- `.local-docs/agents/` is tracked publicly (`archive/`, screens, `data/*.local.json`, `.work/` stay local); this folder is a junction to `memory/`. Passwords live only in `FUSION_LOCAL_PASSWORD` and `FUSION_PG_PASSWORD`.
- [Brand from outside](brand-from-outside.md) — B-332: research brands outside, not today's screens; brand before landing page.
- [Builds reviewed at rehearsal](review-builds-at-rehearsal.md) — explorer-agreed builds aren't reviewed one by one; checked when the rehearsal reaches them.
- [No canvas artboards](no-canvas-artboards.md) — Design-type artboards unhelpful; old HTML explorer, only the surface (no app frame), only good options.
