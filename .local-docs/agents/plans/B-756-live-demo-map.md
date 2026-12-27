# B-756 · Live demo map

One script for the live demo, and the base for the video later. Why things are the way they are, and what was dropped: `B-756-live-demo-notes.md`.

**How to read a scene.** ✓ tried with the user · ○ not tried yet. Numbers are the clicks. "Quotes" are what you say, roughly. `Code` is what you type. **Point:** what the audience should take away. **Next:** how you leave. ⚠ can't be undone in that company.

## The story
TMS Consult, an engineering firm of 250 people, and its first year on Fusion. To the audience it's always the same company.

| Chapter | Title card before it | What happens | Company used |
|---|---|---|---|
| 0 Opening | | what Fusion is | landing page |
| 1 A company arrives | | a messy spreadsheet becomes a living company | TMS Consult, opened live |
| 2 Core HR at work | Three weeks later | someone changes team: asked, approved, planned | `fresh` |
| 3 The first year | First year on Fusion | goals, plans, 1:1s, reviews: nothing typed twice | `fresh`, `planning`, `midyear`, `lateyear` |
| 4 Fair, then out | | HR checks the ratings, results go out, she reads hers | `lateyear` |

**The thread of chapters 3 and 4** is one goal of Yasmine's, "Launch the new website": added to her plan, late at mid-year, talked over in a 1:1, used in her review, there in her result.
Company "Win 20 new clients" › Karim "Double the requests from our website" › Yasmine "Launch the new website".

## Who
| Person | On stage | Email |
|---|---|---|
| Platform administrator | Fusion's own team | `admin@fusionhr.app` |
| Nadia Ferjani, the administrator | runs HR, light mode | `nadia.ferjani@…` |
| Karim Belhadj, the manager | leads the software team, dark mode | `karim.belhadj@…` |
| Yasmine Hamdi, the employee | software engineer on his team | `yasmine.hamdi@…` |

After the @: `tms-consult.test` in chapter 1, then `<copy>.tms-consult.test`. Copies today: `fresh-16`, `planning-22`, `midyear-31`, `lateyear-16`. On the laptop: `localhost:3000`, mail at `localhost:8025`, everyone's password in `FUSION_LOCAL_PASSWORD`. The live app has its own two passwords, one for the platform administrator and one for all the demo people: the user chose them and types them, and they are written nowhere. On the live app each company has its own address: `tms-consult` for chapter 1, then `tms-consult-fresh-build-16`, `tms-consult-planning-build-22`, `tms-consult-mid-year-build-31`, `tms-consult-late-year-build-16`, each followed by `.fusionhr.app`. Fusion's team signs in at `app.fusionhr.app`, and the test inbox is at `mail.fusionhr.app`, with its own login.

**Never say a month.** Each copy counts its dates from the day it was built, so mid-year may show December and the reviews too. Say "six months later", "the end of the year". Read numbers off the screen; the ones here are from the current copies.

---

## 0 · Opening
**0.1 The landing page ○** · signed out, in English
1. Top of the page, no scrolling yet; the screens beside the title change by themselves. "Fusion is HR for everyone in the company, not only the HR team."
2. Scroll slowly, without stopping, to "Start with the spreadsheet you already have". "It starts from the file a company already has."
3. Keep scrolling to "Goals in July, reviews in June": the list on the left follows. "Then it carries the whole year, from goals to fair ratings."
4. Stop at "Your people see your company, not ours", hands off: the colour changes by itself every second and a half. Let it change twice. "And each company makes it its own."
5. New address in the same tab: `app.fusionhr.app` (type it, or a bookmark). Not the page's own Sign in: that one is for companies.

**Point:** what Fusion is, before anyone signs in. The demo then does all of it for real, so don't explain the sections in between.
**Next:** "Let's open a company."
If the page fails: the sign-in page, same words. The company in its pictures is an example, not TMS Consult: don't name it.
**Not live yet (2026-12-26):** `fusionhr.app` still shows the old page. A live demo opening this way needs the new page put online first, on the user's yes. On the laptop: `pnpm --filter site dev`, port 3008.

