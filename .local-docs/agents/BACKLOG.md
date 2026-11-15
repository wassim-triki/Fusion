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
- **IDs:** unique, never reused; next is one above the highest ever used (check `LOG.md`). **Next ID: B-499.**
- **Review gate:** only noticeable, judgment-dependent work goes to In review. Evidence-settled work (backend, refactors, config, small or as-asked fixes) closes straight to `LOG.md` with ○.
- **Closing:** user approval in conversation (or a ticked box) closes ✓; a complaint becomes a Ready child and the parent stays In review.

## In progress

## In review

- [ ] **B-441** The company's country sets its public holidays: Settings › Details, beside the work week, with the next three holidays; the year setup follows it (default Tunisia) · Core HR, Performance · 2026-11-12
      Look at: `/core/settings/details`, the Public holidays block: where it sits, and whether three upcoming holidays is the right amount.
- [ ] **B-296** A sign-on domain is proved only by a DNS TXT record carrying the company's own token; Settings › Sign-in shows the record to copy and a Check DNS button · Identity, Core HR · 2026-11-05
      Look at: `/core/settings/sign-in`, Email domains, as `amira.khelifi@sso-mw3qfmtb.example.test` (local password): its domain lost its old test-sign-in proof, so it shows the record. Whether the two copy lines and "Waiting for its DNS record" read clearly.
- [ ] **B-497** Home's Needs you for a calibrator: each flagged review is its own row, answered in place like a plan (the manager's level and why it's flagged, the manager's words, Keep {level} with Undo; Look at it opens calibration to change it with a reason) · Performance · 2026-11-15
      Look at: Home as Amira Khelifi, the administrator, on the `yearend` preset (`amira.khelifi@yearend-3.example.test`, local password): 15 rows. Whether that many reads right on Home, or it should show a few and "N more in calibration".

## Ready

### Big features

Each is a project of its own: a decision page first, then sessions. Row 26 picks between them.

- [ ] **B-090** Product tour: an interactive walkthrough that takes a new tenant from the platform admin's invite through its first real use of Fusion · Shell, Core, Performance · 2026-10-20
      User: another wow factor that, done right, also carries a realistic demo from the tenant's point of view, "taking over after the initial platform admin invite". Open: where it starts and ends, who it's for (tenant admin, HR, manager, employee), guided steps vs. checklist vs. contextual hints, and whether it runs on real or demo data.
      User 2026-10-29: onboard the person in real time, a tutorial that shows them around and guides them to set up their things; would carry the demo too. 2026-10-30: "i would want a product tour, its a good prio feature"; it needs cleanly engineered features first (now built), its storyline is B-166's journey.
      User 2026-10-30, checkpoint 2: one guidance system with B-164's setup guide (F1): the setup guide on Home is the tour's administrator track; each step opens the real screen where the tour takes over. B-167 built the guide for the tour to extend.
- [ ] **B-147** Fusion assistant: one AI assistant across the app that answers questions from the tenant's own data (people, org, goals, reviews, conversations) through retrieval over our modules, within what the asker may see; another wow feature for the demo. Decide scope, which modules it reads first, and how it respects permissions (retrieval runs as the asker, never a wider index) · Shell, Core HR, Performance · 2026-10-28
      User 2026-10-31: the change drafter (B-179) could use it too, as a wow factor rather than a need; today it sends the company's whole lists, which fits.
      User 2026-11-09 (B-331 walk, after Describe it in Make a change): the assistant should act, not only answer: describe what you want in words and it does it, like Describe it drafts a change today, with the person confirming. Details later.
      2026-10-30, B-164 scope: questions about people in plain words (D2 rung 3, reports) land here; "describe a change" (I2) shares its AI plumbing. Moved up to Ready 2026-11-15 (user agreed the board proposal): our modules are built, so its old wait on B-163 is gone.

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

- [ ] **B-442** Help at the sidebar's foot (D-93's second half; the setup half shipped with B-474): search help, what's new with a count, asking the people team with who answers. Nothing feeds it yet: no help articles, no release notes, no "who answers" setting; decide the sources before building · shell · 2026-11-12
- [ ] **B-332** Fusion's front door: agree on Fusion's own identity (logo, wordmark, colours, type, voice) and carry it everywhere Fusion speaks as itself (email template, sign-in and invitation pages, the platform area), then the public landing page before sign-in · Shell, Identity, `@repo/ds` · 2026-11-09
      Merged with B-111 (the landing page) 2026-11-15: two faces of one front door. Today visitors who aren't signed in go straight to `/auth/signin`; the company's own web address belongs here, with hosting (B-164 scope).

### Before hosting

- [ ] **B-053** Complete the production evidence storage gate · Performance · 2026-10-08
      The tenant retention setting and app-side expiry are implemented under B-056. Production use remains gated until a private shared object store is selected, backup/restore is tested, and malware scanning is in place. Provider selection is still undecided. See [plan](plans/B-053-performance-evidence-storage.md).
- [ ] **B-498** Re-check proved sign-on domains: once proved by its DNS record (B-296), a domain stays proved even if the record goes or the domain changes hands. Periodic re-checks (and what happens when one fails while the requirement is on) are a product call · Identity · 2026-11-15
