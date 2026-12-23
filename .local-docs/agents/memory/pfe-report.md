---
name: pfe-report
description: "PFE graduation report on Fusion — LaTeX, English, ~40 pages, lives outside git; decisions taken 2026-11-21"
metadata:
  node_type: memory
  type: project
  originSessionId: 617b2ccd-aff8-45b5-a92f-62c805241427
  modified: 2026-12-16T15:54:12.144Z
---

The user's PFE report is written in LaTeX → PDF, in `refrences and academic stuff/rapport/` (folder gitignored). Samples and the school guide (`rapport_stage_note_pedagogique.md`) sit beside it.

Decided 2026-11-21:
- English report; a French version of some parts (résumé?) only if the samples show it's required.
- ~40 pages excluding annexes (school guide), Times 12, 1.15, 2.5 cm, page numbers `n/N` bottom right.
- Scope: what the user built — Core HR and Performance first, plus shell/platform/DS; colleagues' modules and the team project as context only.
- Problem framing (not fixed): a multi-tenant HRIS product for EY clients that reduces the friction of choosing, configuring and training on a different HRIS per organisation.
- Scrum, presented clean and idealised: the real process was messy and the board/issues weren't followed, so the jury gets a tidy sprint/release story (user stories, points, Gantt). GitHub Projects only as a loose guide to order. Product content (features, architecture, screens, tests) stays true to the code so the demo backs it.
- Leave out any mention of AI-assisted work.
- Only the current codebase is authority for content; the fiche de stage, EY offer and Restitution 1 slides are stale — names and dates only. Facts live in `rapport/facts.md`, writing rules in `rapport/style.md`.
- Facts (school, supervisors, dates, EY service) the user briefs later — don't invent them.

**Why:** the user wants a near-complete one-shot first draft, so the outline is agreed before writing.
**How to apply:** research samples + repo → outline with page budget + figure list → approval → full draft. Related: [[graduation-demo-and-report]].

Status 2026-12-16: last full build 2026-11-23 (after the humanize and TOC passes). The code has moved since (Performance year setup/launch/results, settings by topic), so the next report session starts by bringing chapter 5 and the screenshots in line with the current code. The user deferred it ("today or tomorrow or whatever") behind the rehearsal, demo and hosting. Writing rules now also include `style.md` § Original writing ([[academic-writing-originality]]).

Backups: before each full rewrite, copy the sources and PDF to `refrences and academic stuff/report-backups/<date>-<reason>/` (gitignored, beside `rapport/`). First one: `2026-11-23-before-humanize` (before the humanized prose pass).

Architecture points the report and the defence must mention (token signing first), with likely jury questions: `plans/defence.md`.

**Report sections (2026-12-22):** look at how the reference reports lay out the section first and keep that format and the familiar titles ("Study of the existing", "Critique of the existing"). Write connected, ordinary student prose, no clipped fragments. Tables: full grid with tinted header (`gridtable`), never three-line tables. Bibliography: few entries, one per product, only what matters. Don't dwell on one detail (calibration).

**Weaknesses of other products (2026-12-22):** list one only if Fusion does that thing better, and check the whole category it belongs to. "Still in a pilot phase" was wrong because Fusion isn't on the market either; "designed for the American market" says nothing. Good ones: centred on payroll and not performance, data must follow its own Excel templates. Apply the test to every line before showing it.