## 1 · A company arrives

**This chapter is written for the update not live yet (2026-12-27):** the new sign-in and Home (1.1, 1.2; B-878, B-877), and rules before invitations, with Invite on Home (1.7, 1.12 to 1.21; B-780). The scenes marked ○ are written from the code and the video notes, not walked: walk them once, then mark them ✓. Scene numbers are kept, so 1.13 now comes after 1.20, and 1.14 after 1.15. The landing page, the sign-in and Home go live together, or the landing page's Sign in opens the wrong page.

### Fusion's team opens the company
**1.1 Sign in ○** · Platform administrator, "Fusion back office"
1. Email › Continue › password › Sign in.

**Point:** this door is only for Fusion's own team. Each company signs in at its own address, as Nadia does in a moment.
Don't click "Sign in to your company" under the form: it leads to the companies' page.

**1.2 Platform at a glance ○** · Platform Home
1. Top row, a card for each company that needs you, worst first: what's wrong, since when, one button. Point, don't click: Invite one, Resend and Resume act on real companies.
2. "Signed in this week", with its twelve weeks of bars, and beside it Fusion's own services: "Fusion is running".
3. Scroll to Companies: every company, its people and its modules. Stop before the list's last line.

**Point:** Fusion's team opens companies, watches over them, and helps when one is stuck.
**Next:** "A new client signed this morning." Top bar › Open a company.

**1.3 Open a company ✓** ⚠
1. Name `TMS Consult`: its address appears.
2. Modules: Core HR and Performance are already on; switch on Ask Fusion.
3. First administrator: `nadia.ferjani@tms-consult.test`; her name fills itself.
4. Preview › Invitation: the email she'll get.
5. Open TMS Consult and invite Nadia.

**Point:** one screen opens a company and hands it over. Its colours come later, from Nadia.

**1.4 The company's page ✓**
1. "TMS Consult is open", and "Waiting on Nadia to set a password". Fusion sees counts, never names or reviews.

**Next:** "Nadia just got an email." Nadia's window, her inbox.

### Nadia sets it up
**1.5 The invitation ✓** · Nadia · Mailpit
1. Newest mail › Set up TMS Consult.

**1.6 She joins ✓**
1. Her name is filled › a password, typed twice › switch on "I work at TMS Consult" (it starts off), job title `HR Manager` › Create my account.

**Point:** it still looks like Fusion's own sign-in, with a placeholder logo: the company hasn't set its brand yet. (The spreadsheet makes her Head of People later.)

**1.7 Her Home ✓**
1. The tour starts by itself; click through it.
2. Her guide: Your brand · Your people · Roles and settings · Invite. "Her whole first day, on one page."

**1.8 Your brand ✓** · guide, step 1
1. Add `TMS Consult logo.png` › Use this logo › the blue from it.
2. Sign-in › Cover › Waves › Done. Its heading: `Good to see you`.
3. Invite email › the top › Colour band.
4. Save and continue: the whole app turns from yellow to their blue.
5. First live run only, a picture for the report: in a window where nobody is signed in to TMS Consult, open `https://tms-consult.fusionhr.app` in light mode and take a screenshot with the address bar showing. It goes to Fusion 4, for chapter 6, "Fusion on the Internet".

**Point:** set once, everywhere.

**1.9 Your people ✓** · guide, step 2
1. Drag `TMS Consult - Headcount 2026.xlsx` onto the drop.

**Point:** no template. She drops the file HR already has.

**1.10 Fusion read your file ✓** · Import
1. The headers, in French and English, with Fusion's meaning beside each.
2. Three questions › Yes to each.
3. "250 people in 5 divisions." Salary and ID number stay out.
4. Review 250 people and 39 units.

