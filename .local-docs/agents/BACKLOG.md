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
- **IDs:** unique, never reused; next is one above the highest ever used (check `LOG.md`). **Next ID: B-507.**
- **Review gate:** only noticeable, judgment-dependent work goes to In review. Evidence-settled work (backend, refactors, config, small or as-asked fixes) closes straight to `LOG.md` with ○.
- **Closing:** user approval in conversation (or a ticked box) closes ✓; a complaint becomes a Ready child and the parent stays In review.

## In progress

## In review

- [ ] **B-147** Fusion assistant ("Ask Fusion"): one assistant across the app that answers from the company's own data within what the asker may see, and drafts changes the person confirms · Shell, Core HR, Performance · 2026-10-28
      Scope settled 2026-11-15 ([plan](plans/B-147-fusion-assistant.md)): every pick kept, the MCP connector pulled in, retrieval hybrid (user: "a rag system … thats what i want"). Screens round 1 the same day: shapes picked (a floating window, plus a lean way in from search); the look sent back as "AI slop". Round 2 (redrawn on the real app): look taken; a round corner bubble with a hello, question-bubble mark, Ask Fusion first in Ctrl K. Build 1 (it answers) done 2026-11-15; build 2's drafts done 2026-11-16 (row 31); semantic search split off (user 2026-11-16: "commit drafts, search next") and done the same day (row 32). The MCP connector parked until after it.
      Picked over the tour 2026-11-15: the tour should show the assistant; tours break when screens change.
      Plug-in rework, user 2026-11-16: "like a plug and play system, decoupled … easier to later make it sit under a pay wall or sub … it shouldnt just be performance" ([plan](plans/B-147-fusion-assistant.md), P1–P4):
      User 2026-11-09 (B-331 walk): the assistant should act, not only answer, with the person confirming. 2026-10-31: Describe it (B-179) can run on it.
      Look at (build 1): Carthage · Mid-year as `mariam.gharbi@midyear-14.example.test` or `amira.khelifi@midyear-14.example.test` (local password), http://localhost:3000: the corner bubble and its hello, Ctrl J, a suggestion asked (the lookups ticking, then rows), Ctrl K with a question typed, Aicha's page (the chip, "Who did Aicha report to…" as a timeline), and Settings › Details › Ask Fusion turned off (the finder). Deviations from explorer 2: suggestions end in faces only for anniversaries, the window isn't draggable.
      Look at (build 2b, search): as Aicha ask "What did we say about workload in my 1:1s?", as Mariam "What did people say about the release?": quotes under the answer (what each is, who wrote it for whom, when), each opening where it lives. Needs the model once: fusion-dev `embedding-model.ps1`.
      Look at (build 2, drafts): as Mariam ask "Move Aicha Bouazizi to Amira Khelifi's team from <a date>": the draft (each person checked, both teams' counts), the one Confirm, then Undo; and "Praise Aicha for …" (edit the words, pick a value, Post, Undo). After a Confirm, the change in Changes or on Aicha's Coming up says "through Ask Fusion". Confirming makes real demo changes; Undo takes them back.
  - [ ] **B-503** Ask Fusion is something a company has: an Assistant module the platform administrator turns on per company; the bubble and Ctrl K entry only with it. The seam B-499 needs · Identity, Assistant, Shell · 2026-11-16
  - [ ] **B-504** Ask Fusion searches every module's text: the search moves to a shared library, each module keeps its own index and read rules; Core HR adds people's About and the words on changes and requests · Core HR, Performance, Assistant · 2026-11-16
  - [ ] **B-505** Company administration plugs in: administrators ask who holds a role, who hasn't signed in yet, which invitations wait; added without touching the Assistant · Identity · 2026-11-16
- [ ] **B-441** The company's country sets its public holidays: Settings › Details, beside the work week, with the next three holidays; the year setup follows it (default Tunisia) · Core HR, Performance · 2026-11-12
      Look at: `/core/settings/details`, the Public holidays block: where it sits, and whether three upcoming holidays is the right amount.
- [ ] **B-296** A sign-on domain is proved only by a DNS TXT record carrying the company's own token; Settings › Sign-in shows the record to copy and a Check DNS button · Identity, Core HR · 2026-11-05
      Look at: `/core/settings/sign-in`, Email domains, as `amira.khelifi@sso-mw3qfmtb.example.test` (local password): its domain lost its old test-sign-in proof, so it shows the record. Whether the two copy lines and "Waiting for its DNS record" read clearly.

## Ready

### Big features

Each is a project of its own: a decision page first, then sessions. The tour follows the assistant (B-147, In review; build 2 next).

- [ ] **B-090** Product tour: an interactive walkthrough that takes a new tenant from the platform admin's invite through its first real use of Fusion · Shell, Core, Performance · 2026-10-20
      User: another wow factor that, done right, also carries a realistic demo from the tenant's point of view, "taking over after the initial platform admin invite". Open: where it starts and ends, who it's for (tenant admin, HR, manager, employee), guided steps vs. checklist vs. contextual hints, and whether it runs on real or demo data.
      User 2026-10-29: onboard the person in real time, a tutorial that shows them around and guides them to set up their things; would carry the demo too. 2026-10-30: "i would want a product tour, its a good prio feature"; it needs cleanly engineered features first (now built), its storyline is B-166's journey.
      User 2026-10-30, checkpoint 2: one guidance system with B-164's setup guide (F1): the setup guide on Home is the tour's administrator track; each step opens the real screen where the tour takes over. B-167 built the guide for the tour to extend.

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
- [ ] **B-499** Subscription plans: which features a company's plan includes (the assistant first; B-503 makes it a module a company has, so a plan only switches modules). User 2026-11-15, on B-147's "who gets it": "could be part of subscription model, which could be parked for later discussion" · Platform · 2026-11-15
- [ ] **B-332** Fusion's front door: agree on Fusion's own identity (logo, wordmark, colours, type, voice) and carry it everywhere Fusion speaks as itself (email template, sign-in and invitation pages, the platform area), then the public landing page before sign-in · Shell, Identity, `@repo/ds` · 2026-11-09
      Merged with B-111 (the landing page) 2026-11-15: two faces of one front door. Today visitors who aren't signed in go straight to `/auth/signin`; the company's own web address belongs here, with hosting (B-164 scope).

### Before hosting

- [ ] **B-506** Ask Fusion's skill endpoints have no rate limit of their own: `/api/assistant/ask` is limited per person, but a signed-in person can call `POST api/{module}/assistant/skills/{name}` directly, and one draft of a change fans out to ~30 Gateway calls (each within the caller's own reach, so no data risk). Before hosting: a per-person limit on the skill endpoints (one shared policy in SharedKernel) · Core HR, Performance · 2026-11-16
- [ ] **B-501** Ask Fusion's text search at scale (applies to B-504's shared library): each search re-reads the tenant's texts to catch up and builds the asker's readable ids in memory, then scans vectors exactly; fine for demo companies (~600 texts), not for thousands. Before hosting: index on write instead of per search, and an approximate index that keeps the reach filter (pgvector iterative scans) · Performance · 2026-11-16
- [ ] **B-500** Ask Fusion's AI budget: on Groq's free tier a few questions a minute hit its rate limit (each question is 2–3 model turns with nine tools in the prompt); before hosting choose a paid tier, a lighter prompt, or both · Assistant · 2026-11-15
      Found in build 1's journey: a second question within a minute got "busy". The window says so and offers Try again.
- [ ] **B-053** Complete the production evidence storage gate · Performance · 2026-10-08
      The tenant retention setting and app-side expiry are implemented under B-056. Production use remains gated until a private shared object store is selected, backup/restore is tested, and malware scanning is in place. Provider selection is still undecided. See [plan](plans/B-053-performance-evidence-storage.md).
- [ ] **B-498** Re-check proved sign-on domains: once proved by its DNS record (B-296), a domain stays proved even if the record goes or the domain changes hands. Periodic re-checks (and what happens when one fails while the requirement is on) are a product call · Identity · 2026-11-15
