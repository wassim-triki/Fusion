# B-756 · Demo video: recording instructions

For Claude, who records it: what to set up, click, type, wait for and avoid, exact enough to follow without asking. Actions start from `B-756-live-demo-map.md`, checked against the code. The user speaks over the recording, so each step has a short **Talk** note: what they will roughly be saying, to choose the pace and the pauses. It is a guide, not their script (user, 2026-12-22). Built scene by scene with the user. Draft until marked ✓.

## Every scene (proposed)
- 1920×1080, English, light theme (Karim's dark mode is the one exception). Only the page: no browser bar.
- One script per scene, one clean take. The first frame and the last frame each stay still for 2 seconds.
- A visible cursor, drawn in, since Playwright records none. It moves smoothly, stops on a control for half a second, then clicks. It never wanders while the user is explaining something.
- Text is typed at a natural speed, never pasted in.
- A **hold** means nothing moves. Too long is better than too short: the user can cut time, not add it.
- Wait for the page to be ready (no skeletons, pictures loaded) before the next move or hold.
- On screen never: a rehearsal name or address (`fresh-15`, `R1`), an error, a password in clear, a toast from an earlier step.
- Something looks different from these instructions: stop and report, don't improvise.

## Camera and polish (user, 2026-12-22: "give you liberty to add polish", zooms in and out, "in a good professional way")
- Zoom only to help someone read or notice the thing being talked about: 1.3× to 1.6×, about a second in, a second out, soft start and stop. At most three in a scene, never two targets in a row without coming back out unless they sit side by side.
- Always back to the full page before a click that changes page, so the viewer knows where they are.
- The hold starts once the zoom has settled.
- Clicks show a small, quiet ripple. Between scenes: a short crossfade; a plain title card only where time passes ("Three weeks later").
- No spinning, bouncing, tilted screens, glow, big arrows or sound effects.
- Record the clean take first and add the zooms afterwards, from the positions the script saves. A zoom can then change without recording again, and the user can have the clean take too. Capture sharp enough to stay crisp at 1.6× (to test first).
- Raw takes first (user, 2026-12-22: "lets focus on the raw thing now"); all of this section comes after. Tools (user: "yeah"; nothing installed): Playwright records, Remotion with its official agent skills adds the zooms, fades and titles. The ready-made "demo video" skills found on 2026-12-22 are hardly used (27 stars at most); worth reading for ideas, not relying on.

## Before scene 1
The landing page talk is the user's and comes first. It covers the scope, how a company gets into Fusion, and that we are now bringing in TMS Consult. So the scenes never explain why a company is being opened.

## Scenes 1 and 2 · locked 2026-12-22 (user: "lock in, up to creating the company")
Recorded in one go, one after the other: scene 2 starts on the frame where scene 1 ends. In the morning, since Platform Home greets by the hour and shows the date.

**Get ready first.** None of it is done; the first three change data, so each needs the user's yes on the day, once the walk no longer needs these companies (state read on 2026-12-22):
- [ ] The archived "TMS Consult" holds the address `tms-consult` and Nadia's email: delete that one only. `delete-company.mjs "TMS Consult"` as is would also delete the `fresh` copy.
- [ ] The live `fresh` copy (`fresh-15`) is named TMS Consult too: rename it for the recording, or the form says Taken.
- [ ] "TMS Consult R1" shows on Platform Home among the clients: delete it.
- [ ] `seed-platform-roster.mjs`, so the ten client companies have recent weeks (Medina Textiles, Nour Pharma, Byrsa Software and the others).
- [ ] `TMS Consult logo.png` exists (on the desktop since the rehearsals).
- [ ] Rehearse both scenes once on a throwaway name; compare every step with this page.

## Scene 1 · Signing in ✓ (map 1.1, 1.2)
**Start:** signed out, "Sign in to Fusion", email empty. **Account:** platform admin, `admin@ey-hr.com`.

| # | Do | Hold | Talk |
|---|---|---|---|
| 1 | Type the email › **Continue** › type the password (dots only) › **Sign in** | none | signing in as Fusion's team |
| 2 | Platform Home, top of the page, once every logo is in | 4 s | where we look after every company |
| 3 | Scroll slowly to the Companies table, tab All, then back to the top | 3 s on the table | who needs a hand, is everything running |
| 4 | Top bar › **Open a company** | 1 s before the click | TMS Consult isn't here yet |

**End:** the empty form, "Open a company".
**Don't:** click or stop on Resend, open another company, or scroll to the table's last line: it counts the hidden sandboxes and archived companies.
**Camera (later):** one light zoom (1.3×) on the sign-in form; Platform Home stays full.

## Scene 2 · Opening the company ✓ (map 1.3)
**Start:** that empty form.

| # | Do | Hold | Talk |
|---|---|---|---|
| 1 | Preview › **Sign-in** (it opens on Insights) | none | nothing |
| 2 | Name: `TMS Consult`. The address shows `tms-consult`, Free | 2 s | their name, their own address |
| 3 | **Add a logo** › "Place it" opens with the logo already placed, 1 s › **Use this logo**. The colour turns blue by itself | 4 s on the preview | their brand, already on their sign-in page |
| 4 | Modules: Core HR and Performance are already on. Switch on **Ask Fusion**; the rest stay off | 3 s | what they get |
| 5 | Administrator's email: `nadia.ferjani@tms-consult.test`. The name fills itself: Nadia Ferjani | 1 s | this is Nadia, their HR manager |
| 6 | Preview › **Invitation**: "Nadia, TMS Consult is ready for you" | 4 s | what she will receive |
| 7 | **Open TMS Consult and invite Nadia** | 1 s before the click | one click, and she's invited |
| 8 | The company's page opens: their logo and blue, waiting on Nadia | 4 s | now it's in her hands |

**End:** the company's page, still.
**Don't:** touch the colour swatches or type the administrator's name; both fill themselves. Windows' file window never shows: the script hands the file over directly.
**Camera (later):** 1 the name and its address (step 2) · 2 the sign-in preview as the logo and colour land (step 3) · 3 the invitation (step 6). Full page for the rest.

## For scene 3 (not written yet)
Never show the Mailpit inbox: it holds 62,000 rehearsal mails. An email opens on its own at `localhost:8025/view/<message id>.html` (checked). The join form: names filled, password twice, "I work at TMS Consult" already on Yes, job title typed, Create my account.