**Point:** a real, messy file understood in seconds. It asks when it isn't sure.

**1.11 Before they come in ✓** · Review
1. The whole company as a chart, one card outside it.
2. Wiem › Manager unknown › Nizar Hammami (a typo in the file).
3. Ghassen, in twice › Senior Site Engineer. Khalil, no start date › Start them on today.
4. One job or two? › Make them one job.

**Point:** nothing goes in until she says so.

**1.12 Bring in ✓** ⚠
1. Bring in 249 people. Watch the bubbles fill, then "TMS Consult is in Fusion".

**Next:** the button after the bring-in, Roles and settings. "Before anyone is invited, a few of the company's own rules."

### The company's own rules
**1.15 Roles ✓**
1. Employees and Managers filled themselves from the chart. HR is empty › open it.
2. Members › A rule › Unit › HR Operations. "Anyone in our HR team."
3. Invitations and sign-in › See. "Who gets into Fusion stays with me."
4. Save: the team's faces appear.

**Point:** move into the team and you get the access, move out and it goes.

**1.14 Settings at a glance ✓** · sidebar, Settings
1. Every topic on one page. "Everything here is the company's call."

**1.16 Approvals ✓** · Changes and approvals
1. Job and unit › Waits for approval. "A manager's change comes to me first." Chapter 2 uses this.

**Quick looks ✓**, one line each, in the list's order:
- **1.17 Fields:** Add field › Skills › Seen by Managers and HR. "HR decides what Fusion keeps, and who sees it."
- **1.18 Sign-in:** "They can sign in with the company's Microsoft or Google."
- **1.19 AI:** "Nothing goes to AI unless the company says so."
- **1.20 Notifications:** "Everything shows in Fusion; the company decides what also goes by email."

**1.13 Invite ○** ⚠ · Home, the guide's last step
1. Sidebar "set up" › Home. The first three steps are ticked and Invite is open, on Home itself.
2. Everyone is picked. Show what they'll receive, in the company's colours.
3. Hold to invite 249 people: "249 invitations sent". Once only: inviting someone a second time sends nothing (B-875).

**1.21 Done ○**
1. Finish the setup › "TMS Consult is set up" › Go to your Home. "The company is ready. Now someone arrives."

**Next:** Karim's window, his inbox.

### Karim arrives
**1.22 His invitation ✓** · Karim · Mailpit
1. "Welcome to TMS Consult, Karim", with the blue band Nadia picked › Set up your account.

**1.23 He joins ✓**
1. A password, twice › Activate my account. His manager and his team's faces are beside the form, on Nadia's Waves.

**1.24 His Home**
1. ✓ The tour starts; close it. Menu under his photo › dark mode, and he keeps it.
2. ○ Same menu, language: Français › العربية, the page flips › straight back to English. "Each person picks their own."
3. ✓ Open your profile.

**1.25 His profile ✓**
1. Add his photo, save. "Not a form. He just adds his face."
2. Job, unit, manager, start date. "Everything Nadia's file knew. He typed none of it."

**Next:** "A messy spreadsheet this morning, a company in Fusion now." Card: **Three weeks later**.

## 2 · Core HR at work

**2.1 A change on the chart ✓** (step 5 with Oussama not sent yet) · Karim · `fresh` ⚠
1. Ctrl K › `org chart` › Enter. ✓ "One box finds anything. This is me, and my team." Point at Yasmine: "Remember Yasmine, we'll follow her year."
2. Around you › close the panel on the right, it hides Fatma's card. "Oussama is on my team too."
3. Drag Oussama onto Fatma Dhieb's card. Change job opens, with Fatma as the manager. "You can just drag people."
4. In that panel type `Promoted to Senior Software Engineer from 1 February`: AI fills the job, the date and the reason.
5. Check it › Send for approval. "It goes to HR first, because Nadia said so on day one."

**Point:** a change in a drag and a sentence, and the company's rule holds.
**Next:** Nadia's window.

