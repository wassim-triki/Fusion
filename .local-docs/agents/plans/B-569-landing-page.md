# B-569 Landing page: where it stands (2026-12-26)

**The user accepted the full preview** (2026-12-26, relayed by Fusion 1): "Tell the landing page people. Yeah, go ahead with that. Looks nice." That is a yes to build it, not to commit, push or go live.

**It runs, in `Frontend/apps/site`, with every picture drawn again** (2026-12-26). Looked at in a headless browser from the finished build: English, French, Arabic, light and dark, desktop and phone, plus 1920, 1366 and tablet in English. No sideways scroll, missing picture or console error; pointer, menu links, year list, questions, colours, the empty form, the answer appearing and the job form typing all work. Type-check passed, lint 0 errors (4 warnings, plain links on the 404 page), form test 3 passed, build passed. Not seen in Brave. Nothing committed.

**Portraits are settled:** no randomuser.me portrait is left under `public/`; the new faces are SFHQ (MIT), with the notice in `public/screens/faces-LICENSE.txt`.

## The user's idea and reactions, in their words
- The ask: the page is "pretty bad right now, and we need to redo it, redesign it, and supersede it with something that looks substantially better. It's a landing page for an HRIS, so it should proceed as such." "Just act like a web designer." Away from "vibe coded slop".
- On the references: "granola, the first one is nice. Although I'm seeing that most of these overcomplicate stuff sometimes. Wise also is not bad. Humans, not bad too. Rippling, not bad. Lattice, not bad." Story-driven: "design seems nice". Mascots and algorithmic art: strongly disliked. No pictures: skipped. "I'm gonna leave it to you, leave the rest to you."
- On the first full direction: "you have coupled the demo and rehearsals we've been doing into the public landing page". "The designs are bad. The sections are bad."
- On the restart, first screen only: "maybe,whatevr hero section app shot has to bee richer tho". A lukewarm yes to the layout.
- On the richer first screen: "Okay, it's not bad, but I feel we could be showing a lot more of the better screens we have." No more trial and error on it; "give us the rest of the full page, consider everything, and and just deliver quality like non-AI sloppy."
- Liked on the old page: the hero screenshot with the growth chart, the big serif title, the import section made of screenshots.

## Rejected, and why
- **The full direction page**: built on the demo company, its people and its story, with drawn mock-ups in place of the screenshots they like. Rule now in `memory/landing-page-taste.md`: a public page never uses the demo or the rehearsals; write for a stranger, with real screens. Sample company: Carthage Digital Group, already on the live site.
- **The first screen's first version**: a cropped chart and a chat panel, too thin.

## What the preview shows now
Private preview: https://claude.ai/artifact/LxedbeEjJgX6sfAEA8GKqL (slug `a1a2bb99-6cd6-4b4e-8a47-8514ee00dba3`, version `1798233841-50fb`).
- Left: "HR for everyone in the company.", "People records, the org chart, goals, 1:1s and reviews, all in Fusion. In English, French and Arabic.", Request a demo.
- Right, on a yellow field: the whole app window with its menu and people's faces. A pointer clicks through Overview, Organization and Reviews; the visitor can click those three too, which stops the loop. The Ask Fusion panel sits in front.
- Light and dark follow the device. On a phone the menu is cropped away and there is no pointer.
- Checked in a headless browser: light, dark, 1920, 1440, 1366×680 and phone, no sideways overflow, clicks work. Not checked in Brave.

Below the first screen, in order: import from a spreadsheet, org chart, a job change filled in from a sentence, a manager's home page, the performance year (goals, 1:1s, feedback, reviews, calibration, with a list that follows the scroll), reports, Ask Fusion with two questions to click, company colours with English and Arabic, who sees what, demo form and footer.
- Checked in a headless browser: light and dark at 1440, light at 1920, 820 and phone; no sideways overflow, no missing images, every control works. Not checked in Brave.

## Source files (local only, not in git)
`.local-docs/agents/.work/landing/`: `snap/` holds saved copies of real app pages; `render10.cjs` puts the sample company in them and draws each one light and dark; `brand10.cjs` turns those into `hero2/p/` and makes the dark colour variants; `page10.cjs` adds the sections to `hero2-src-accepted.html` and writes `hero2/index.html`; `full9.cjs` and `act9.cjs` check sizes and clicks. Preview files: the ones `index.html` names, plus every `p/brand-*`. `p/` also holds eight older pictures without -light or -dark in the name, unused.

