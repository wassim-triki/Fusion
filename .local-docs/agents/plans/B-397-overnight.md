# B-397 overnight: the whole Fusion-wide stack in one unattended run

**Set up 2026-11-13** on the user's words: "the whole stack needs to be covered in one go, I'm going to sleep and I need this fully done … orchestrate, I will paste the prompt you'll give me in a fresh session". The user is asleep: nobody answers questions until morning. This file is the run's brief; `STATE.md` points here and holds where the run stands.

## The scope (board, B-397)

Evidence-settled (sweeps, close ○ when done):
- **B-347** No AI tells. Em dashes anywhere a person reads (browser tab titles first, then wording files, then strings in code): 11 in English wording files, about 225 code lines with one (some are comments: leave comments alone, only text people read). No "100 people · 42 units" stat lines strung with dots: say it as a sentence, or drop it if it isn't needed. No fluffy wording ("the whole story" for a link to the Job tab). Do it in every language file of our apps (en, fr, ar).
- **B-375** The facet filter's hover background radius doesn't match its border (`@repo/ds`).
- **B-382** A person's photo wherever they appear: `PersonInitials` (79 uses) and `AvatarStack` (18) take no photo; `PersonAvatar` (61) does. Every person shown should show their photo when they have one: the server sends `photoUrl` where a DTO names a person and lacks it (role faces, Administrators card, Performance's people lists), and the frontend passes it. Initials only when there is no photo.
- **B-394** Optimistic updates where the walk saw lag: the org chart showing the old hierarchy for a second after a move, invitations not visibly taking effect, flicker after Next in the year's setup. What the user did shows at once and rolls back only if the server refuses (settled in `plans/B-397-foundation.md`: "quick actions apply at once with undo or rollback", U8).

Taste work (decide, build, send to In review with one screen each):
- **B-480** The top bar across Fusion. Today Core HR and Platform put breadcrumbs in the top bar (`apps/core/src/shell/app-breadcrumb.tsx`, `apps/platform/src/shell/platform-breadcrumb.tsx`, `packages/ds/src/shell/app-breadcrumb.tsx`), Performance puts none since B-435, Settings and Performance's year setup put their own. The user: "if we are to choose breadcrumbs in the top bar they have to be for the whole app". **Recommended (decide it, record it):** one breadcrumb for every module, from `@repo/ds`'s `AppBreadcrumb`, showing where a page sits in the hierarchy (Performance › Goals › Company; Core HR › People › Mariam Gharbi; Settings › Performance › Values), never a module's context such as the year. This also matches the foundation's settled rule "a record shows where you are in the top bar". One component, one rule, every shell.
- **B-418** Sections' edges lined up (D-95): on every page of our apps, sections share edges with no gaps or misalignment, by arranging content, never filler. A sweep with the eye: screens of each page, fix what's off.
- **B-376** Empty states, a family per situation (foundation E1 to E7: a page's first use, an empty part of a record, a list that's fine empty, no results after a filter, no search results, a chart with no data, not yet or waiting on someone). Today `PageEmpty` (10 uses, dashed box and an inbox icon) and about 60 grey "No …" strings. Decide one design per situation (D-48's ghost "the page's real shape with what's already true" is the house style for first use; D-66 E2–E6: a record's empty part ghosted in place, a list that's fine empty says so in a few words), build them in `@repo/ds/shell`, apply across our apps.
- **B-379** Loading shapes that match their page (foundation, settled: a page loads in its own shape, nothing shows under about a second, a tab or view switch loads only the part that changes, refreshing keeps the content with a thin running line). 6 route `loading.tsx` and skeletons in about 125 files; several don't match their page (Home, Brand, the import, Organization, Roles). One pass: each page's loading shape is its own layout.
- **B-373** One way to show an entity's details: a person, a unit and others each open in a different kind of panel; move them to the Make a change panel's template (the one the user likes; Core HR, `people` feature). Decide what the template is in `@repo/ds` terms, then move each entity panel onto it.
- **B-333** The invitation page (`/activate-invitation`, shell): rethink it whole. The user's notes are on the board (simpler "Do you work here?", independent columns, a better left column than the plain mark on an empty background, no black fields on black, every variant within the screen). Port of the user's taste: warm and friendly like BambooHR and Upwork.

Not in this run: B-482 (the 1:1s list's right column, left for later by the user), B-396 Core HR chapters (rows after this one), other contributors' modules (Recruitment, Interview, Learning, Onboarding: never edited).

## How decisions are made tonight

Nobody can pick. For each taste item: inventory the situations in the code, choose the design from DESIGN.md, the accepted decisions (`design/decisions.md`, D-01 to D-118), the user's memories (`memory/MEMORY.md`, design doctrine section) and first principles; record it as a decision **D-119 onwards** with the reason and "agent's call overnight 2026-11-13/14, to review"; build it; screen it. No explorer artifact (nobody is awake to answer it). Where two options are close, pick the one that is easier to change later and say so in the decision.

## Order and commits

Heavy jobs one at a time (13.9 GB machine). Commit after each phase (code + board files together), not once at the end, so a cut-off loses at most one phase; this is the user's call for the overnight run, an exception to "one slice, one commit". Before every commit stop the frontend (`stack.ps1 -Down -Only Frontend`): the hook needs about 2.5 GB. Never push.

1. **Sweeps** (B-347, B-375, B-382, B-394). Backend where a DTO lacks a photo: the service's tests. Frontend: touched tests, type-check. Commit.
2. **Decisions** (B-480, B-376, B-379, B-373, B-418, B-333): write D-119 onwards in `design/decisions.md` and the rules into `DESIGN.md` (empty states, loading, panels, top bar, edges). Commit with phase 3a if small.
3. **Builds**, each its own commit: (a) the top bar breadcrumb across every shell; (b) the empty-state family in `@repo/ds/shell` and its use across our apps; (c) the loading shapes; (d) the entity panel template and the moves; (e) the invitation page; (f) the edges sweep, last, over everything built.
4. **Close**: one full backend suite per service changed, the touched apps' tests, a cold `build` of every app whose routes or layouts changed (in the background, one at a time), one screen per new surface (dark, 1440×900, through the shell), board and LOG.

## Checks that are never cut

Server-side authorization and tenant-isolation tests with their negatives wherever a DTO or endpoint changes (photos: a person's photo only where that person may already be seen); `security-review` if anything touches authentication, invitations or who may see whom (B-333 does: run it); type-check; the cold build where routes or layouts changed.

## Morning hand-off

- Board: the sweeps closed ○ in `LOG.md`; each taste item **In review** with what to look at, the localhost link, the account and the screen path; B-397 stays open until they're accepted.
- `STATE.md`: Active work None, Last finished says the run finished (or where it stopped and why), and the one-line next prompt.
- A short morning summary at the top of the run's LOG entry: what was decided (D-numbers), what was built, what to look at first, anything left undone and why.