**2.2 Nadia approves ✓** · Nadia · Home ⚠
1. Karim's request is first on her Home › Approve.

**2.2b Everyone ✓** · People
1. Table: "Everyone, the way HR works with them." › Cards: "And how everyone else sees them."

**Maybe, to decide in the rehearsal ○:** Overview › Growth › Replay, the company from its first people to 250. If it goes in, skip the past in 2.3's Replay.

**Next:** "Here's how they fit together." Sidebar › Organization.

**2.3 The organization over time ✓** (not seen with Oussama)
1. Replay: from the first day to today, then past today. "And this is what's planned, like the change I just approved."
2. List, in passing. Then Plan: Salma Daoud's move, then Oussama's. "Everything that's coming, in one place."
3. Oussama's card › the profile as of 1 February: senior, on Fatma's team. "The file already knows."
4. Today: the change shows as coming up.

**Point:** the past, today and the plan, from one approval.
**Next:** "Now the part every company dreads: the performance year." Card: **First year on Fusion**.

## 3 · The first year

**3.1 Setting up the year ✓** · Nadia · `fresh` ⚠ at the launch
1. Home › Set up your first year. When: Fusion's dates, kept.
2. Who's in › Tree › Nizar Hammami › leave him out (249 to 248). "Nizar is at a client this year, so he's out. His team isn't."
3. Teams › Project Management › leave it out, then bring it back. "A whole team is one click." **Check it says 248 again.**
4. Company goals:
   - "Keep every site safe", from an idea. Owner Wiem Chebil.
   - Write your own: `Win 20 new clients`, a number, 0 to 20 `new clients`. Owner Rym Bouslama.
   - "Go paperless on every project", from an idea. Owner Riadh Ghanmi.
5. Hold to launch: "248 people are told".

**Point:** the year starts from people Fusion already knows.
**Next:** Karim's window: the launch reached him.

**3.2 The team's goal ✓** · Karim · `fresh`
1. Home › Write the team's goal.
2. Under "Win 20 new clients": `Double the requests from our website`, a number, 50 to 100, `requests a month`. "Karim's team runs the website, so their part is to get twice as many people to contact us."
3. How your team sees it › Publish to your team.

**Point:** the company's goal becomes a team's goal in one move.
**Next:** card: **Twelve days later**.

**3.3 Her plan ✓** · Yasmine, then Karim · `planning` ⚠
1. Yasmine, Home › Write your plan. "She's already got two goals. The one that matters is missing."
2. The dashed share under Karim's goal › first idea, "Launch the new website" › Use it › its Milestones › Add to your plan › Send to Karim.
   If the idea doesn't show, type it, 25%: `Agree on the design`, `Build it`, `Go live`.
3. Karim, Home › Plans to approve › Yasmine. Open the new goal, point at Send back ("if something was off"), then Approve.
4. Home › Your team's goals: his goal, his people's under it, Yasmine's approved. "His whole team, lined up behind one goal. Now the year starts."

**Point:** AI starts the plan, she decides, he approves from Home.
**Next:** card: **Six months later**.

**3.4 The year happens ✓** · Yasmine, then Karim · `midyear` ⚠
1. Yasmine, bell › click Karim's card (not its button) › her year so far. "She has done 35% of her plan. By today Fusion expected 51%, from her dates. The lines show which goal is holding her back."
2. Update progress › tick the first step (0 to 30%), keep At risk › `The design took longer than planned, but it's done. I'm building it now.` › Save update. "And Karim has his answer."
3. Same panel › Ask for feedback › Ines Mejri: `What would you change in the new website before it goes live?` "Ines answers in her own time." You'll see the answer in the review.
4. Karim, Ctrl K › `Who on my team is behind on their goals?` › Enter. "The same box takes a question. And there's Yasmine, who just answered him." Slow? Close it and go on.
5. Performance › 1:1s › "Talk to Yasmine first" › Open 1:1. Her late goal and her note are already there. "Karim didn't prepare any of this. A review shouldn't be the first time you hear you're behind."
6. Add a task: `Choose the project photos for the home page`. Her name and the date are filled in.

