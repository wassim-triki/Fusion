# Chats handover, 2026-12-23 09:15

Third move between accounts. Since the second one (00:10) little changed: the 21 December demo chat was archived, the pop-up card's checks pass, the demo paused at Insights, the report still waits for the lock. The older version (B-832, use case diagrams, B-827) is `.work/chats-handover.before-second-move.md`. If a chat is lost: read STATE's top section, this file, then the end of its transcript.

## Current chats (since 2026-12-23, third account)
- Fusion 1 · Orchestrator: `local_f693f35f-ee3c-45d1-b0e0-ee7ea59890dc`
- Fusion 2 · Live demo walkthrough: `local_f5a685bd-98ec-4520-af58-38431a4997f6` (new)
- Fusion 4 · Report diagrams and UML for the jury: `local_68f58b3f-9564-4cfa-aae6-966591d99c18` (new)
- Fusion 3 · Demo video: `local_e6cfe8db-8ce8-438a-a220-82f98e14d2c8` (new, on hold until the user asks)
- Fusion 5 · Hosting (B-547): `local_3dbdb50a-0672-417b-b10f-907ceec8008d` (new, 2026-12-23; user: "just prep it, we will take over": it reads, then waits for them)

None of the earlier chats were in this account's sidebar. The ids further down belong to the accounts before.

## The setup
| Chat | Job | Where it stands | Transcript, 22 December | Transcript, night of 22 to 23 December |
|---|---|---|---|---|
| Fusion 1 · Orchestrator | Starts and steers the others, runs shared heavy jobs (suites, restarts, company rebuilds), codes their briefs, reviews lightly | See STATE | `ca6bf08e-beaf-4936-8df0-d733ccc5128d` | `b47dbc92-c7c2-4c8f-80d4-1d73d82688ce` |
| Fusion 2 · Live demo walkthrough (B-756) | Walks the demo map with the user, polishes the screens on the way | Results released on `lateyear-15`; next Insights, then Yasmine's result | `f4dc217c-62b6-4553-bc06-e463ed1dee29` (its fork `b01421f3-3206-4f61-92ee-e774cc653dc7`: the optional settings scene) | `0e80a197-f45b-4f63-8021-be56eff9f8ac` |
| Fusion 4 · Report diagrams and UML for the jury (B-825) | The report's text and diagrams, the jury presentation | Introduction and chapters 1 and 2 shortened, waiting for the lock | `8ae2c412-5885-4ea3-90cb-9c2da9f8f98d` | `98187dbd-8960-4652-b4fb-1a7f4a067be7` |
| Fusion 3 · Demo video | Plans the recording | On hold until the user asks | `06970a59-d0eb-412f-8ad5-58b2ffa20f91` | none |

Transcripts are in `~/.claude/projects/C--Code-EY-Fusion/<id>.jsonl`: read only the user and assistant text near the end, and the last "continued from a previous conversation" summary, with a small script.

On the account you land on: if the 22 December chats are still in its sidebar (Fusion 1 `local_7a5a3f1d-636a-45aa-bb5c-055515e01531`, Fusion 2 `local_45e10dd6-c02f-443f-8e18-2fc0b33af8b1`), continue those and send each child what changed; what they remember stops at 22 December 23:55. If they aren't, start new ones from the sections below. Then write their ids here. Chats left on the account before must not go on: they'd edit the same files.

## Rules every chat gets
- The user, 2026-12-22: "stop bombarding me with fucking text, give me the important info". Three short lines at most: what to do next, or the one decision. No test counts, file names, progress or news from other chats. Plain words, no jargon, no em dashes; name people with their role.
- User, 2026-12-22: "codex is out of the picture for now until i say explicitly to deligate to it". No subagents either.
- Nothing is committed. Never reset, stash, clean or commit unless the user asks. Don't overwrite edits you didn't make.
- Don't launch, reset or rebuild a company without the user's yes. Passwords come only from `FUSION_LOCAL_PASSWORD`, never written down.
- 13.9 GB machine: one heavy job at a time (tests, type-checks, builds, rebuilds) across all chats; ask Fusion 1 first.
- Backend restarts and company rebuilds go through Fusion 1. Report a finished job at once, in short lines.
- The user judges screens in the real app (Brave, dark), not in chat drawings; check with headless Playwright, never the in-app browser.
- Board and STATE are shared: re-read right before a small edit.

## Fusion 2: where it stands
Map: `plans/B-756-live-demo-map.md` (why and history: `plans/B-756-live-demo-notes.md`). On `lateyear-15` the walk is past calibration and the release (2026-12-22 23:50). Left: Insights as Nadia Ferjani (HR administrator), then Yasmine Hamdi (employee) sees her result, then "the bucket" of extra features. The last edit, the pop-up's card "Changed in calibration: 1 of 6", passes the Year and setup tests, type-check and lint. Insights says "Results out 25 January" (the planned date) though the results are out: the user said "hold off on that", ask before touching it. The stack is down: ask Fusion 1 to start it when the user resumes. The optional settings scene (Outstanding, Client Communication, Calibration on) is walked after `fresh` is rebuilt. No timings from the chat for scenes. fr/ar silently. Don't open Yasmine's plan page for nothing (AI requests).

## Fusion 4: where it stands
Read `plans/B-825-report-diagrams.md`, `plans/names.md`, `rapport/style.md` and memory `report-short-paragraphs.md`, `plain-figure-captions.md`, `why-answers-need-a-reason.md`. Waiting for the user's lock on the introduction and chapters 1 and 2 (19 pages; live tab: `preview_start` `report-live`, localhost:8790, down since the night; rebuilt with `sh rapport/tools/live/build.sh`). Chapters 3 to 6 only on the user's word, chapter 5 first (`plans/B-825-chapters-review.md`). Back up `rapport/` sources before changing them; ask Fusion 1 before a full LaTeX build; never edit product code; no mention of AI-assisted work in the report. `plans/defence.md` is a notebook, drafted only when the report is done.

## Fusion 3 · Demo video (only when the user asks)
On hold by the user, 2026-12-22, "till we finish what's on our plate". Everything is in `plans/B-756-demo-video-script.md` and STATE's video notes: scenes 1 and 2 locked, written as recording instructions to Claude; Playwright and Remotion proposed, nothing installed. Scene 2 must be checked again first: it adds a logo while opening the company, and since B-829 that form no longer has one. Three company clean-ups need the user's yes before the final take.
