# Chats handover, written 2026-12-24 23:40 before the fifth move

Everything a new Claude account needs to rebuild the chats. The version before this one: `.work/chats-handover.before-fifth-move.md`.

## Starting on a new account
1. Read `STATE.md` (Pick up here), this file, `memory/MEMORY.md` and `archive/private-notes.md` (this laptop only: signatures, the school, a login on the live site). For anything missing, read the end of that chat's transcript (table below): user and assistant text only, plus its last "continued from a previous conversation" summary. The files are large (up to 200 MB): never load one whole.
2. You are the new Fusion 1: name yourself "Fusion 1 · Orchestrator". Start Fusion 2, 3, 4 and 5 with the same titles, shared checkout (no worktree), each with its section below as the brief plus the rules. Fusion 6 is finished: don't start it unless the user reports something on the phone layout.
3. Each new chat reads its files, says in a line or two where it stands, and waits. It launches, films, builds, tests, edits and commits nothing at the start. Fusion 5 first checks, read only, `git log`, GitHub and that the live site answers.
4. Write the new ids and transcripts here. The old account's chats must not go on: they would edit the same files.
5. Ask the user to turn Remote Control on again for Fusion 1 if they want to follow from their phone.

Everything needed is on this laptop. Not in git, so missing on any other machine: the few uncommitted notes listed under Fusion 5, the report (`refrences and academic stuff/`), `archive/`, `.work/`, transcripts, local databases and photos, `deploy/settings.env`, the server key in the user's `.ssh`, and the two password variables. Drawings published on claude.ai stay with the account that made them; their copies are the `plans/*.html` files.

## The chats
Transcripts: `~/.claude/projects/C--Code-EY-Fusion/<id>.jsonl`. App ids are the new account's, since 2026-12-24 23:41; Fusion 6 was not restarted, its id is the old account's.

| Chat | Job | App id | Transcripts, newest first |
|---|---|---|---|
| Fusion 1 · Orchestrator | Starts and steers the others, runs shared heavy jobs, reviews lightly | `local_8d641b05-22ba-4997-b3a6-ed552f958653` | `f43d0502-657f-4ba0-bbcf-484faf5b19fa`, `0cdd0dda-9f7c-43e4-acda-66ace68d2eb2`, `d235a48c-090c-4394-87ce-467ec707e4f2`, `0e7e49d7-38b8-4b24-84a9-a49c38550290` |
| Fusion 2 · Live demo walkthrough (B-756) | The demo map, its companies, leading the rehearsal | `local_25c079d3-8b96-4f56-b4ba-af854d15c730` | `e133bee6-58b4-4b0d-a7e8-86f11005e4d0`, `05304aaa-2681-4332-97bd-707315906208`, `8c67cede-a76f-436a-9419-c82b2b59184a`, `82dd6420-8f20-45ca-afa5-bccbfd288009`, `0777a196-8fb3-4a58-af12-ededf830281c` |
| Fusion 3 · Demo video | Records the video slice by slice | `local_632360d3-2cbc-48ba-9e08-2329fbdb2be8` | `6a3b9fd0-1778-41b7-885f-7e2bf7eeb30e`, `2f4a66d6-9944-402f-babd-c068e3ea2693`, `382439b5-b14c-4afc-bfb9-c6c5291fa631`, `8927b63a-34fd-4c6a-8ece-3649709646e3` |
| Fusion 4 · Report (B-825) | The report's text, diagrams and screens; the user leads it | `local_b0a263d2-fd08-4d0f-8360-aec453902e69` | `a39f7a15-9271-4751-9bf7-40c5a05b15d1`, `dee4c3f0-1ae1-4953-9730-aafd08498abc`, `1c37c213-5591-43e7-9045-7a845ac19714`, `9a867940-b72b-4166-9815-389c41933a5b`, `e7b20583-45b8-43fb-a3a9-84a4cc72d039`, `70337187-244b-4b0e-8be3-0c957839f261`, `6628110d-7855-4a87-8570-11d1c82d8de5` |
| Fusion 5 · Hosting and deployment (B-547) | Fusion online, the pipeline, the companies on the server | `local_e6a4b1ac-b8c6-4ddd-96c1-41dab6998c5b` | `ff77bf0b-075e-41b4-8b6b-b77334aec8e4`, `4fdf00f5-1896-4cc9-b481-eeedf42c53c8`, `bf1b963e-ffad-4c70-bc45-3e19807a3aa8`, `a3da221a-bdce-43a0-bb09-56b1ae0fde66`, `464004a5-013e-4a8b-91eb-01c0f9ad927d`, `d29934de-8586-4c90-b5d9-928e14b9c5e0` |
| Fusion 6 · Mobile layout (finished) | Main screens on a phone (B-871) and eight small fixes | `local_e5139469-116c-4ac4-bd08-ff775420686a` | `9abd4146-f442-4b0a-88b2-a8e4f4bcea85` |
| Fusion 6 · Restitution 2 slides (B-874) | Discussion only until the user says to start | `local_ec0d9c53-cb07-4646-9c0e-4695d574f5c8` | |
| Earlier, finished: loading and polish; faster company builds | | | `079a12d0-4fa4-44c9-9522-03660814a80f`; `2ea96661-76cb-41fd-ad6e-9115cfec9ec7` |

