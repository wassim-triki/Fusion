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
- **IDs:** unique, never reused; next is one above the highest ever used (check `LOG.md`). **Next ID: B-566.**
- **Review gate:** only noticeable, judgment-dependent work goes to In review. Evidence-settled work (backend, refactors, config, small or as-asked fixes) closes straight to `LOG.md` with ○.
- **Closing:** user approval in conversation (or a ticked box) closes ✓; a complaint becomes a Ready child and the parent stays In review.

## In progress

- [ ] **B-548** The app is finished and confirmed locally: a walkthrough of every surface on the demo data, signed off before any hosting work starts · All our modules · 2026-11-19
      User 2026-11-19: "We think about the actual app now, what it needs fixing, what it needs doing ... Once we ... finish our tasks ... we make sure the app is demoable locally. Not because we're going to demo it locally, just to know that we can stop messing around with the actual code. We do our walkthrough, we confirm everything, and then we know we can start hosting with trust". Hosting (B-547) and its children wait for this.
      User 2026-11-23: a live demo on the hosted app; this walkthrough rehearses it locally first. Everything lives in [plans/B-548-demo-run.md](plans/B-548-demo-run.md).
  - [ ] **B-556** Platform rethought from first principles: what Fusion's own team needs to open, hand over, watch and rescue companies; today it reads as a template (user 2026-11-24: "looks and feels like absolute ai slopfest"). Scope picked 2026-11-24 (A3 B3 C3 D2 E2 F3 G2 H2 I1, `plans/B-556-platform-scope.answers.json`); variants drawn 2026-11-24 ([explorer](https://claude.ai/artifact/6My91SFYoy9omkk2qmKLn8), `plans/B-556-platform-explorer.html`, db doc `explore/main`), all three screens accepted 2026-11-24 (`plans/B-556-platform-explorer.answers.json`); next the build before the demo, Fusion's own team (I1) after it · Platform, Identity · 2026-11-24
    Build planned 2026-11-24 in five slices: [plans/B-556-platform-build.md](plans/B-556-platform-build.md).
    - [x] **B-559** Identity: Platform's picture of every company (weekly sign-ins, stage and marks, Core HR facts, companies summary and activity endpoints; security-review) · Identity, CoreHR · 2026-11-24
    - [x] **B-560** Module use beacon, events that say what changed, colour and logo at opening · Identity, shell · 2026-11-25
    - [x] **B-561** Platform's frame, sidebar and Home from the explorer; old tenants list deleted · Platform · 2026-11-25 (In review)
    - [x] **B-562** Opening a company from the explorer, live handover after Open; old stepper deleted · Platform · 2026-11-25 (In review)
    - [x] **B-563** A company's page from the explorer; old record pages deleted · Platform · 2026-11-26 (In review)
    - [ ] **B-557** Seed Platform's demo roster before the demo, full enough to be interesting (user 2026-11-24, accepting Home: "as long as we remember later to seed it full"): several companies at every handover stage, one waiting, one with no administrator, one paused, weeks of sign-ins behind the running ones. Gotcha: sign-in history can't be backdated through the API (the demo clock is Performance-only), so the weekly band needs either history recorded from now on or a Development-only seeder (ask first); per-module weekly use (company page) is new data too · Platform, Identity, data · 2026-11-24