**Point:** the year is talked about while it can still change.
**Next:** card: **The end of the year**.

**3.5 Reviews ✓** · Yasmine, then Karim · `lateyear` ⚠ "Nadia opened the reviews this morning."
Yasmine, her self-review:
1. "Launch the new website" › Pick what to mention › tick Ines's answer and her own note › Draft from both › Next. "She doesn't have to remember her year. Fusion kept it, and she picks what matters."
2. "What do you want to learn next?" › tick the web design note › Draft from this.
   AI slow? `Web design. Karim asked HR for a course, and I'd like to start it early next year.`
3. Skills: Technical Rigour Exceptional, Safety First Effective, Client Communication Strong.
4. Your year overall: Strong › Send to Karim.
   **Off stage, now**, on the laptop only: run `fill-karims-answers.mjs <copy>`. On the live app, Karim types his two other answers in step 6.

Karim, his review of her:

5. Bell › Yasmine submitted. "Karim knows right away." Scroll past her goals and answers.
6. "What should they keep doing?" › Write › tick one card › Draft from this one.
   Live app, the other two: `I'd like you to lead a bigger project next.` and `You follow the rules on every visit.`
7. Ratings, her picks shown beside his › her year overall › her potential › Submit.

**Point:** reviews written from the year, not from memory.
**Next:** Nadia's window.

## 4 · Fair, then out

**4.1a Calibration and results ✓** · Nadia · `lateyear` ⚠
1. Performance › Year: the whole year on one line. Point at Oussama's card, no click. "Remember the move to Fatma's team? Fusion noticed, and asks who should write the review."
2. Open calibration. "Nadia doesn't read 196 reviews. Fusion found the 7 that don't add up. HR calls this calibration."
3. Fatma Dhieb: "Rated at the top, but the goals only reached 34%. Is that fair?" › Change it › Effective › `Good year for the team, but only a third of the goals were reached.`
4. Next: Rayen, the opposite case: rated low, 91% of the goals reached › Keep. Syrine Khalfaoui, the same › Keep. Thomas Lefèvre's four, "Thomas rates higher than other managers" › Keep all 4.
5. Hold to release: "196 results are out" › See the results.
   Stay on this page until the count finishes, it looks best. If it stops midway, come back to the Year page and release the rest (B-869, fixed; not tried on the live app yet).

**Point:** fair from one manager to the next, before anyone sees a result.

**4.1b Insights ✓** · it opens on Performance
1. The headline: "196 people have their results, and the year's goals reached 80%."
2. "Win 20 new clients" › Karim's goal › Yasmine's website, 100%. "14 of 20: we're behind, and I can follow it from the company down to one person's work." Close.
3. Scroll: "How the whole company was rated" › By department › By time here › down to the end.

**4.1c Reports ✓**
1. Saved reports: "Any report can be saved, and she chooses who can see it."
2. Ratings by department › Rating › Outstanding and Exceptional: "Who were our strongest people this year? Two clicks." Point at Export.
   Don't save, and don't group by Time.

**Next:** Yasmine's window.

**4.2 Her result, the ending ✓** · Yasmine · `lateyear` ⚠
1. Close the anniversary bubble. Home › Read it: "Strong", and she and Karim agree.
2. Play my year: the faces and what each one said, ending on the live website. "She wrote this goal at the start of the year. Everything people told her along the way is still here."
3. Scroll to What's next for you › Make it a goal, on "Where Karim sees you grow".
4. Acknowledge, the last click of the demo.

---