## How the user works with Fusion 1
- Often on the phone: send a notification when something finishes or needs them, and a clickable link for the desktop. "I'll be depending on you as the orchestrator to do your job."
- Wants outcomes and what's next in a few plain lines, not preparation. One decision at a time, with a recommendation. Pick sensible defaults and say so.
- Games on this laptop: "stop everything" means nothing of ours running and as much memory free as possible.
- A message to a busy chat waits until its next step; check that it was read when it matters.

## Rules every chat gets
- **Keep replies short without losing anything important** (user, 2026-12-24, a rule for every chat): one to three sentences, the outcome first, then what they must do or decide. Always keep failures, risks, costs and guesses. No progress reports, no lists of what was checked. Plain words, no jargon, no em dashes; name people with their role; they/them unless their pronouns are known. Exception: hosting, where the user wants the how and why to defend it (memory `hosting-user-drives-aws`).
- No Codex and no subagents until the user says so.
- Never commit, push, reset, restore, stash or clean unless the user asks. **A push to `main` updates the live site** (about 10 minutes, a short downtime near the end). `wassim/develop` is only checked. Don't overwrite edits you didn't make: `plans/defence.md` holds Fusion 4's uncommitted answers.
- No attribution lines, and no mention of AI, in commits, pull requests or the report.
- Don't launch, reset, rebuild or delete a company without the user's yes. Local passwords come only from `FUSION_LOCAL_PASSWORD` and `FUSION_PG_PASSWORD`, never written down or printed. The live passwords are the user's: never ask for them, never sign in on the live site for them.
- The repository is public: no password, key, server address, AWS id or real contact in it. A denied step is not done another way; tell the user.
- 13.9 GB machine: one heavy job at a time across all chats (tests, type-checks, builds, images); ask Fusion 1 first. Stop only programs you started.
- The user judges screens in the real app (Brave), not in drawings.
- Board and STATE are shared: re-read right before a small edit.

## Approvals: one in use, nothing else is approved
**In use, for one update only (user, 2026-12-24 23:43):** committing the phone layout and the eight fixes, pushing them, and updating the live site. Used up: committing and putting the results fix online (B-869), and sending the 15 companies. **Waiting for the user's yes:**
- Filming or launching anything for the video ("yeah but dont launch anything yet", 2026-12-24 evening).
- A second send of the companies: it resets a login in use, see `archive/private-notes.md`, so tell the user first.

## Fusion 2: ready for the rehearsal
Map: `plans/B-756-live-demo-map.md`; why and history: `plans/B-756-live-demo-notes.md`. The 15 companies are on the live site. The user says "ready" there, then it leads them through the live site one step at a time. Best by Sunday 27 December: TMS Consult's Home reads well until then, and Kova Auto Parts' invitation expires on the 28th. It opens with what was never tried live: a sign-in, one Ask Fusion question, one mail, the results fix. The demo keeps the old blue TMS logo. The report's missing screenshots come out of it.

