# BACKLOG — the board

Open work only. Agents keep it current from the conversation; closed items leave the board and live in `LOG.md`.

| Lane | Meaning |
| --- | --- |
| In progress | An agent is on it (mirrors `STATE.md` Active work). |
| In review | Done, but only a human eye can tell if it's right. Says what to look at. |
| Ready | Agreed and actionable, in priority order. |
| Needs discussion | Not actionable until talked through. |

**Items**

```md
- [ ] **B-NNN** One-line outcome · Area · YYYY-MM-DD
      Context, evidence or "Look at: …" on indented lines. Links: [plan](plans/B-NNN-slug.md)
  - [ ] **B-NNN** A concrete piece of the parent
```

- **Hierarchy:** a parent is an outcome the user would recognise; children are its pieces. Two levels by default, three only when it helps. Agents split, merge, reparent, reorder and retitle freely; IDs never change.
- **IDs:** unique, never reused; next is one above the highest ever used (check `LOG.md`). **Next ID: B-482.**
- **Review gate:** only noticeable, judgment-dependent work goes to In review. Evidence-settled work (backend, refactors, config, small or as-asked fixes) closes straight to `LOG.md` with ○.
- **Closing:** user approval in conversation (or a ticked box) closes ✓; a complaint becomes a Ready child and the parent stays In review.

## In progress

## In review

- [ ] **B-448** Insights' pickers, built 2026-11-13: People takes a past month (the twelve before this one) as well as a year, and a scope (a department, by each person's stretches there, or a manager's people, everyone under them on the day shown); Performance's scope offers a manager's people beside the units, and the people behind any figure follow it · Insights
      Look at `http://localhost:3000/core/insights/people` as Amira Khelifi, the administrator, on `midyear` (`amira.khelifi@midyear-14.example.test`, local password): Who › a department, then Mariam Gharbi's people; the period › End of a past month. Then Performance: the scope › Mariam Gharbi's people, and open a figure.
      Not built: a range of months (D-88's "or a range"); People's figures are read on one day, so a range only means something for joiners.
- [ ] **B-444** Carried goals say where they came from (D-83), built 2026-11-13: a goal carried into next year's plan reads "Carried from FY2026 · 66% there" under its measure, on Goals › You and in the plan panel; the plan's goals carry `carriedFrom` (the earlier year's name and the goal's progress there) · Performance
      Look at it after a year launches with unfinished goals: on `nextcycle` as Amira Khelifi, the administrator (`amira.khelifi@nextcycle-5.example.test`, local password), Launch FY2027 from Set up the year (this spends the preset: `demo-preset.mjs reset nextcycle` rebuilds it), then Aicha Bouazizi (`aicha.bouazizi@nextcycle-5.example.test`) on Goals › You. No screen taken (launching would spend the demo preset).
      Beyond the item: no stripes on the carried goal's bar; the line says it in words instead.
- [ ] **B-405** The Year page's leftovers, built 2026-11-13: while plans are written and the company has no published goal, the administrator's next step is Set the company's goals (last year's that came along, "Use these three" publishing them as they are, or Write new ones); goal updates in four columns (this month, last month, earlier, never; by 30 and 60 days); a manager's team by goal state with the goal in trouble under each name · Performance
      Look at `http://localhost:3000/performance` on `midyear` as Amira Khelifi, the administrator (`amira.khelifi@midyear-14.example.test`, local password), then as Mariam Gharbi, a manager (`mariam.gharbi@midyear-14.example.test`). Screens: `plans/B-405-screens/year-amira.png`, `year-mariam.png`.
      Not screened: the company-goals step (it shows right after a launch, before any company goal is published; `nextcycle` after Launch FY2027 shows it and spends the preset).
- [ ] **B-465** A step's count opens its people, built 2026-11-13: the count (and "and N more") opens a panel of everyone in that column with where each stands and their review once there is one; a face or a named row opens the person's page in Core HR · Performance
      Look at the same page as Amira Khelifi: click 93 or 6, then a face. As Mariam Gharbi, click a name under Your team.
- [ ] **B-406** AI starters for an empty plan (D-59), built 2026-11-13: Goals › You offers up to four goals to start from under an empty plan, from the person's job and the goals above them; Add opens the goal composer filled in, marked as suggested, nothing saved until they add it · Performance
      Look at Goals › You on `planning` as someone with no plan yet, with AI on. No screen taken (it calls the model).