## In review
- [ ] **B-563** A company's page, ported from the accepted explorer (B-556, slice 5) · Platform · 2026-11-26
      Look at (stack up): from Home or the sidebar, a company's page `http://localhost:3000/platform/companies/<id>` as the platform admin (`admin@ey-hr.com`, password in `FUSION_LOCAL_PASSWORD`), side by side with `plans/B-556-platform-explorer.html` ("company", its four states). The band (tile, name, key, state, people; Pause or Resume; More: Rename, Archive), each previewed in a strip under it before it's confirmed; the big lane with this week's figure (or days waiting with Resend and Invite someone else, or 0 administrators); Modules with each one's use this week, switches that say what changes; Administrators (first when something is wrong; the rescue form open when nobody can sign in; the invitation with Resend and Withdraw); Activity with its kinds; What Fusion sees, Set by the company, Opened.
      Mine: the address is `/companies/<id>` and the breadcrumb's "Companies" isn't a link (no list page; Home is the list); an administrator's line says "Administrator since <date>" (the summary doesn't carry who added them), and Opened shows the date only; no "opened the invitation" events (not recorded); archiving says the data is kept (Fusion doesn't delete it after 90 days) and that it moves to the end of Home; rescue asks the email and the identity tick, as on Home; Rename is a strip like the others (not drawn); Withdraw asks first in place; Activity shows up to 100 lines, filters only for kinds it has. Thin lanes until B-557 seeds the roster.
- [ ] **B-562** Opening a company, ported from the accepted explorer (B-556, slice 4) · Platform · 2026-11-25
      Look at (stack up): `http://localhost:3000/platform/open` as the platform admin (`admin@ey-hr.com`, password in `FUSION_LOCAL_PASSWORD`), side by side with `plans/B-556-platform-explorer.html` ("open"). Type a name (the address says Free, or Taken with "Use … TN"), pick a colour, add a PNG logo, switch modules, type the first administrator; the right side redraws their first day, sign-in and invitation. Open: the same page becomes the handover (band, steps, Resend and Invite someone else, link expiry), read again every 10 s until the people are in.
      Mine: the address shows as the company key (`sfax-ceramics`), not `sfax-ceramics.fusion.tn` (Fusion has no per-company domains); no "opened the email" step (Identity doesn't record it); colour starts on Fusion's ink (sent as no colour) rather than orange; logo PNG only, 512 KB (Identity's rule); time zone Africa/Tunis and the platform's default language; reloading the page after Open returns to an empty form ("Open X's page" and Home keep the company).
- [ ] **B-561** Platform's sidebar and Home, ported from the accepted explorer (B-556, slice 3) · Platform · 2026-11-25
      Look at (stack up): `http://localhost:3000/platform` as the platform admin (`admin@ey-hr.com`, password in `FUSION_LOCAL_PASSWORD`), side by side with `plans/B-556-platform-explorer.html` (front). Sidebar: Home with the needs-you count, Activity, the companies with their marks, Open a company. Home: the three looks, hover a week, click a name for the quick look, rescue/resend/resume/copy email in the row, switches under Modules (each says what changes before it does), Latest and Coming up; All activity opens `/platform/activity`. Thin data until B-557 seeds the roster (sign-ins only since 24 Nov).
      Mine: the top bar stays the shared one (no "Search companies" box, no bell); archived companies leave the sidebar and sit last on Home; rescuing asks for the new administrator's email and a tick that their identity was checked (the API takes no name).
- [ ] **B-553** The 1:1s page's right column ("Actions you owe", "This week"): loose text floating beside the next-1:1 card, no frame, a lone checkbox list and a one-row timeline. Redraw it to sit with the page (user 2026-11-19, from the landing page screenshot: "exposes a really ugly interface, especially that right column") · Performance · 2026-11-19
      Look at (stack up): `http://localhost:3000/performance/one-on-ones` as Mariam Gharbi, the manager (`mariam.gharbi@example.test`, password in `FUSION_LOCAL_PASSWORD`), side by side with the [explorer](https://claude.ai/artifact/JS2AGUCmYErV1guHHL8Zn7) (two cards, tick it here, coming up): the right column is now two cards beside the next 1:1, ticking an action marks it done with an Undo toast, and "Coming up" lists the 1:1s after the hero's, not the week. Mine: the count sits as a pill in the card's header; "Coming up" shows at most four; a manager whose hero isn't their manager's 1:1 also gets "With your manager" as a card on top; nothing owed reads "Nothing open" in the card.
- [ ] **B-552** Retire "Both sides of work" where Fusion speaks as itself: the sign-in column's tagline (`@repo/auth` messages, EN/FR/AR), the shell's page description, the link preview image and its alt text, and the brand page's voice section (`brand/index.html`, `source/raster.js`). User 2026-11-19, on the landing page: the two-halves notion "don't make sense for me". The logo stays · Shell, `@repo/auth`, brand · 2026-11-19
      Look at (signed out): `http://localhost:3000/auth/signin` in EN/FR/AR, light and dark, 1440 and a phone: the graphite column now says "Move your HR out of the spreadsheet." (the landing page's headline, its FR/AR words), smaller than the old line so it fits. The link preview (`brand/raster/og.png`, copied to the shell and the site) and `brand/index.html`'s band and Voice section say the same.
      Deviations: the replacement line is mine (the landing page's headline); the brand page's promise is now "Your people file becomes your organization.", the voice rule "Fair to both sides" became "Fair to everyone", and the logo's caption drops "the company and its people".
- [ ] **B-535** The public landing page before sign-in (B-332's last piece), built from the accepted round 6 proposal · `apps/site`, Shell · 2026-11-19
      Look at (signed out, stack up): `http://localhost:3000/`, `/fr`, `/ar` in light and dark (the device's theme): side by side with the [proposal](https://claude.ai/artifact/8zQFuARm78uaidzmKVupDG); drag the hero's seam. The French and Arabic words (mine, speed mode); the Arabic page in Noto Sans Arabic (Fraunces has no Arabic). Request a demo: with no inbox set it ends "Demo requests aren't open yet. Nothing was sent."; once hosted with `NEXT_PUBLIC_DEMO_EMAIL` it opens the visitor's email app with the request. Footer › Privacy and Terms (short, plain, mine), and any unknown address on the static export (`out/404.html`). Signed in, `/` is still Home.
      Deviations: the screens are the round 6 captures, not re-captured (taken after the colour change and Carthage's brand); one screen set for all three languages, so the French and Arabic pages show English screens except the Arabic one in "Your logo and colour".
- [ ] **B-537** Fusion's colour and type carried through the app, as picked in round 4: graphite and mist neutrals, Fusion's yellow `#FFE600` with graphite text for a company that kept Fusion's colour, a graphite sidebar with the company's colour on the active mark, type unchanged (Lora + Geist) · `@repo/ds` · 2026-11-19
      Look at (Amira Khelifi, the administrator, `amira.khelifi@example.test`): Home in light and dark (Your menu › Dark mode): the page mist `#F6F6F9` with white cards (dark: `#1A1A21`, cards `#23232C`); the sidebar graphite in both themes (`#2E2E38` light, `#111117` dark), the active page's 4px mark at the panel's edge in the company's colour. Carthage kept Fusion's colour, so it and Platform (`admin@ey-hr.com`, `/platform`): buttons `#FFE600` with graphite text; text in the colour is graphite on light pages. Warnings stay amber.
      Deviations: cards have no hairline border (the drawing's light cards had one; DESIGN.md §5 frames have none); Platform's sidebar keeps the page's tone (S1 was the sidebar inside a company).
- [ ] **B-541** Every page before sign-in follows the device's light or dark (round 4 S5 a, S6 a) · `@repo/auth` · 2026-11-19
      Look at (signed out, switch the device's theme): `http://localhost:3000/auth/signin`: the column graphite `#2E2E38` on a light device, `#111117` on a dark one, the form on a white card over mist. `http://carthage-digital-group.localhost:3000/auth/signin`: Carthage kept Fusion's colour, so its column is graphite too, its logo and name leading (my call, not drawn); a company with its own colour (Settings › Brand's preview shows it) gets the column deep in that colour, a gradient with white text, darker on a dark device. Reset, invitation and SSO pages wear the same frame.
      Deviation: the form keeps its card (the drawing set the fields straight on the page).
- [ ] **B-542** Every company signs in at its own address (`carthage-digital-group.localhost:3000` locally), with its ways in at once; Fusion's own address offers Microsoft and Google directly · Shell, `@repo/auth`, Identity · 2026-11-19
      Look at (signed out): `http://carthage-digital-group.localhost:3000/auth/signin` opens in Carthage's frame straight away (no Fusion flash), Microsoft and Google on top, "or", then email and password on one form. `http://localhost:3000/auth/signin`: Microsoft and Google above the email; Continue with an address whose domain a company proved goes to that company's address with the email filled in. Invitation, activation and reset emails (Mailpit) now link to the company's address; `?company=` and the remembered company are gone. Plan and decisions: `plans/B-542-company-addresses.md`.
      Deviation from the board's wording: sessions stay where they're made (Fusion's own address keeps working for everyone); moving a session between addresses would need a secret in a URL.
- [ ] **B-534** Fusion's brand where Fusion speaks as itself: sign-in without a company (desktop and phone), a company's sign-in, and the platform area, as starred in round 3 · `@repo/auth`, `@repo/ds`, Platform · 2026-11-19
      Look at (signed out, `http://localhost:3000/auth/signin`): the left column is graphite with the seam bottom right, the lockup top left and "Both sides of work."; the heading reads "Sign in to Fusion". At phone width the column becomes a band above the form. With a company (its address, `http://carthage-digital-group.localhost:3000/auth/signin`, since B-542), the company leads as before and Fusion's white lockup signs at the column's foot. Invitation, reset and SSO pages wear the same frame. Platform (`admin@ey-hr.com`, `/platform`): the lockup and "Platform" head the sidebar (the symbol when folded); buttons, the active page mark and focus are Fusion's yellow `#FFE600` with graphite text.
      Deviations from the drawing: the tagline is in Lora, not Fraunces, and the form keeps today's card and amber button (D2's type and colours are B-537); the page stays dark (B-541).
- [ ] **B-538** Fusion's brand where it shows without a pick (B-534's first part): the browser tab icon, the phone home-screen icon, the link preview, and the email layout · Shell, SharedKernel · 2026-11-18
      Look at: a tab on `http://localhost:3000` (graphite tile, the two halves); a shared link's preview (`/opengraph-image.png`: lockup, seam, "Both sides of work."); an email in Mailpit (`http://localhost:8025`): a new company's first-administrator invitation is Fusion's own (graphite band with the lockup, yellow button, Fraunces/Georgia heading, symbol and "Fusion HR" under the card); a company's email keeps its logo and colour on top, with Fusion's symbol and "Sent by … with Fusion" under the card.

## Ready

### Big features

- [ ] **B-564** A company sees in its own Change history what Fusion did to it (opened, modules on/off, renamed, paused, resumed): the build plan's line, left out of B-560 because the history UI keys on access-audit actions and needs new kinds drawn · Identity, Core HR settings · 2026-11-25

Each is a project of its own: a decision page first, then sessions.

- [ ] **B-332** Fusion's front door: agree on Fusion's own identity (logo, wordmark, colours, type, voice) and carry it everywhere Fusion speaks as itself (email template, sign-in and invitation pages, the platform area), then the public landing page before sign-in · Shell, Identity, `@repo/ds` · 2026-11-09
      Merged with B-111 (the landing page) 2026-11-15: two faces of one front door. Today visitors who aren't signed in go straight to `/auth/signin`; the company's own web address belongs here, with hosting (B-164 scope).
      Picked by the user 2026-11-18: "we can start B 332 but it needs discussion, it needs a scoping". Order (user 2026-11-18): the brand first, researched from outside, not from today's screens ("functional at heart"); then where it shows; the landing page last, leaning on the brand's assets.


### Polish


### Cleanup and tooling
- [ ] **B-565** Delete Identity's old Platform directory endpoints, unused since Home replaced the tenants list (B-561): `GET platform-admin/tenants` (list, counts, export) and `GET platform-admin/tenants/activity`, and since B-563 `GET platform-admin/tenants/{id}/access` (continuity health; the company page reads the summary), with their tests · Identity · 2026-11-25



### Parked

Kept so they aren't lost; don't offer them unprompted.

- [ ] **B-230** Parked by the user, 2026-11-06; reaffirmed 2026-11-14: demo fixes belong to a separate demo-dedicated pass; the app and its code come first. Demo photos for Carthage's people (slice 6's row); every page draws initials today · Core HR · 2026-10-31
- [ ] **B-116** Server text in the person's language: emails per recipient, notification and error codes rendered on screen, change history as data; AI output (plan coach, review starters, calibration summaries) in the person's language too (B-114 D8) · Identity, Core HR, Performance · 2026-10-25
      The rest of internationalization (B-105) is done: every screen in EN/FR/AR. User 2026-10-26: "skin b116 for now"; 2026-10-30: low priority. Parked 2026-11-15.
      For Arabic work: the CSS build maps logical insets to left/right through `:lang(ar …)`, so `<html lang>` must be set with `dir`; sheet sides, slide animations and time-axis charts are still physical.
- [ ] **B-169** Core HR extras chosen at checkpoint 2 for later (B-164's scope page, brief §6b); each is the next rung above what B-167 built · Core HR, Shell · 2026-10-30
  - [ ] **B-170** Companies arrange the person page's sections from their own fields (P1 rung 3). User: "Showcase is a nice to have, record it for now".
  - [ ] **B-171** AI data health: likely duplicates, odd job titles, managers with too many reports, with proposed fixes (P4 rung 3). User: "Keep ai for later nice to have potentially".
  - [ ] **B-172** A weekly people digest by email: joiners, leavers, changes, celebrations (D1 rung 3). User: "Record Weekly digest for later".
  - [ ] **B-174** E-signature: HR sends documents to sign; people sign in Fusion; the signed copy and signing record stay on the person. User: "e-signature can stay on nice to haves for now recorded". Shape if built: brief §6b (E1).

## Needs discussion

### Big features


- [ ] **B-442** Help at the sidebar's foot (D-93's second half; the setup half shipped with B-474): search help, what's new with a count, asking the people team with who answers. Nothing feeds it yet: no help articles, no release notes, no "who answers" setting; decide the sources before building. B-521 built the menu (Ask Fusion, Learn Fusion, the tours' switches); search, what's new and asking the people team still need their sources · shell · 2026-11-12
- [ ] **B-499** Subscription plans: which features a company's plan includes (the assistant first; B-503 makes it a module a company has, so a plan only switches modules). User 2026-11-15, on B-147's "who gets it": "could be part of subscription model, which could be parked for later discussion" · Platform · 2026-11-15
### Before hosting

- [ ] **B-547** Host the demo: where the shell, the services, PostgreSQL and mail run, a domain with wildcard DNS and TLS for company addresses (B-542), the hosted settings (`FUSION_HOST`, `Application:PublicBaseUrl`, `Sso:PublicOrigin`, gateway URL), and one way to deploy · Hosting · 2026-11-19 · D-153: bare domain = the static site, `app.` = the shell, wildcard for companies
      Missing from the board until 2026-11-19 (items said "B-164's hosting", but B-164 was the tenant-experience rebuild, closed). Starts with a short plan: options with cost on free tiers, then the user picks. Without wildcard DNS, a setting keeps invitation, activation and reset links on Fusion's own address.
  - [ ] **B-554** The landing page's hosted settings: deploy `apps/site/out` to a static host on the bare domain (clean URLs, `404.html`), set `NEXT_PUBLIC_SITE_URL` (link previews), `NEXT_PUBLIC_APP_URL` (`https://app.<domain>`, sign-in links) and `NEXT_PUBLIC_DEMO_EMAIL` (a real inbox, or the form keeps saying nothing was sent) · `apps/site` · 2026-11-19
  - [ ] **B-546** Demo the hosted app with SSO: a free Microsoft Entra tenant with made-up users and 2–3 Gmail accounts as the demo people, signing in for real · Identity · 2026-11-19
        Can start before hosting (user 2026-11-19, "we still havent done any hosting yet"): Entra and Google both take `http://localhost` return addresses, so the tenant, the app registrations and the demo people are proved against the local stack first; hosting only adds its address to both registrations.
        User 2026-11-19: "i just wanna be able to demo the hosted app, with sso"; on the options, "ms 's thing seems interesting, anyway record this for later". Real providers only sign in real addresses, so the fake `@example.test` people can't use them.
        Leaning (the user's interest): a free Microsoft Entra tenant with made-up users (`amira@<tenant>.onmicrosoft.com`), one app registration with the hosted return address; with a custom domain verified in Entra (TXT on our domain) it can also be Carthage's own provider, the strongest jury moment. Google alongside: 2–3 free Gmail accounts as the demo people's emails, one Google client in "testing" mode (up to 100 listed users, no review). No code; a checklist in `plans/` when it's picked.
        Rejected for now: the built-in test provider in a hosted "demo mode" (anyone could sign in as any demo account; fake-looking to a jury; auth change needing `security-review`). Kept only as a fallback if a real provider fails on the day.
        With it: company addresses need wildcard DNS and TLS; without them, add a setting that keeps invitation, activation and reset links on Fusion's own address (B-542 points them at the company's).
  - [ ] **B-500** Ask Fusion's AI budget before hosting: on free tiers it now runs Gemini (gemini-3.5-flash-lite) first and Groq (gpt-oss-120b) behind it (2026-11-16); Gemini's free daily cap is unknown (only AI Studio shows it) and both free tiers refuse now and then. For hosting: a paid key on the same settings, and a lighter prompt (each question is 2–3 turns, ~2,300 tokens each) · Assistant · 2026-11-15
        Found in build 1's journey: a second question within a minute got "busy". The window says so and offers Try again.
  - [ ] **B-544** The gateway drops a caller's `X-Fusion-Company` (and address headers) when it's reachable from outside: the shell's `/api` proxy writes it from the host, Identity trusts it to pick the address's company (B-542; a forged one only misdirects the forger's own browser) · Gateway · 2026-11-19
  - [ ] **B-539** Link previews need the public address: the shell sets no `metadataBase`, so `og:image` points at `http://localhost:3000` once hosted. Set it from the hosted address (with B-547) · Shell · 2026-11-18
  - [ ] **B-053** Complete the production evidence storage gate · Performance · 2026-10-08
        The tenant retention setting and app-side expiry are implemented under B-056. Production use remains gated until a private shared object store is selected, backup/restore is tested, and malware scanning is in place. Provider selection is still undecided. See [plan](plans/B-053-performance-evidence-storage.md).

- [ ] **B-506** Ask Fusion's skill endpoints have no rate limit of their own: `/api/assistant/ask` is limited per person, but a signed-in person can call `POST api/{module}/assistant/skills/{name}` directly, and one draft of a change fans out to ~30 Gateway calls (each within the caller's own reach, so no data risk). Before hosting: a per-person limit on the skill endpoints (one shared policy in SharedKernel) · Core HR, Performance · 2026-11-16
- [ ] **B-501** Ask Fusion's text search at scale (applies to the shared `EY.HRPlatform.TextSearch` library, Performance and Core HR): each search re-reads the tenant's texts to catch up and builds the asker's readable ids in memory, then scans vectors exactly; fine for demo companies (~600 texts), not for thousands. Before hosting: index on write instead of per search, and an approximate index that keeps the reach filter (pgvector iterative scans) · Performance, Core HR · 2026-11-16
- [ ] **B-498** Re-check proved sign-on domains: once proved by its DNS record (B-296), a domain stays proved even if the record goes or the domain changes hands. Periodic re-checks (and what happens when one fails while the requirement is on) are a product call · Identity · 2026-11-15