## Fusion 3: reopened, planning only
Reopened by the user on 2026-12-24 evening, reading and planning; nothing may run before their go. Slices 1 (48 s, dark) and 2 (64 s, light) are done, in `.work/video/`; slice 2 gets minor polish in one pass "once we have the whole vid". Next: B-866 (faster recordings), then slice 3, agreed (58 s, `.work/video/slice-3/choreography.md`) and never filmed. The map is the source, followed loosely; the old script is not used. How to make a slice: `data/video/next-slices.md`. Its TMS Consult on the laptop stays open for slice 3.
Its plan (2026-12-24 23:38, read only, not tried):
- **B-866:** each picture costs about 0.18 s and the recorder keeps taking them while only the cursor moves over an unchanged page (slice 2: about 555 thrown away against 722 kept, some 100 of 380 seconds). Fix: the page tells the recorder when something changes, and no picture is taken until then. Then a short try of the graphics card, gain not measured; animation speed changes with it, in slice 3's script too. Not worth it: drawing one scene while recording the next.
- **Slice 3:** the video's own TMS Consult, not one of the four copies: blue brand in place, only Nadia Ferjani, the administrator, in it, no import yet. The script has never run; two starting points still need adding, with a small script that is ready. Film before 1 January, or the spreadsheet's name says 2027. Needs the development stack and the test inbox, no game or other heavy job; a take is about 10 minutes plus start-up (guess from slice 2).
- **Slice 2, for the final polish:** the sidebar now says "Next: Your people"; the slice ends on the older, longer words.
- **After slice 3:** slice 4 not agreed (the company's own rules, then Karim Belhadj, the manager, arrives); Core HR at work, the first year, calibration and results not planned yet.
- **Ask the user:** may a retake permanently delete the video's TMS Consult and open it again (the recorder does it itself)? Not answered, so not allowed yet. Before slice 4: how long the whole video may be; with slice 3 it is near 3 minutes, still in the first of four chapters.

## Fusion 4: report sent for signature
Read `plans/B-825-chapters-review.md`, `plans/B-825-report-diagrams.md`, `plans/names.md`, `rapport/style.md`, and memory `report-short-paragraphs`, `report-prose-plain`, `plain-figure-captions`, `why-answers-need-a-reason`, `report-review-only-the-obvious`. Its "Where it stands" is from midday and older than this. **The user directs the writing personally: Fusion 1 never tells it to write.**
- The complete report (72 pages, `refrences and academic stuff/PFE-Report-Wassim-Triki.pdf`) went out for the first signature on 2026-12-24. Proofread; 7 small corrections wait in `deliverables/corrections-to-review.md`, and the user picks which go in. Nothing was changed after sending.
- Left: the picked corrections, the signed page 2, the final version, printing.
- It also wrote the "Why each choice" answers in `plans/defence.md`, uncommitted.
- Live view: `preview_start` `report-live`, localhost:8790, rebuilt with `sh rapport/tools/live/build.sh`. Back up `rapport/` to `report-backups/` before changes. Writing rules: memory `pfe-report`.

## Fusion 5: live, the phone version going online
Everything is in `plans/B-547-hosting-plan.md`, "Now". `https://fusionhr.app` ran `5c420d4a` from 2026-12-24 17:55, with 15 companies and 999 accounts, 12 services healthy.
- **The phone version, approved:** committed with the eight fixes and the notes. Then push `wassim/develop`, wait for green, then `main`, then check read only that the site answers and the data is unchanged. **Stays out of the commit** (public repository, only the user can include them): `plans/B-825-chapters-review.md`, `plans/defence.md`, `data/video/`, `memory/report-prose-plain.md`, `memory/why-answers-need-a-reason.md`, `memory/report-review-only-the-obvious.md`, `memory/MEMORY.md`. The push to `main` may be blocked for an agent; then the user runs it themself.
- **The server stays on until the rehearsal is done**, about $2.40 a day from the free credit. If the rehearsal slips past the 27th, propose switching it off; the data stays saved. Off and on: `aws ec2 stop-instances` / `start-instances` on the instance named `fusion` (profile `fusion`, region `eu-north-1`, sign-in lasts 12 hours).
- Also the user's: auto-renew off at Name.com, a real inbox for the HR administrator or the test inbox only, the demo date (unknown). Single sign-on with a company's own Microsoft (B-546) is parked.

## Fusion 6: finished
B-871 and the eight fixes (B-870, B-861, B-860, B-847, B-858, B-868, B-852, B-781): about 80 files under `Frontend/`, no backend change, all checks and builds passed, committed and going online (Fusion 5). The user got the seven pictures and will look on their own phone. A little crowded: the org chart on a phone, left as is.