- [ ] **B-435** Performance without the year in the top bar, built 2026-11-13 from the picks ([explorer](https://claude.ai/artifact/1DJxkC6SuZv2RhLS3p4DR6), answers in `plans/B-435-bar-values.answers.json`): the top bar carries no year, phase or dates; the Year page's title picks the year (a switch beside FY2027 when there is more than one); an ended year shown while another runs gets a band across the page with Back to FY2027 · Performance
      Look at `http://localhost:3000/performance` as Amira Khelifi, the administrator (`amira.khelifi@midyear-14.example.test`, local password): the switch beside FY2027, pick FY2026, then Goals. Screens: `plans/B-435-screens/year-picker.png`, `goals-last-year.png`.
- [ ] **B-430** Settings › Values as a card per value, built 2026-11-13 from the pick: how often praise named it this year with a bar per month, and the latest praise that did; a value nobody named yet is an outline · Performance
      Look at `http://localhost:3000/performance/settings/values` as Amira Khelifi. Screen: `plans/B-435-screens/values.png`.
## Ready


- [ ] **B-481** Goals for an ended year still offers "Add a company goal" (and the unit tab its add): an ended year is read-only, so its pages offer nothing to add · Performance · 2026-11-13



### After the walkthrough (B-331): three stacks, in order (Performance, Fusion-wide, Core HR; STATE queue rows 13 to 21)

From B-331's walk (2026-11-09; the user's words, step by step, in `design/walkthrough-2026-11-09.md`; the B-numbers on notes trace to them). One item per surface: notes are evidence for rethinking the surface as a whole, not a list of fixes; functions sit apart from visuals. (D) = needs discussion.

- [ ] **B-479** Performance leftovers: what's left of the redesign (B-390, built and accepted slice by slice, closed 2026-11-13), small pieces and two pages to draw, to take as a whole · Performance · 2026-11-13
  - [ ] **B-406** Goals' pages, still left: a unit with no goal under a company goal as an outline with Nudge (D-98). Found 2026-11-13: Performance knows no unit's head (Core HR's unit context carries none), so it needs which units count (departments, as Insights reads them), the head from the year's people (whoever in the unit reports outside it), a nudge of its own with its notification words, and a check that the head may set the unit's goals; the plan page a manager approves on keeps its older layout (only "Changed since you asked" is new); the AI starters (built 2026-11-13) read the job and the goals above, not yet the person's 1:1s (D-59 names them); wording keys of the deleted My plan page and Organization-direction list still in `plan.json` and `goals.json` · Performance · 2026-11-10
  - [ ] **B-425** 1:1s, left from slice 6: the 1:1s list page keeps its older layout (only the calendar link is new); port the drawing (`archive/plans/B-412-goals-conversations.html`) · Performance · 2026-11-11
- [ ] **B-397** Stack 2 · Fusion-wide · Shell, `@repo/ds`, all our apps · 2026-11-09
          Decisions and rules are settled first, on their own page, per situation: [page](https://claude.ai/artifact/Kq91ddwjiTPb4BrEEVzCLF), [plan](plans/B-397-foundation.md), waiting on the user; applying them to Core HR comes with B-396; Home after Performance, since it surfaces what matters from both.
  - **Foundation**
    - [ ] **B-480** The top bar across Fusion: breadcrumbs for the whole app or none, and where a module's context (Performance's year) lives; the user, 2026-11-13, on B-435: "if we are to choose breadcrumbs in the top bar they have to be for the whole app, so that's why the year being there introduced inconsistencies; the bigger question is about the top bar, breadcrumbs and year architecture". Performance now shows no year in the top bar (B-435); Settings and year setup still show crumbs there · all our apps · 2026-11-13
    - [ ] **B-418** Sections' edges lined up (D-95): every page's sections share edges with no gaps or misalignment, by arranging content, never filler (the colour half, nothing brown in light mode, was accepted with B-370 on 2026-11-13) · all our apps · 2026-11-10
          The user, at 3e (the Insights charts in light mode): "I don't like that the right bar graphs and some stuff is colored brown … no empty spaces or misalignment in the edges of sections". The colour went in with B-370 (In review); the edges rule is held in every Performance slice and in B-396's Core HR pass.
    - [ ] **B-376** Empty states across the product are mostly bad: grey words in a box ("No cycle", "No review", "Nobody is starting soon", the Organization Plan); give them real design · all our apps · 2026-11-09
    - [ ] **B-379** Loading shapes across the product: almost every surface shows a loading shape that doesn't match it, at least on first load (Home, Brand, the import, Organization, Roles, …); one pass over all of them · all our apps · 2026-11-09
    - [ ] **B-347** No AI tells: no em dashes anywhere (browser tab titles first), no "100 people · 42 units" style stat lines strung with dots (show the information another way, if it's needed at all), no fluffy wording ("the whole story" for a link to the Job tab: say it straight), and a sweep for the other tells · all our apps · 2026-11-09
    - [ ] **B-373** One way to show an entity's details: today a person, a unit and others each open in a different kind of panel; move them all to the Make a change panel's template, the one the user likes · Core HR, Shell · 2026-11-09
    - [ ] **B-382** A person's photo wherever they appear: Mariam's photo shows on her page but not on the Administrators card (initials there); about 40 of 45 avatar uses in Core HR, Shell and Performance pass no photo, and some lists (role faces) don't send one from the server · Identity, Core HR, Performance, Shell · 2026-11-09
    - [ ] **B-394** Optimistic updates across the product: what the user just did shows at once and rolls back only if the server refuses (seen: the org chart showing the old hierarchy for a second after a move, invitations not visibly taking effect, flicker after Next in cycle setup) · all our apps, `@repo/api` · 2026-11-09
    - [ ] **B-375** Facet filter buttons (the filters used across the rebuild, liked): on hover the background's radius doesn't match the border's · `@repo/ds` · 2026-11-09
  - **Shell surfaces**
    - [ ] **B-333** The invitation page (`/activate-invitation`): rethink the page as a whole · Shell · 2026-11-09
          Notes: the "Do you work here?" choice wants to be simpler, friendlier, more compact (B-333); answering yes adds the job title field and the left column jumps with it, the columns must be independent (B-334); the left column's logo and name block is weak, its background empty and boring (a photo or a better pattern), the plain "Fusion" mark (B-335, see B-332); black fields on black, fills changing inconsistently, the page taller than the screen (B-336). The employee's variant (Mariam's) fits the screen without scrolling: keep every variant within it.
- [ ] **B-396** Stack 3 · Core HR after the walk · Core HR · 2026-11-09
          Functions apart from visuals (user, 2026-11-09). The surfaces follow B-397's foundation once it's decided in B-390's first chapter.
  - **Functions**
    - [ ] **B-245** The import groups titles into job families when the files have no family column (D-23 widened the AI to it): suggestions marked with the sparkle, each family changeable on the chart's Jobs view · Core HR · 2026-11-01
  - **Surfaces to rethink**
    - [ ] **B-352** The import (What Fusion understood, then Review, `/core/import/{id}`): functionally right, but reads as AI-made, unclear about what to do, not the friendly BambooHR-like direction; redesign both pages, canvas first (accepted in B-186 from a drawing, now rejected on taste) · Core HR · 2026-11-09
          Notes, What Fusion understood: loading shape (B-353); header: a light title, both file names shown sloppily, four competing actions, disabled "Show the changes", "Add files", plain-text "Start over", "1 question" (B-354); unclear whether a column chip like "Unit code" is matched or waiting, what each button does (B-355); the file icon + file name headings, tables stuck at 3 rows (B-356); the Grade question takes effort, the warning icon, "Fusion's lean" means nothing to a user or a demo audience (B-357, B-368); "3 people who have left" unexplained (B-358); "Show the changes" doesn't say where it leads, an org chart link made it look like the chart (B-359); "Across the files" looks straight out of ChatGPT (B-360).
          Notes, Review: a file name as the page title, file and "Matched by work email" badges, the yellow question count (B-362); scattered cards on the right, a whole card for the "Changes apply from" date, the checks' icons, the two-start-dates check about the signed-in admin reads awkwardly (B-363); the left column named after a file, "New 99", every row "Starts <date> · <name>'s team" whatever it means, past or future unclear (B-364); all 99 rows at once, a very long page; the "Changed 1" part works (B-365); "Bring in 100 changes" unclear (B-367).
          Notes, Bringing in and done: the progress and the counts work and are the good part; make them the wow (bigger bubbles that float with more life, numbers to match, more central); the line above the title with its check mark (date and files) is a poor choice; once done, "Next: invite your people" and "Worth a look" appear, the latter generic, with "left out for things you decided instead of the files" making no sense; the admin has nothing to do but watch and pick one of two buttons, so if the page exists to mark the finish, maximise its visuals.
          Direction agreed for the done page (user, 2026-11-09: "yeah, exactly", details later in the redesign's drawings): the counting bubbles settle into a live, compact org chart (top levels, fixed frame, full chart as a quiet link on it) as the proof; one action, Invite your people; the data gaps (no email, no place) move to the invite step where they matter.
          Bug to prove gone after the redesign (B-366): choosing "Add PGC as a new unit" reloads the card with that choice selected plus an unselected "PGC · Fusion's lean · closest".
    - [ ] **B-371** Organization (`/core/organization`: People chart, Structure chart, List, Plan): rethink it as one surface, built on the People chart, which the user prefers (its controls, filter chips, links) · Core HR · 2026-11-09
          Notes, both charts: the loading shape doesn't match; header and actions are fine, but Structure has Add unit, Import, Export, Manage unit types and People has none, though the import treats both alike; both headers the same, search on the left, a search as capable as the top bar's (fixed, no expanding animation); maybe move between Structure and People seamlessly; a subtle grid behind the chart; the chart fills the content area's height; an administrator, or anyone with nobody around or under them, starts on the whole company. Selecting a person in the chart (found with its search) should offer what can be done for them, e.g. invite them if they aren't yet; the user's first instinct when asked to invite Mariam.
          Notes, People chart: dragging a person under someone else works after a lag and opens Make a change; after saving, the old hierarchy shows for a second before the new one; picking a population with the filter chips should zoom and pan to it; dragging should show the card moving live, like Structure does.
          Notes, time for a manager: Mariam has Replay and the date on Structure but not on People; by design only HR moves time on the People chart (`canMoveTime` in `organization-place.tsx`), as people's past and future is HR's to see. Unexplained, it reads as a bug; (D) whether a manager may move time over what she already sees (her team), or the control says why it isn't there.
          Notes, Structure chart: opens compacted, showing only a few; decide how much to show without overwhelming (it does include the top levels, so maybe fine); its expand and collapse is jittery, reuse People's.
          Notes, List: follows the same header; enable drag and drop and the functions the charts have.
          Notes, Plan: the empty state is a wide empty block with a title and a two-word subtitle, embarrassing; a planned move's row carries the information but has lots of dead space on the right, and "Open one to see on the org chart" says in text what the design should show; redesign.
      - [ ] **B-420** Structure and List follow the slider without a request per date, as People does since B-419: each date still reads the hierarchy and the staffing (two requests, ~450 ms each through the dev shell), so dragging and Replay wait there; give them the dated history too, or fold it into B-371's one surface · Core HR · 2026-11-10
    - [ ] **B-374** People and invitations (`/core/people`, its Invite drawer): rethink the page and the drawer as a whole · Core HR · 2026-11-09
          Notes, People: after the import the admin wants to see the people just brought in, not a drawer opened over them; open on the cards view rather than the table; the table itself is good, the filters are good, but it doesn't show people's job titles at all; the Manager cell should open the manager's page (today the whole row opens the person); Add a person is mostly good; low priority: its team section could borrow the People chart's cards; the new person's manager got an email (and likely a notification) on save; the search should be the same capable search as the charts'; the tabs above the table have no business there, the filters can do their work, and then cards and table share one search and filter bar (one reusable piece in code too); when nothing matches (e.g. Starting soon) the awkward box with grey "Nobody is starting soon" is bad.
          Notes, Invite drawer: its header (the stock icon, default-font title) looks bad; Who (everyone, managers first, choose) is the right idea, the radio choice looks poor; Choose should be a real multi-select combobox using the people picker that shows more about each person, the selection obvious (today only a name and avatar in a fixed list); When is a wide row for a small two-option switch, the date picker filling the space only on Later; the next section's title makes no sense, and the section titles don't follow the type scale; "Invite joiners on their first day": invite them to what, isn't this the invite?; "Remind people after 3 days": what reminder, another email?; showing the email as it will look is a good choice, what's around it isn't.
          Notes, inviting one person: a person's page offers no way to invite them; the table's row menu does; on the cards the mail icon opens the mail app (fine for emailing someone day to day), and the invite action uses the same envelope icon: give inviting its own icon, about joining Fusion rather than sending an email, everywhere. Notes, after sending: the drawer closes and nothing shows the invitations taking effect; the admin has to page through or search for the people just invited;
    - [ ] **B-380** Roles (`/core/settings/roles` and a role's page): functionally very good, the design lacking; the list needs polish, a role's page a rethink of its layout · Core HR · 2026-11-09
          Notes, the list: good enough at first glance; the empty top-left cell should say what the rows and the columns are; a legend somewhere should explain what the cells mean.
          Notes, a role's page (Manager): the two columns aren't bad in themselves, the way they're used is; Who has it: a stranded "Anyone with a team" select, a stranded "+ Person" across a huge empty space, a rule line "1 of 1" that makes no sense, Show them / Hide them for no clear reason: right functions, confusing UI; What managers can do: good, the selects inside the sentences especially, but the whole right side of the card is empty.
          Notes, who holds what: the user concluded Amira, the administrator, had no administrator rights and that nobody did; she holds Administrators (the data says so), but the column reads "Protected" with a small face and "1 of at least 2", never her name. HR starts with nobody, not even the administrator, which surprised the user; an administrator already does everything HR does, so granting her HR changes nothing: the page should make both obvious.
          Notes, Administrators page: the Who section is good (Amira's card clean, the empty second-administrator card and its call to action clear); a whole History card is questionable; the page is two columns with the right one always empty, content over ~70% of the width, still empty after adding a second administrator (Mariam); the empty "add" card in a two-column grid leaves a dead cell.
          Notes, adding an administrator (and roles in general): only people who have accepted their invitation can be picked, so in a new company the choice is tiny (here only Aicha); (D) whether a role can be given to someone invited and take effect on acceptance. Adding an administrator doesn't deserve a whole drawer: a polished modal.
    - [ ] **B-384** Approvals (`/core/settings/approvals`): unclear what each switch does and who does what; "Place · waits for approval" only says it once on; "Who approves" is a stranded card at the bottom that doesn't say where the list comes from (whoever holds Approve changes for the whole company in Roles: today the two administrators, the same people for every kind of change); rethink the page · Core HR · 2026-11-09
    - [ ] **B-385** Changes and approvals (`/core/changes`): the flow works (the bell rang for Amira, its notification opened this page, Approve went through, the request moved to Answered); the page doesn't: empty Waiting looks empty, the Waiting/Answered tabs look bad (filters, as on People), the design reads vibe-coded; rethink it · Core HR · 2026-11-09
    - [ ] **B-386** Change history (Settings › Change history): the content is good, complete and tagged; the page is one of the ugliest in the product; redesign it · Core HR · 2026-11-09
    - [ ] **B-339** Brand (`/core/settings/brand`): rethink the page as a whole · Core HR · 2026-11-09
          Notes: the loading shape doesn't match the page (B-339); from the guide it opens inside Core HR with its sidebar suddenly full, unclear where you are (B-340); previews should show rich, plainly sample content rather than the company's empty state, previews in general (B-341, reverses B-249's stand-in decision); the logo upload should reuse the profile photo editor, crop and position (B-342).
  - **Surfaces to polish**
    - [ ] **B-377** Person page (`/core/profile`, `/core/people/{key}`): liked ("doesn't look bad", the hero "good, I like it", the photo editor "phenomenal"); polish, not a redesign · Core HR · 2026-11-09
          User 2026-11-09 (colour study): the right column split into separate cards is the old layout tweaked, "no bold design decision whatsoever"; the polish may need a bolder layout (note under D-32).
          Notes, Overview: section titles (About, Performance, Job and history, …) in the Fusion serif, their content not; what people write themselves (About, …) shown in quotes, in the serif; About's and Performance's empty states (B-376); "the whole story" → plain words (B-347).
          Notes, left rail: direct reports fine, "+X more" should load the rest; hire date, email and place facts plainer than they should be.
          Notes, Job tab: good; the Job section lays out three facts then one alone on the next row with dead space: rethink sizes and layout to fit; Employment and History fine. Personal and Performance pass with the general notes.
          Notes, photo: allow 8 to 10 MB, not 5; the pictureless avatar's ring is lost once a photo is set: keep a ring, accent to start, maybe (D) the base for a status (online/offline or wider); in dark mode the change-photo button is see-through, keep light mode's.
    - [ ] **B-372** Make a change panel (people, from a person's page or a chart drop): liked and reused in the right places ("looks clean", "works"); polish its weak spots, not a redesign · Core HR · 2026-11-09
          Notes, Describe it: drop the example placeholder and leave "Describe it"; say, without more words in the field, that AI drafts the change, and while it drafts say what it's doing (the spinner shows something is happening, not what); the sparkles beside the fields it filled are good.
          Notes, the drafter: it shouldn't depend on the user remembering exact job titles, places or employment types; read what they probably mean (the user has the last word anyway).
          Notes, the fields: the repeated edit icon beside each field is ugly, use another.
          Notes, Reports to: the user couldn't tell what it is: the current manager (Mariam) shows faded above an empty picker that only means "a new manager", so it reads as unselected; "Leave without a manager" on its own row belongs at the right of the Reports to title; 
          Notes, a manager proposing (Mariam): the panel saved without asking for Reports to and scheduled the move straight away, saying nothing about approval. That is the company's setting: every approval type starts off (Settings › Approvals: job, manager, place, leave, leaving, home address all not required), so a new company's managers change their people directly. (D) whether a new company should start with approvals on for managers; either way the panel should say whether the change waits for someone or applies.
          Notes, with approval on: the "Amira or another approves" section and its note "Your company approves place changes" look good; keep it compact when several kinds of change wait. A second change on the same date is refused only after pressing send ("Aicha Bouazizi already has a change on 1 December. A new change has to come after it."): say it when the date is picked, and offer to open the existing change.
          Notes, Set leave: the date chips are unexplained shortcuts (From: next Monday or the Monday after; Until: the Friday that ends one or two weeks, or Not known yet); the user couldn't tell what they were for; say it through the design (e.g. "1 week", "2 weeks"). From and Until as two sections with two pickers say one thing: use one date range picker (shadcn-based, e.g. ReUI's). The "Also changes" block is a wall of text nobody reads (where it shows, that Performance carries on): say only what must be said, or nothing.
          Notes, End employment (lower priority): for a manager with three people, the panel shows one "Reports go to" select and then the same select again per person; picking the top one doesn't change the others, so it's unclear whether it's a shortcut for all; the Last day section and the "Add a note" text link look poor.
          Notes, a coming change on the person page: the "coming up" card looks good, but shows only part of the change; its Edit and Cancel buttons need rethinking; clicking the change should take you to its date (instead of ⋯ › See it on another date by hand). The row in People said "moves 9 November", nice; Aicha's open tab chimed with a notification.
          Notes, editing: the edit panel differs slightly from the create one; it should be the same, Describe it and AI included.
    - [ ] **B-383** Team (`/core/team`, a manager's page): the top is liked, the rest degrades; polish · Core HR · 2026-11-09
          Notes, liked: the hero (clear title, clean cards, the call to action); keep and polish it: Give praise in the brand's colour, hover effects on the team members. The team org chart "looks fantastic"; it takes the main chart's fixes (B-371).
          Notes, to fix: tabs here and on the person page should carry an icon each; below the hero it degrades: Coming up looks cut off with so few items, the left rail is basic and boring next to the hero.
          Bug: in the hero, some text overflows out of the team member cards (seen with Aicha's leave set).
    - [ ] **B-387** Reports (`/core/reports`, a report's page) · Core HR · 2026-11-09
          Notes: after changing dates there's no clear way back to the ready-made report's own dates and filters (the user re-clicked Headcount, then refreshed); "Share" means letting a role see the report, not a link, and doesn't say so: make it clear and useful, or drop it; Save, the main action, belongs on the right.
    - [ ] **B-388** Core HR's front page (`/core`, Growth, People, the next 30 days) · Core HR · 2026-11-09
          Notes: hovering over the Growth chart moves the whole page's date, which surprised the user ("is this intended?"); scrubbing should be deliberate (drag, or a clear preview that snaps back).
          Notes: the page looks fine overall; the next 30 days runs a little empty with dead space on the right; the bottom cards (Records to complete, Open roles) are scattered with bad empty states: the same cards, empty space and empty states problem again (B-376).

Prep for the demo, not active work.

### Big features

- [ ] **B-442** Help at the sidebar's foot (D-93's second half; the setup half shipped with B-474): search help, what's new with a count, asking the people team with who answers. Nothing feeds it yet: no help articles, no release notes, no "who answers" setting; decide the sources before building · shell · 2026-11-12
- [ ] **B-478** Leavers during the year (D-91's other half; joiners shipped with B-443): someone whose employment ends while the year runs leaves it from their last day with their goals closed. Needs a participant state (left on), closing an employee's goals (today only their plan governs them), and every place that counts the year's people (the Year's steps, review rounds, calibration, Insights, nudges) leaving them out from that day. Decide first what happens to a leaver's open review and to their goals' history · Performance · 2026-11-13

Each is a project of its own: a decision page first, then sessions.

- [ ] **B-090** Product tour: an interactive walkthrough that takes a new tenant from the platform admin's invite through its first real use of Fusion · Shell, Core, Performance · 2026-10-20
      User: another wow factor that, done right, also carries a realistic demo from the tenant's point of view, "taking over after the initial platform admin invite". Open: where it starts and ends, who it's for (tenant admin, HR, manager, employee), guided steps vs. checklist vs. contextual hints, and whether it runs on real or demo data. Best after B-089 and the demo seeder, so it walks finished screens.
      User again 2026-10-29: onboard the person in real time, a tutorial that shows them around and guides them to set up their things; would carry the demo too. No details yet, discussion first.
      User 2026-10-30: "i would want a product tour, its a good prio feature". Next up; starts with a decision page (where it starts and ends, who it guides, how it moves through real screens) before any code.
      User 2026-10-30, later: the tour needs cleanly engineered features first, so it follows B-164; its storyline is B-166's journey, and the explorer marks the tour-worthy moments.
      User 2026-10-30, checkpoint 2: consolidate with B-164's setup guide (F1). One guidance system: the setup guide on Home is the tour's administrator track; each step opens the real screen where the tour takes over. B-167 builds the guide for the tour to extend.
- [ ] **B-105** Real internationalization: English, French and Arabic fully configured across our modules (Arabic means right-to-left layouts too); screens are done in all three, only server text (B-116) is left and parked · Shell, Core HR, Performance, Platform · 2026-10-23
      From B-071 C-6: the switch lives in Settings > Preferences. 2026-10-24, user: wants EN/FR/AR later, so "remove the switch" is off the table. To discuss: how translations are stored and loaded, dates and numbers per locale, RTL in `@repo/ds`, server text (emails, notifications, errors); a company's default language is set in Settings › Brand (B-176).
      2026-10-24: agreed to settle the foundation first (translation library and message format; start/end instead of left/right in `@repo/ds` and our apps, lint-guarded) because every new screen adds cost. Decision page delivered: [artifact](https://claude.ai/artifact/R1x8YyFNNTf4qsHVBph1U9) (`plans/B-105-internationalization.html`). User 2026-10-24: language lives on the account (I-3); colleagues' modules only must not crash; we draft translations, no native reviewer; the rest as recommended. Phase 1 proposed as OpenSpec `add-i18n-foundation` (strict-valid, 11 tasks): account language in Identity + `NEXT_LOCALE` from `@repo/auth`, next-intl wired in our four apps via `@repo/i18n` with Preferences translated EN/FR as proof, start/end layout + lint guard, one place for dates and numbers. Preconditions met 2026-10-25 (polish pass and Settings committed, Settings change archived): ready to apply in a fresh session.
      2026-10-25: phase 1 (the groundwork) accepted (user moved on: "Just proceed"), archived as `2026-10-25-add-i18n-foundation`, uncommitted for the user to commit. Phases 2–5 are the children below, in the decision page's order.
      2026-10-25: phase 2 (B-113, the frame in English and French) accepted (user: "proceed"), uncommitted for the user.
      2026-10-26, user: get internationalization done fast and move on. The demo shows a few screens at most; the goal is the feature working in French and Arabic, not perfection. Remaining children run lean: translate what renders, no per-area screens or polish, one French/Arabic test per module.
      For the Arabic phase: the CSS build maps logical insets to left/right through `:lang(ar …)`, so `<html lang>` must be set with `dir`; sheet sides, slide animations and time-axis charts are still physical.
  - [ ] **B-116** Phase 5: server text in the person's language: emails per recipient, notification and error codes rendered on screen, change history as data · Identity, Core HR, Performance · 2026-10-25
        From B-114 D8: AI output (plan coach, review starters, calibration summaries) answers in the person's language.
        2026-10-26, user: skip for now ("skin b116 for now"); French and Arabic screens are done (B-114, B-115 closed). Not next.
      User 2026-10-30: B-116 is low priority for now.
### Before hosting

- [ ] **B-441** Public holidays on the year's setup follow Tunisia (`date-holidays`, TN): record the company's country in Core HR's settings and read holidays from it · Core HR, Performance · 2026-11-12

- [ ] **B-426** Gateway logs at `Yarp: Information` write each forwarded path, so a 1:1 calendar feed's secret lands in the gateway's log; turn `Yarp.ReverseProxy.Forwarder` down to Warning in hosted config (security review of B-424) · Gateway · 2026-11-11
- [ ] **B-427** A leaver's 1:1 calendar link keeps listing their last 90 days of meetings until revoked; drop the person's feed when their account is deactivated (security review of B-424) · Performance · 2026-11-11

Security and scale that must hold once Fusion is online; nothing changes in the demo.

- [ ] **B-296** Prove a single sign-on domain by DNS before Fusion is hosted: today the first company to pass a test sign-in from a domain proves it, so a company running its own provider could claim another company's unclaimed domain and show its button on that domain's sign-in page · Identity, Core HR · 2026-11-05
      Found in the B-191 security review (accepted rung 2 in the plan, D9). A claim never signs anyone in across companies; the risk is the sign-in page steering another company's people to that provider. Fix: a DNS TXT record per domain, checked before it counts as proved.
- [ ] **B-310** Before hosting: the Gateway and Identity trust a forwarded client address only from loopback, so once the shell, Gateway and Identity run on separate machines each needs its hop's address in `KnownProxies`, and a shell behind a load balancer needs the stamp to take the balancer's address instead of the socket · Shell, Gateway, Identity · 2026-11-07
- [ ] **B-421** Measure the shell's `/api` proxy in a production build before hosting: in dev every routed request through the Next shell costs ~450 ms (its `/api` route handler, even `favicon.ico`), static files 12 ms, the Gateway 2 ms (B-419). Core HR's app was measured in production, the shell wasn't · Platform · 2026-11-10
- [ ] **B-255** Scale Reports filter values with viewer-scoped server search when company data grows; report runs currently return the complete allowed value set.

### Cleanup and tooling

- [ ] **B-445** Identity stopped sending mail for hours on 2026-11-12 (Mailpit's newest was 11:57; a preset build failed on the bootstrap invitation twice) until Identity was restarted; find why its sender stalls instead of restarting · Identity · 2026-11-12

- [ ] **B-432** Calibration, left from slice 9 (slice accepted 2026-11-12): raw text sizes and radii in `components/calibration/` flagged by the design-role lint (`calibration-page.tsx` and `year-release.tsx` done with B-405's on 2026-11-13); Home's Needs you for a calibrator is the generic work item ("N reviews to look at"), not acted in place (slice 10) · Performance · 2026-11-11

### Parked

- [ ] **B-230** Parked by the user, 2026-11-06; don't offer it again unprompted. Demo photos for Carthage's people (slice 6's row); every page draws initials today · Core HR · 2026-10-31

## Needs discussion

- [ ] **B-475** Comments on praise in the company feed (D-114 left them out: no domain for them); worth it only if the feed is used · Performance · 2026-11-13

### Big features

- [ ] **B-147** Fusion assistant: one AI assistant across the app that answers questions from the tenant's own data (people, org, goals, reviews, conversations) through retrieval over our modules, within what the asker may see; another wow feature for the demo. Decide scope, which modules it reads first, and how it respects permissions (retrieval runs as the asker, never a wider index) · Shell, Core HR, Performance · 2026-10-28
      User 2026-10-31: the change drafter (B-179) could use it too, as a wow factor rather than a need; today it sends the company's whole lists, which fits.
      User 2026-11-09 (B-331 walk, after Describe it in Make a change): the assistant should act, not only answer: describe what you want in words and it does it, like Describe it drafts a change today, with the person confirming. Details later.
      User 2026-10-30: depends on whether our modules are complete (B-163, part of B-164, checks that).
      2026-10-30, B-164 scope: questions about people in plain words (D2 rung 3, reports) land here; "describe a change" (I2) is built in B-167 and can share its AI plumbing.
- [ ] **B-332** Fusion's own brand: agree on a logo and the rest of Fusion's identity (wordmark, colours, type, voice), then carry it everywhere Fusion speaks as itself: the email template, sign-in and invitation pages, the platform area, the landing page (B-111) · Shell, Identity, `@repo/ds` · 2026-11-09
- [ ] **B-111** A proper landing page for Fusion: the public front door before sign-in · Shell · 2026-10-24
      User idea, first paired with B-110 (closed 2026-11-08, branding built): the tenant-branded sign-in and the public landing page are two faces of one front door. Today visitors who aren't signed in go straight to `/auth/signin`.
      2026-10-30, B-164 scope: branding stops short of the company's own web address; that address belongs here, with hosting.
- [ ] **B-169** Core HR after the rebuild: the rungs chosen at checkpoint 2 to keep for later, so they aren't lost · Core HR, Shell · 2026-10-30
      From B-164's scope page (brief §6b). Each is the next rung above what B-167 builds.
  - [ ] **B-170** Companies arrange the person page's sections from their own fields (P1 rung 3) · Core HR · 2026-10-30
        User: "Showcase is a nice to have, record it for now".
  - [ ] **B-171** AI data health: likely duplicates, odd job titles, managers with too many reports, with proposed fixes (P4 rung 3) · Core HR · 2026-10-30
        User: "Keep ai for later nice to have potentially".
  - [ ] **B-172** A weekly people digest by email: joiners, leavers, changes, celebrations (D1 rung 3) · Core HR, Shell · 2026-10-30
        User: "Record Weekly digest for later".
  - [ ] **B-174** E-signature: HR sends documents to sign; people sign in Fusion; the signed copy and signing record stay on the person (pulled back at checkpoint 2, then parked) · Core HR · 2026-10-30
        User: "e-signature can stay on nice to haves for now recorded". Shape if built: brief §6b (E1), on top of documents on a person.

### Before hosting

- [ ] **B-053** Complete the production evidence storage gate · Performance · 2026-10-08
      The tenant retention setting and app-side expiry are implemented under B-056. Production use remains gated until a private shared object store is selected, backup/restore is tested, and malware scanning is in place. Provider selection is still undecided. See [plan](plans/B-053-performance-evidence-storage.md).
