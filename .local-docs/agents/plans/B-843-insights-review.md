# B-843 · Insights from first principles, against the demo story (2026-12-23)
User: "let's think about this place, these insights from first principles as a feature and what it should have here, and consolidate it with the story that we should be able to demo here", then set it against what's built; all three tabs. Looked at as Nadia Ferjani on `lateyear-15`.

## What Insights is for
HR and leadership ask: how are we doing, why, and what do we do about it? Every section goes answer → what's behind it → the people in it → the next move. A figure that leads nowhere doesn't belong.
| Tab | Its question | Must have |
|---|---|---|
| People | Who are we, and how is the company changing? | Size over time, who came and went, where people are, what's coming |
| Performance | Did the year work, and was it fair? | Company goals and the teams behind them, ratings and what calibration changed, who is still without a result, what's next |
| Reports | A question of my own, to keep and share | Ready answers, each opened, changed, saved, shared |

## The story it has to close
The year went company goal → Karim's team goal → Yasmine's website. Insights is where it's read back upwards. Proposed run, one jump, as Nadia:
1. See the results → headline: 196 people have their results, goals reached 80%.
2. Click "Win 20 new clients": 14 of 20, and first under it Karim's "Double the requests from our website", 86%. "The website was one of the things behind these 14 clients." Tested: the panel opens with exactly that. Close, back.
3. The ratings: Fatma's ringed dot, the one Nadia changed.
4. Reports, a glance: "And any other question she has is answered here." Only once it has data.
5. Yasmine's window.
People tab: not on stage, chapter 2 already showed the company; it must still look alive if the jury asks.

## What gets in the way
**Hurts the story**
1. Reports and People look empty: 0 joined, 0 left, 0% leave, no open roles, nothing saved, a flat line all year. Cause: `reports-history.mjs` was run on `lateyear-12` only and isn't in the preset. It adds 115 past leavers (18 in 2025, 4 in January 2026), 7 open roles, 3 saved reports. Fix the script first: it predates the software teams and opens a Site Engineer and a Roads Engineer under Fatma Dhieb (Mobile and Field Apps) and an Electrical Engineer under Karim Belhadj (Software); check the others' managers. It changes the company's data (needs the user's yes) and nobody will have joined this year still (B-774).
2. Worth a look leads with Thomas Lefèvre's team at 4.6, minutes after Nadia kept those four ratings: it reads as if her decision was lost. It should say she checked and kept them, or give way to something else.
3. "Results out 25 January" and the same pin on the line, though they are out. On hold, the user's word; ask first.
4. The 52 people without a result yet (248 in the year, 196 released) appear nowhere; the release pop-up just said 51 are being written.

**Wording and polish**
5. "The year's clock" here, "expected by today" on Goals: same idea, two names. Goals' is plainer and is the one explained on stage.
6. "7%: People 4 to 6 years in were rated Exceptional or above the least": hard to read, and leads nowhere.
7. "0 of 3 company goals met" is a flat zero; how far each got is right below.
8. People › Where people work: "Human Resources" is cut and "Business Development" reads "Business".
9. The goal panel's foot says "Open in organization direction".
10. Reports has no ready question about ratings or goals; the saved "Ratings by department" from point 1 covers it for the demo.

**Holds up:** the headline and line, company goals, ratings as dots, department and goals charts, people behind figures, Set up the next year as the way out.

## Done (user 2026-12-23: "just do whatever you think will make the demo better")
- 1: roles corrected and `reports-history.mjs` run on `lateyear-15`. The first saved report is now "Joined and left in 2025": it counts both (22), next to a card saying 18 left.
- 2: the row says how many of the team's ratings HR checked and kept (new `keptInCalibration`).
- 4: first row in Worth a look, "people don't have a result yet", to the year page.
- 5, 6: "Expected", "Expected by today", "On pace", "Behind"; the tenure sentence is rewritten.
- 7: company goals on pace until the year's last day, then met.
- 8: taller tiles, whole names. Also "Managers sees it" › "Visible to Managers".
- 3: the day results really went out, the planned day until then (user 2026-12-23, asked: "Anything you think makes sense").
- Photos (user, on the page: "im not seeing profile pic on this page"): Insights only ever drew initials; every face on Performance and People looks its photo up now. Seen in the browser; type-check and lint not run since (memory).
- A company goal opens over Insights (user: "it routes all the way to anotehrpage jsut to show the panel?"): `goal-sheet.tsx`, a reading copy of the goal panel; a team goal and the way back open in it too. Changing a goal stays in Goals. Clicked through in the browser; type-check and lint asked of Fusion 1. Point 9 is gone with it.
- That panel audited (user: "open up and reiew that panel, audit and fix"): a team goal opened to an empty panel, now people's goals are listed and open too (Yasmine's website launch under Karim's); teams at risk come first and say so; the owner's reason shows; whole numbers (17 clients, not 17.4); a met goal has no "expected"; open steps say when they are due; "Units carrying it" is now "Teams' goals". `AlignedPlanObjectiveDto` gained `OwnerId` for the photos. Live since 11:10; goal tests, core and performance type-check and lint pass.
- Under the graph redrawn (user: "its still looks bad beyod the grapth"): the goals on one scale, each owner standing at their progress, crossed by the graph's dashed "Expected by today" line; furthest behind first; a company goal's people wait behind a button.
- Found 2026-12-23, not fixed: the saved "Ratings by department" is headed "196 people work here." (the filter on rated people changes the count, not the sentence), and it counts people, not ratings. Not to be opened on stage.
- Fixed 2026-12-23: that headline now says who a filtered count is ("196 people have their results.", "18 people were rated Outstanding or Exceptional."); Reports can be filtered by rating; a count on one day no longer draws a lone dot; plain labels (Rating, Review, Finished).
- Reports, user asks 2026-12-23: people photos, loading bars in the filter menus, active filters on a soft tint (a blue outline was "overboard") (shared table filters, so People and Organization too). Seen in the browser on Reports only. Owed: tests for core reports and ds data-table, core type-check, lint of both (refused for memory at 1.5 GB).
- Found 2026-12-23, not fixed: Reports, Group by Time here makes one row per tenth of a year instead of the bands (`ReportEngine`, seen on turnover).
- Left: 10 (covered by the saved report), nobody joined this year (B-774).
