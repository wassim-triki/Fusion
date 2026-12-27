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

## Rehearsal on the live app, run log
User 2026-12-25: skip the landing page ("doesn't have any value for us"). The aims: nothing breaks on the live version, a ballpark of how long it takes, and what deserves a fix or polish. Times are from sending a scene to the user's answer, so reading is included.
- 17:13 sent: 1.1 Sign in and 1.2 Platform at a glance.

**Paused 2026-12-25 19:37, the user is on a break.**
- Started on the live site from the platform administrator's sign-in, without the landing page (the user's choice). Scene 1, Fusion's team signs in (1.1 and 1.2, up to clicking Open a company), was given at 17:13 and not answered yet.
- As far as known, nothing is opened or used up on the live site: chapter 1's company isn't open there and the four copies are unspent.
- When they come back: ask first whether they played any of scene 1, and send it again if not. The 17:13 time no longer counts.
- One scene per message. Per scene, a line here: time sent, time answered, what broke, what to polish. App problems also go on the board; wrong lines are corrected in the map.
- Before scene "The invitation" (1.5): the test inbox open in Nadia's window; its login is the user's. Files for the import and Karim's photo: give the folder's path (map, Before the demo) when the scene needs them; the desktop's workbook is old.
- Before chapter 2: the two quick checks (map), then remind them once that putting things back replaces all 15 live companies and resets a login in use there.
- Expires: Kova Auto Parts' invitation, from 28 December; Fusion's Home (1.2) then looks different. TMS Consult's Home reads well until 27 December.
- 2026-12-26 14:43: on hold at scene 1. The user wants the platform administrator's Home (1.2) redesigned first, a drawing before anything is built; given to Fusion 8 · Rehearsal polish, which takes the fixes found on the way. If it is built, 1.2 in the map needs new lines.
- 2026-12-26 15:56 sent again: scene 1 (1.1 and 1.2), on today's Home; the user said "sure" to starting. The live site answers (200).
- 2026-12-26 16:05: on hold again before scene 1 was played. User: "the film and live demo should show the new stuff". The rehearsal starts once the new Home (B-877) is on the live site; the update needs their yes. Then rewrite 1.2 (and 1.1 if the team sign-in, B-878, is approved). Fusion 1 told, for the video and the laptop.
- 2026-12-26 16:14: user approved building the team sign-in (B-878): "Build it". Fusion 8 does it after B-877. Once built: rewrite the opening (open Fusion's own address, not the landing page's Sign in), 1.1 (drop "one sign-in for everyone") and 1.2.
- 2026-12-26 19:30: 0.1's last step, 1.1 and 1.2 rewritten in the map for the new sign-in and Home (user: "Accept both", in Fusion 8's chat). Not walked. Rehearsal still waits for the live update.
- 2026-12-27 00:22: chapter 1 rewritten for the invite step on Home and roles before invitations, which go live with the same update. Not walked. Live site still on the old version; nothing committed.
- **After 27 December (rehearse with the live companies as they are):** Kova Auto Parts' card on Fusion's Home should say "Invitation expired" instead of waiting. If the jury notices: "Their administrator let the link run out, so our team sends a new one from here." Don't click it. On the TMS Consult copies' Home, dates drift: something due "soon" may show as late or past. Which lines exactly is not recorded, so note them when we walk it. If noticed: "This company was prepared a few days ago, so its dates have moved on." Neither seen on screen yet.