## How the app version differs from the preview
- The browser picks the light or dark picture (`<picture>`), so a visitor downloads one of the two. Theme by device only.
- The Arabic page mirrors the layout; the screens stay left to right, and the hero shows the whole window inside the yellow panel.
- The form no longer says "We reply within two working days" before anything is sent (D-155); the ending says it only once the visitor's email app has opened.
- The old page's 12 pictures were replaced; copies in `.work/landing/old-screens/`. `crop5.cjs`, `crop6.cjs` and `sheet5.cjs` still read them at their old place.

## Open points
1. ~~Portraits~~ Done: SFHQ (github.com/SelfishGene/SFHQ-dataset), computer-made faces of people who don't exist, MIT (user's yes given in Fusion 1's chat, 2026-12-26).
2. ~~"-11 in a year"~~ Done, but not as first planned: Consulting stays at 11, because the org chart and the Ask Fusion answer both say 11. The growth chart is redrawn to match the other pictures (97 at the end of 2025, 103 today, the same people per division as Ask Fusion) and the card says "+1 in a year". The chart is therefore a drawing, not a capture. `growth.cjs` makes it, the hero overview and the 16 company pictures.
3. ~~Four older pictures~~ Done, light and dark, from copies of the real pages retaken on lateyear-16.
4. ~~Share picture~~ Done: same drawing, new headline (`share.cjs`). The real pages never carried it, on the live site either (their own share details replaced it); `src/site/metadata.ts` now names it.

## The redraw (2026-12-26)
Order to run it again, all in `.work/landing/`, no app needed: `faces10-set.cjs` (who has which face), `render10.cjs` (every screen into `out10/`), `compose6.cjs` (the first screen's three windows), `growth.cjs` (its overview and the 16 company pictures), `place.cjs` (into `public/screens`). Then `serve.cjs` serves the build on 3008; `look.cjs`, `act.cjs`, `move.cjs` check it. Don't run `compose9.cjs`: it still has the old faces.

What differs from what the user accepted:
- New faces everywhere; when they run out, initials, as Fusion shows people with no photo.
- One day everywhere, Friday 25 December: Aicha at 30%, next 1:1 on 7 January; planned changes on 5 and 6 January.
- Home has Sirine, Nizar, Imen and Walid in place of three designers from the import, and its own phone picture with the team's faces.
- Mariam's team is 11 everywhere; the org chart's slider runs from 2018 to 2027.
- Import, job change and both answers now have a dark picture; the job panel says "Quality", as Fusion does today, not "Quality team".
- Left alone: Nour is "Chief People and Operations Officer" with 25 people in the first screen and the import, "Chief People Officer" with 6 in the org chart section.
- Demo form tried with made-up values in three languages (`form.cjs`) before the redraw: a bad email is refused and keeps what was typed. Not seen: a real email app opening.

## Accepted (2026-12-26)
The user, after opening it in Brave: "Okay, it looks nice." Then, with the colours cycling: "good enough for me, let fusion 1 know that we're ookay using this as the lading page for the stuff taht needs it". That is a yes to the page, not to a commit, a push or going live.

Added on their ask: the company colours move on by themselves every 1.5 s while on screen, and stop once a visitor picks one (`cycle.cjs` checks it). Type-check and lint passed.

## Next
1. Fusion 1 tells the live demo, the video, the report and the slides.
2. Last build passed with its checks (2026-12-26, evening), colours and the new Sign in link included. Commit, push and go live only on the user's word; Fusion 1 asks once, for everything together. The live build needs `NEXT_PUBLIC_APP_URL` (else Sign in points to localhost) and `NEXT_PUBLIC_DEMO_EMAIL` (else the form says "Demo requests aren’t open yet"). The private preview still shows the old pictures.
3. Goes live together with the app: Fusion 8 pointed Sign in at `/auth/company` for the Fusion team's sign-in (B-878, `SIGN_IN_URL` in `src/content/index.ts`). That page is new in the app and uncommitted too.
