# B-720: where each screen came from

The user asked for this on 2026-12-13, to read during the rehearsal. It maps every built screen of the year after Launch to the explorer moment, variant and decision it ports, and to the code that draws it. Each chapter's build session adds its own section. The decisions' full wording is in `design/decisions.md`.

How to use it: open the explorer file, find the moment, and compare it with the screen at the address given. Variant letters are the ones the user picked. Notes in quotes are the user's own, from the answers file.

## Chapter A: day one (B-721)

Explorer `plans/B-721-day-one.html`, picks in `plans/B-721-day-one.answers.json`.

| Decision | Explorer moment, variant | Screen (where to look) | Code |
|---|---|---|---|
| D-165 | Company goals step, b (big figures side by side) | `/performance/year/setup`, Company goals step | `year/year-setup.tsx`, `year/year-goals.tsx` |
| D-166 | Launch, a (as built, with the left-out strip) | `/performance/year/setup`, Launch | `year/year-launch.tsx` |
| D-167 | The launch email per person, a | Mailpit after a launch: participant, team lead, goal owner | `PerformanceNotificationTemplates.cs`, `YearSetupFeature.cs` |
| D-168 | Year page on day one, a (two ask cards) | `/performance` as Nadia (HR), the day after launch | `year/year-page.tsx` |
| D-169 | Manager's Home asks for the team goal, a. Note: "team cards should be more polished" | `/` as Karim (manager), Needs you's first row | shell `home/home-people.tsx`, performance `goals/goals-place.tsx` |
| D-170 | The team goal composer, a | Karim's Home › set the team goal | the goal composer over Home |

## Chapter B: the planning weeks (B-722, with B-716's planning state)

Explorer `plans/B-722-plans.html`, picks in `plans/B-722-plans.answers.json`. Across every moment, the user asked that the earlier goal and progress drawers stay ("as is or with bit of polish"). Goals still open in the goal drawer and plans in the wide plan panel.

| Decision | Explorer moment, variant | Screen (where to look) | Code |
|---|---|---|---|
| D-171 | Yasmine's Home, b | `/` as Yasmine (employee) while writing: the Needs you row "Send your FY2027 plan to Karim", then Your year with each goal's share | shell `home/fusion-home.tsx`, `home/your-year.tsx`; `WorkItemsFeature.cs` (plan-write row) |
| D-172 | Goals › You, a | `/performance/goals?tab=you` as Yasmine: the team goal strip above her plan | `goals/team-goal-strip.tsx`, `goals/goals-you.tsx` |
| D-173 | Karim's Home, a. Note: "deal with possibly a lot more rows cleanly" | `/` as Karim with plans sent: one line per plan, opened in place, 5 then "N more plans" | shell `home/home-row.tsx` (PlanLine), `home/home-needs.tsx`; `WorkItemsFeature.cs` (plan-decision row) |
| D-174 | Goals › his team, b with a's rows. Note: "i like both representations, there's gotta be a way to have both" | `/performance/goals?tab=unit` as Karim: waiting strip, team goal figure, people's goals, plan rows. This replaces the Team page's Performance tab (D-161) | `goals/goals-team.tsx`; `TeamYearFeature.cs` (planId, since, parent goal) |
| D-175 | Goals › Company, b. Note: "could be richer and more polished tho, and different states should be considered" | `/performance/goals?tab=company` as Nadia (HR), Karim (own team ringed), Yasmine (reader) | `goals/goals-company.tsx`; `AlignmentMapFeature.cs` (figure, team size) |
| D-176 | Year page while planning, a with parts of b. Note: "leaning heavily A, could incorporate few good things from B" | `/performance` as Nadia during planning: the asks as columns with nudges (a), the plans bar (b), "N teams under it", Move to Execution preview | `year/year-page.tsx`; `YearFeature.cs` (teams under a goal) |

## Chapter C: during the year (B-723)

Explorer `plans/B-723-during-the-year.html`, picks in `plans/B-723-during-the-year.answers.json`. Built 2026-12-13, one moment per agent, each diff reviewed.

