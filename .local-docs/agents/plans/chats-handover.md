# Chats handover, rebuilt 2026-12-24 11:54 on the fifth account

The move is done: Fusion 1, 2, 4 and 5 run on the new account, ids below. For the next move, this file is how to rebuild them. The version before this one: `.work/chats-handover.before-fourth-move.md`.

## Starting on a new account
1. Read `STATE.md` (Pick up here), this file, and `memory/MEMORY.md`. For anything missing, read the end of that chat's transcript (table below): user and assistant text only, plus its last "continued from a previous conversation" summary.
2. You are the new Fusion 1: name yourself "Fusion 1 · Orchestrator". Start Fusion 2, 4 and 5 with the same titles, shared checkout, each with its section below as the brief plus the rules. Fusion 3 is on hold and Fusion 6 and 7 are finished: don't start those until the user asks.
3. Each new chat reads its files, says in a line or two where it stands, and waits for Fusion 1. Fusion 5 first checks `git log`, GitHub and whether the server is on, because a step may have been under way at the move.
4. Write the new ids here. The old account's chats must not go on: they would edit the same files.

Everything needed is on this laptop. Not in git, so missing on any other machine: uncommitted work, the report (`refrences and academic stuff/`), transcripts, local databases and photos, `deploy/settings.env`, the server key in the user's `.ssh`, and the two password variables.

## The chats
Transcripts: `~/.claude/projects/C--Code-EY-Fusion/<id>.jsonl`.

| Chat | Job | App id on this account (Fusion 3, 6 and 7: the account left) | Transcripts, newest first |
|---|---|---|---|
| Fusion 1 · Orchestrator | Starts and steers the others, runs shared heavy jobs, reviews lightly | `local_898c6272-555d-4a7f-b122-108bf38589f9` | `0cdd0dda-9f7c-43e4-acda-66ace68d2eb2`, `d235a48c-090c-4394-87ce-467ec707e4f2`, `0e7e49d7-38b8-4b24-84a9-a49c38550290` |
| Fusion 2 · Live demo walkthrough (B-756) | The demo map, its companies, leading the rehearsal | `local_142fe15c-0058-48c1-a2e2-af0ef47038eb` | `05304aaa-2681-4332-97bd-707315906208`, `8c67cede-a76f-436a-9419-c82b2b59184a`, `82dd6420-8f20-45ca-afa5-bccbfd288009`, `0777a196-8fb3-4a58-af12-ededf830281c` |
| Fusion 3 · Demo video (on hold) | Records the video slice by slice | `local_3198b413-b4fc-440a-a3f1-049d255afb3c` | `382439b5-b14c-4afc-bfb9-c6c5291fa631`, `8927b63a-34fd-4c6a-8ece-3649709646e3` |
| Fusion 4 · Report (B-825) | The report's text, diagrams and screens; the user leads it | `local_042eea46-6735-4ddf-98b2-0decc81a5b55` | `9a867940-b72b-4166-9815-389c41933a5b`, `e7b20583-45b8-43fb-a3a9-84a4cc72d039`, `70337187-244b-4b0e-8be3-0c957839f261`, `6628110d-7855-4a87-8570-11d1c82d8de5` |
| Fusion 5 · Hosting and deployment (B-547) | Fusion online, the pipeline, the companies on the server | `local_cdafdef9-8a43-48e0-b821-33af68ab35be` | `4fdf00f5-1896-4cc9-b481-eeedf42c53c8`, `bf1b963e-ffad-4c70-bc45-3e19807a3aa8`, `a3da221a-bdce-43a0-bb09-56b1ae0fde66`, `464004a5-013e-4a8b-91eb-01c0f9ad927d`, `d29934de-8586-4c90-b5d9-928e14b9c5e0` |
| Fusion 6 · Loading and polish (finished, archived) | Small screen fixes | `local_54f1bd08-7dff-4769-afeb-28aa80cd64cb` | `079a12d0-4fa4-44c9-9522-03660814a80f` |
| Fusion 7 · Faster company builds (finished, archived) | `data/demo-copy.mjs` (B-855) | `local_88a1e9e7-ce08-464a-8164-288913fe1fac` | |

## How the user works with Fusion 1
- Often on the phone: send a notification when something finishes or needs them, and a clickable link for the desktop. "I'll be depending on you as the orchestrator to do your job."
- Wants outcomes and what's next in a few plain lines, not preparation. One decision at a time, with a recommendation. Pick sensible defaults and say so.
- A message to a busy chat waits until its next step; check that it was read when it matters.

