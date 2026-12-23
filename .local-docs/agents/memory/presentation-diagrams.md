---
name: presentation-diagrams
description: "Where the report and jury diagrams live, how to render them, and how the user wants them made (B-825)"
metadata:
  type: project
---

Report and jury diagrams (B-825, from 2026-12-22) live in `refrences and academic stuff/diagrams/` (gitignored), drawn in D2 (the user's pick over TikZ, whose files were deleted 2026-12-22 on the user's ask to purge unused diagrams; delete rejected versions as you go): sources and shared look in `d2/`, `sh render.sh <name>` gives `out/<name>.pdf` (report) and `.png` (slides); use case lines and stick figures come from `.tools/usecase.py` (see `plans/B-825-report-diagrams.md`).

The user wants them from first principles: the code is the authority, the sample reports only show what juries expect. The November draft in `rapport/` and its diagrams are unfinished and must not be used as input ("do not contaminate your context").

**Why:** they matter a lot to the jury; the user wants proof of taste on one diagram before the others.
**How to apply:** one at a time, critique the render before showing it, wait for the verdict. Related: [[pfe-report]], [[one-thing-at-a-time]], [[self-critique-before-handover]].

The jury is strict on UML (user, 2026-12-22: no "stupid mistakes"): check every diagram against the UML rules in `plans/B-825-report-diagrams.md` and against the code by script before showing it. Class diagrams in classic form, never styled like database tables.

Class diagrams (user, 2026-12-22): one global map plus close-ups (roles, Core HR, Performance). Keep only boxes the user would recognise from the app or the rehearsal, compare with every stored entity first so nothing important is missing, size boxes to their text, tie each enumeration to its class with an arrow, no notes. No diagram goes in an appendix.