| Decision | Explorer moment, variant | Screen (where to look) | Code |
|---|---|---|---|
| D-177 | Karim's Home at mid-year, a. Note: "lean on icons … button colours appropriately; the band's team cards … cleaner" | `/` as Karim (manager): Needs you one line each (goal off track opened first with its line, pace and last note; feedback asked; action owed with Mark done; no 1:1), 5 then N more; team cards as plain links with one pill | shell `home/home-lines.tsx` (new), `home-needs.tsx`, `home-people.tsx`; `WorkItemsFeature.cs` (feedback-request subject, Mark done action), `OneOnOnesController.cs` (POST mark done) |
| D-178 | The 1:1, a with B's richness. Note: "a middle ground" | `/performance/one-on-ones/<series>` as Karim on the day: agenda rows keep one shape, a goal row adds its pace bar and last note, a praise row its words; "Carries to <date>" after it | performance `one-on-ones/series-record.tsx`, `one-on-one-parts.tsx` (PaceBar); `OneOnOnesFeature.cs` (pace, last note, praise note) |
| D-179 | Feedback, a. Note: "text kinds … hard to tell apart" | `/performance/feedback` as Yasmine, Karim (About your team), someone new; `?compose=praise` opens the praise dialog | performance `conversations/feedback-workspace.tsx`, `praise-composer.tsx`, `request-record.tsx` (AnswerForm) |
| D-180 | Yasmine's Home at mid-year, a with b's year figure | `/` as Yasmine: Update progress row opens the goal drawer, This week names today's 1:1 with its agenda count, Your year as columns with "N% of your year done" | shell `home/your-year.tsx`, `home-week.tsx`, `fusion-home.tsx`; `WorkItemsFeature.cs` (update-request subject) |
| D-181 | Year page in Execution, a | `/performance` as Nadia in June and twelve days before reviews: three ask columns with Nudge, goals bar, company goals against the pace, the round card leading | performance `year/year-page.tsx`, `year-next.tsx`; `YearFeature.cs` (execution figures, nudge managers), `Progress/ObjectivePace.cs` |
| D-182 | Insights in a first year, b. Note: "the rest … polished more" | `/core/insights` › Performance as Nadia with no last year: company goal cards, departments, managers with Nudge N people | core `insights/first-year-insights.tsx` (new), `performance-insights.tsx`, `charts.tsx` (Sparkline); `InsightsFeature.cs` |

## Chapter D: reviews and results (B-724)

Explorer `plans/B-724-reviews-results.html`, picks in `plans/B-724-reviews-results.answers.json`. The story follows Nadia (HR), Karim (manager) and Yasmine (employee) through FY2027's review round.

| Decision | Explorer moment, variant | Screen (where to look) | Code |
|---|---|---|---|
| D-183 | The round opens and runs, a. Note: "b has nothing in it" | `/performance` as Nadia while the round runs: next step with the round's columns, managers furthest behind first with a Nudge each, "what each person sees" on the opening day; Reviews › the round keeps due dates, activity and setup | `year/year-page.tsx`, `year/year-round.tsx`, `year/year-next.tsx`, `reviews/move-due-dates.tsx`, `reviews/round-page.tsx`; `YearFeature.cs` (round figures) |
| D-184 | Her self-review, a. Note: "sure but better ui/ux" | `/` as Yasmine: the Home lead "Write your self-review"; then the review page with steps, goals graded from their measures, an even rating grid | shell `home/home-self-review.tsx`, `home/your-year.tsx`; `reviews/review-page.tsx`, `reviews/review-form.tsx`; `WorkItemsFeature.cs`, `PersonSummaryFeature.cs` (grades) |
| D-185 | His review of her, a | `/` as Karim: one line per review to write, ready first, team cards tagged; the review page with her words above his answers, cited drafts, and before sending why calibration will look at it | shell `home/home-lines.tsx`, `home/home-needs.tsx`; `reviews/review-page.tsx`, `reviews/reviews-workspace.tsx`; `ReviewCalibrationLookFeature.cs`, `POST reviews/{id}/nudge-self` |
| D-186 | Calibration, a and b together. Note: "consolidate them: the spread, the by-manager view a little, the flagged table and the opened section" | `/performance/calibration` as Nadia: To look at (spread, flagged rows, first opened with where the person sits), By manager, Everyone; All ready links to release | `calibration/calibration-page.tsx`, `flag-card.tsx`, `calibration-spread.tsx`, `calibration-managers.tsx`, `level-tone.ts`; `CalibrationFeature.cs` (spread, managers, where) |
| D-187 | Release, a. Note: "needs to be a bit richer" | `/performance` as Nadia once all are ready: columns, the final spread, what each person sees, Hold to release; then done with acknowledged so far and Set up FY2028 | `year/year-release.tsx`; `YearFeature.cs` (spread, example person and manager) |
| D-188 | Her result, b. Note: "b needs more structuring and layout work, but leaning there" | `/` as Yasmine on results day (the "Your FY2027 review is out" lead), then her review: level on the six-step track, Karim's words, question by question, goals and peers in a sticky side column, sticky Acknowledge bar | `reviews/review-letter.tsx`; shell `home/home-self-review.tsx` (ResultLead); `WorkItemsFeature.cs` (acknowledge, carried-goal) |
| D-189 | Insights at the year's end, a. Note: "a seems richer" | `/core/insights` › Performance as Nadia after release: Set up FY2028, company goals' end figures, ratings, goals ended, acknowledged with Nudge, by department, by tenure | core `insights/year-end-insights.tsx`, `performance-insights.tsx`, `charts.tsx`; `InsightsFeature.cs` |