## Spare, if there's time or a question
**3.0 How people are reviewed ○** · Nadia · `fresh`, before 3.1 · Settings › Performance
1. Rating scale › + after Exceptional: `Outstanding`, `Set the standard the whole company works to`.
2. Competencies › Software › Add `Client Communication` › Draft one box with AI. "Goals are what people did. These are how they work."
3. Reviews › Calibration on. "HR checks ratings are fair before results go out."

**Short of time?** Skip, in this order: the quick looks (1.17 to 1.20), Ask Fusion (3.4, step 4), Everyone (2.2b), Reports (4.1c). Keep 1.16: chapter 2 needs it.

**If they ask**
- *Why aren't her growth goals approved or weighted?* So people can pick something they aren't good at yet, without it counting against them.
- *What can Fusion's team see of a company?* Counts, never names or reviews (1.4).
- *How is each company's data kept apart?* · *Is there a history of changes?* Answers to write.

## Before the demo
**Days before** (Fusion 1 runs restarts and builds; each needs the user's yes)
- [ ] Clean copies, their dates moved to that day: `demo-copy.mjs restore all`, then `restore midyear --day <yesterday>`. Seconds, and everyone signs in again. If restored the day before, `lateyear`'s reviews open by themselves the next working day. Only a change to the story or the database needs a new build and save (`data/README.md`).
- [ ] No copy may hold the plain name TMS Consult: `demo-preset.mjs front none` (already so on 2026-12-24). To play chapter 1 again on the laptop: `delete-company.mjs "TMS Consult"`, which deletes every company with that name. Today that is the video's company, so only with the user's yes.
- [ ] `seed-platform-roster.mjs`, so Platform's companies look recent (1.2).
- [ ] Workbook, logo and Karim's photo on the desktop: `make-walkthrough-import-files.mjs tms-consult.test` writes them to `data/demo-presets/.work/walkthrough/`; copy the three over. On 2026-12-25 the desktop still has the 28 November workbook, which has none of the problems 1.11 fixes, and no photo.
- [ ] Spare company for the import, under a second name.

**The same day**
- [ ] `lateyear`, as Nadia: Year › Open reviews today. Leave Oussama's question unanswered.
- [ ] Then, in order: `start-yasmine-self-review.mjs <copy>`, `meanwhile-lateyear.mjs` (everyone else's reviews), and open Yasmine's review once.
- [ ] A terminal ready with `fill-karims-answers.mjs <copy>`: laptop only, nothing runs on the live app.
- [ ] Every sign-in ready, on the right page (see Rehearsing on the live app).
- [ ] Nadia's notification sound off. No AI use that morning.

## Rehearsing on the live app
The rehearsal is on the live app, not the laptop (user 2026-12-24). No list of runs, no extra tools: we click through this map in order.

**Where it stands (2026-12-25).** The 15 companies are on the live app since 2026-12-24 13:06, and it runs `1112735d` since 2026-12-25 13:10: the four copies, with `lateyear`'s reviews already open and written for 195 of 247 people, and eleven client companies. The laptop scripts under "Before the demo" are done for this set, so don't run them again for a rehearsal. Until the next update the live app still has the old order, Invite before Roles.

**Start, or go back to a clean start** (the user's yes each time; it erases everything done on the live app since)
1. Only the first time, the user types the two passwords: `pwsh -File deploy/laptop.ps1 -Owner fusionhr.app`.
2. `pwsh -File deploy/laptop.ps1 -PutBack fusionhr.app`. It sends the packed set again and removes the company chapter 1 opened.
3. Wait for "The test inbox is empty", about two minutes after Fusion is back. An invitation sent before that is deleted with the rest.
4. Everyone signs in again.

The packed set keeps its dates. From 28 December, Kova Auto Parts' invitation in it has expired, so Fusion's Home (1.2) changes. New dates mean preparing again ("Before the demo") and packing again with `live-set.mjs`.

**Who signs in where.** Three windows that don't share sign-ins (separate browser profiles). Sign in when a chapter first needs it, then stay signed in. One Fusion tab per window.
| Window | Address, before `.fusionhr.app` | Chapters |
|---|---|---|
| Nadia's | `app`, as the platform administrator | 1, first scenes |
| Nadia's | `tms-consult`, from her invitation | 1 |
| Nadia's | `tms-consult-fresh-build-16`, then `tms-consult-late-year-build-16` | 2 and 3, then 4 |
| Karim's | `tms-consult`, from his invitation, then each copy as its chapter comes | 1 to 3 |
| Yasmine's | `tms-consult-planning-build-22`, `tms-consult-mid-year-build-31`, `tms-consult-late-year-build-16` | 3 and 4 |

**How to lead it.** One step per message, starting at 0.1. Each message gives the window and account, the address if it changes, the clicks, what to type, and the line to say. Call scenes by their title, not their number. The user clicks and types the passwords; wait for them before the next step. When something is off, correct the map right there and put app problems on the board.
- A mistake before a ⚠: refresh. After a ⚠: carry on. Send everything again only if the user wants another go.
- The import (1.9 on) and the AI drafts use the same free daily AI allowance as the laptop, so don't film and rehearse on the same day.
- Mails can arrive during a run: open them by subject if the newest isn't the right one.
- Ask at "Maybe, to decide in the rehearsal" (Overview › Growth, chapter 2).

**Seen in the trial on the laptop, 2026-12-24** (`lateyear`, only looking)
- Yasmine: one goal, one question and four ratings left; Ines's answer and her own note are there to pick.
- Karim: her review is open and waits on hers. It shows "0 of 3 colleagues answered", which is normal.
- Nadia: "Who reviews Oussama Gharbi?" on the Year page, 7 ratings to check, and Insights, which says "90% of goals are on track" until the results are out.
- The new invitation page, on Kova Auto Parts: name filled in, "I work at" off.
- All four copies open their own sign-in page.

**First, before 0.1:** in Nadia's window, open the test inbox (`mail.fusionhr.app`) and sign in to it. Then 0.1 and 1.1 in that same window. Karim's window gets the inbox just before 1.22, His invitation.

**In the break before chapter 2, two quick checks** (the user signs in)
1. A sign-in: Karim, on `tms-consult-mid-year-build-31`.
2. Ask Fusion, there: Ctrl K › `Who on my team is behind on their goals?`

**Not tried on a packaged Fusion yet, so watch these**
- Sending Yasmine's review, then Karim's, and his bell.
- Any AI draft, Ask Fusion, or the import's reading of the workbook.
- Changing a rating, releasing the results, then the "196 people have their results" headline and Yasmine's result.
- Opening TMS Consult, its new address and its invitation mails.
- Launching the year with Nizar left out. A draft kept in between can now be launched too (B-872).
- Reports, the click on Rating: the old sentence stays until the new answer is there.
- Calibration may say 195 where the Year page says 196 (B-873): say the number on the screen.
- Staying signed in to several companies in one window.

**Known:** Nadia's Home in `lateyear` says "115 people don't have Fusion access yet". It looks like the 115 people who left are counted. Not part of a scene; Fusion 1 has it.

## Can't be redone
Every ⚠ spends that copy: once clicked, put the copy back to play the scene again: on the laptop `demo-copy.mjs restore <preset>`, on the live app the whole set (above). Everything done in it since is gone, so replay what comes before the scene too. None is spent today. Chapter 1's company has no saved copy: on the laptop, delete it and open it again.

## To settle
- **The company's name.** Two companies can't share it, so the sidebar says "TMS Consult · Mid-year" and so on in chapters 3 and 4. Only one copy at a time can carry the plain name, and people must sign in again to see it.
- People's photos load slowly (B-815).
- Real mail or Mailpit on the day (B-767), Microsoft sign-in connected or only shown (B-546).
- Karim's window beside Nadia's, or switched.

## For the video
The video is recorded straight from this map: same scenes, same story. Pace and framing are free to change where the video benefits.