## Rules every chat gets
- **Keep replies short without losing anything important** (user, 2026-12-24, a rule for every chat): one to three sentences, the outcome first, then what they must do or decide. Always keep failures, risks, costs and guesses. No progress reports, no lists of what was checked. Plain words, no jargon, no em dashes; name people with their role. Exception: hosting, where the user wants the how and why to defend it (memory `hosting-user-drives-aws`).
- No Codex and no subagents until the user says so.
- Never commit, push, reset, stash or clean unless the user asks. **A push to `main` updates the live site.** `wassim/develop` is only checked. Don't overwrite edits you didn't make.
- Don't launch, reset, rebuild or delete a company without the user's yes. Local passwords come only from `FUSION_LOCAL_PASSWORD` and are never written down.
- The repository is public: no password, key, server address, AWS id or real contact in it.
- 13.9 GB machine: one heavy job at a time across all chats (tests, type-checks, builds, images); ask Fusion 1 first.
- The user judges screens in the real app (Brave), not in drawings.
- Board and STATE are shared: re-read right before a small edit.

## Fusion 2: where it stands
Map: `plans/B-756-live-demo-map.md`; why and history: `plans/B-756-live-demo-notes.md`. The walkthrough is closed. The four TMS Consult copies and the eleven client companies were prepared on 2026-12-24 and packed. It looked at the end-of-year pages and the new invitation page in the laptop trial and passed them; sending a review, AI drafts and releasing results weren't tried. Next: once the companies are on the live site, lead the user through the live site one step at a time.


## Fusion 3: on hold until the user asks
Video on hold since 2026-12-24 (user: "priority is the report + live rehersal"). Slices 1 (48 s, dark) and 2 (64 s, light) are done, in `.work/video/`; slice 2 is kept, with minor polish in one pass "once we have the whole vid". Slice 3 is agreed (58 s, `.work/video/slice-3/choreography.md`), its scenes a draft that never ran. Before filming it: B-866, faster recordings. The map is the source, followed loosely; the old script is not used. How to make a slice: `data/video/next-slices.md`. Its TMS Consult stays open for slice 3.


## Fusion 4: where it stands
Read `plans/B-825-report-diagrams.md`, `plans/B-825-chapters-review.md`, `plans/names.md`, `rapport/style.md`, and memory `report-short-paragraphs`, `report-prose-plain`, `plain-figure-captions`, `why-answers-need-a-reason`. **The user directs the writing personally: Fusion 1 never tells it to write.**
- Written: general introduction, chapters 1 to 5 with their diagrams, 49 pages; chapter 6 written 2026-12-24 on the user's word (5 pages), being read by them. Chapters 3 to 5 have 18 empty frames for screenshots, a starting list only: the user keeps, swaps or drops each on seeing the screens at the next rehearsal or recording.
- Left, each on the user's word: the 18 pictures, general conclusion, front texts, abstract last, final PDF.
- Length: the school says about 40 without annexes; the three reference reports run to 71, 115 and 130 in total. Settled by the user 2026-12-24: don't worry about it. Screens to choose from: `refrences and academic stuff/screens-bank/`; the missing ones come from the live rehearsal.
- Live view: `preview_start` `report-live`, localhost:8790, rebuilt with `sh rapport/tools/live/build.sh`. Back up `rapport/` to `report-backups/` before changes. Writing rules: memory `pfe-report`.

## Fusion 5: where it stands
Everything is in `plans/B-547-hosting-plan.md`; what the user approved and the order of the steps left are in STATE, point 1. **`https://fusionhr.app` has no company or account yet, and the server is off since 2026-12-23 21:26**, unless STATE says it went further.

Also the user's: AI keys on the server (both empty; the password command asks before sending the laptop's), auto-renew off at Name.com, a real inbox for the HR administrator or the test inbox only, the demo date (unknown, up to the supervisor). Then single sign-on with a company's own Microsoft (B-546): tried and parked by the user 2026-12-23, Microsoft refused the free account.
The server costs about $0.10 of credit an hour while on. Off and on: `aws ec2 stop-instances` / `start-instances` on the instance named `fusion` (profile `fusion`, region `eu-north-1`, sign-in lasts 12 hours).

## Fusion 6 and 7: finished
Their work (loading placeholders B-849, chart dots B-850, Units buttons B-851, time slider B-853; faster copies B-855) goes out with the eight commits.
