# B-756 · Live demo: notes behind the map

Why the map (`B-756-live-demo-map.md`) is the way it is. Not for the stage. The full earlier version, with every quote: `archive/plans/B-756-live-demo-map-until-2026-12-23.md` (local only).

## Map review, 2026-12-23
User: "review the whole map, fix whatever you think needs fixing. keep it easy and straight forward. compact. and useful", good enough to follow live and to make the video from later. Changed:
- **Chapter 2 moves Oussama Gharbi, not Yasmine.** Yasmine moved to Fatma's team and got promoted, yet Karim is her manager for the whole year after and she is still a Software Engineer in every later copy. Oussama makes that very move in `lateyear` (`moves.mjs`), so Nadia's Year page now pays chapter 2 off. The user agreed the same day ("idk sure"). Clicks walked with Yasmine by the user; with Oussama by Claude 2026-12-23 on `fresh-15`, up to Send, which was not pressed. The chart's search was dropped from the scene: it opens the person's panel, which covers Fatma's card, and the drop misses. In Around you with the panel closed both are on screen. The user is done testing the walkthrough ("nah im done testing the walkthrough tbh"): ask for no more tries. In `lateyear` the move keeps the job title, so don't open that profile there.
- **No months in the lines.** Each copy counts from its build day: `midyear-30`'s year runs 18 June to 17 June, `lateyear-15`'s 9 February to 8 February.
- **"Three clients short" was wrong**: 14 of 20, now "14 of 20: we're behind".
- **Everyone else's reviews are written before the stage**, not during 3.5: `meanwhile-lateyear.mjs` only needs the reviews open and never touches Yasmine's. To prove in the full run. `fill-karims-answers.mjs` still has to wait for hers.
- Nadia is "the administrator" (`names.md`), was "HR admin".

## The story
- Website story (user 2026-12-22): goals "shouldn't take brain power to understand", "plain but not plain stupid". Rejected: client approvals, workshops, a new office. Written in `year.mjs`; `fresh-15` still has the old one, the other three have the new.
- The AI's idea for her third goal: her 1:1 with Karim holds what they agreed and the three steps, so it is offered first, word for word. `hint-yasmine-third-goal.mjs` only for planning copies older than 2026-12-22.
- One language for the whole demo (user 2026-12-23): French and Arabic in passing, then English.
- Search, languages and Ask Fusion are placed inside scenes, not as extras (user 2026-12-23). Search and Ask Fusion tried as Karim on `midyear-30`: "looks good". Ask Fusion can't read results or ratings, so never after Insights; "What did Yasmine say about the new website?" finds nothing.

## Picked by the user, scene by scene
- 1.3 No logo or colour when opening the company: "let the theme stay Fusion's so we make the branding step even more pertinent".
- 3.0 "Performance settings are really worth going over", optional, no more configuration than that. If skipped, 3.5 says "the skills the company chose".
- 3.1 No tour. Nizar, not Bechir (the name), and a manager so the team can be unfolded. The team comes back because later copies have it in the year; the first run launched 238 by mistake.
- 3.3 Keep the two goals already there; mention Send back, then approve; end on Your team's goals ("a good approach").
- 3.4 Show her progress before updating it. Say how the expected number is worked out. Ines's own window isn't shown ("is it really worth it to demo that?"). Karim sending the request isn't shown.
- 3.5 No stop at her Feedback page ("what's the point of being here besides just looking at the page?"). Goals and most questions filled beforehand; the ratings and the year overall picked live. Another run before sending: `start-yasmine-self-review.mjs <copy> --again`, then refresh.
- 4.1 Start on the Year page; calibration in plain words; Insights "gloss over in a simple and general way that still conveys the features", no pointing at Fatma. Reports: "how many people leave is not it"; say saving and who can see it before the click; no PDF.
- 4.2 Page rebuilt from the drawing ("beautiful do it"), ending accepted ("great"), all on Yasmine's screen. Talk about this review, Add a comment and Download are there if asked.

## Dropped, don't propose again
Nadia opening the reviews and adding the safety question live, Yasmine's praise to Ines, a workforce report (2026-12-22, fewer jumps: "this will be harder when it's done live"); timings for scenes; change history on stage. The older plan after chapter 1: `B-756-set-aside.md`.

## Worth knowing
- Every build closes everyone's welcome and first tour, but Home offers first-week steps for 7 days: rebuild a week ahead if possible, `lateyear` excepted. Never clear those marks in a test.
- `rewind-to-review.mjs` replaces the live company, so it is not the import's backup.
- `fresh` carries Salma Daoud's move, planned by Nadia (first Monday three weeks out), so Plan never shows one change alone. It must come before Oussama's date; past 1 February, use the first of the next month.
- `lateyear-15` still has Karim's answers in the old wording ("Yasmine told them"); a new copy says "you", once Performance is restarted.

## The live rehearsal, 2026-12-24
- The user turned down a big preparation (seven runs, automatic sign-ins, a windows command, a live-running script): "all this to me looks liek artifical fucking mess we did ourselves [...] we dont have time for all that". Rehearsing on the laptop would "defeat the prupose". What's left: prepare once, send once, click through the map.
- "Yes, all of it" (user) covered preparing the four copies and the client companies once. Each put-back on the live app still needs their yes.
- The client companies weren't refreshed again after 09:27 that morning: a refresh changes this week's sign-in numbers on Fusion's Home, which the video had filmed.
- `midyear` is dated a day behind the others on purpose, `--day` 23 December.
- `lateyear`'s reviews were opened through the API, not on stage. 7 ratings to check now, not 6: Rayen was added by the new copy's numbers. Karim must rate Yasmine's potential too, or Submit is refused.
- Overview › Growth › Replay: the user had forgotten it and wants to decide "once we're in, just mention it". The chart's Replay shows the past as well, so only one of them should.
- Never `delete-company.mjs "TMS Consult"` on the laptop without asking: the plain name belongs to the company the video records.
