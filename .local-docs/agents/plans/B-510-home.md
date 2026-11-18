# B-510 Home, per person: build plan

Decisions D-147 to D-151 (`design/decisions.md`). Spec: the explorer's drawings, `plans/B-510-explorer.html` (A for Amira, Leila, Hatem; B for Mouna; C for Mariam) and `plans/B-510-week.html` for This week. Port them closely; the rejected variants are not built.

## What stays
- The setup guide, the company open, the welcome and first week (`home-open`, `setup-guide`, `home-welcome`) lead Home while they show, unchanged.
- Content hooks already on Home: `useFusionWork` (Needs you), `useFusionUpcoming` (This week), `useMyYear` (Your year), `usePraiseFeed` / `useReactToPraise` (Around), `useTeamBand` (team), `useMyWelcome`, `useCompanyYear`. Ask Fusion stays the bubble.

## Sessions
1. **Frame and A** (administrator, employee, joiner). First read the week pick (`ArtifactData get week/main` on the week explorer; save to `plans/B-510-week.answers.json`). Choose the layout by capability (D-147) in `fusion-home.tsx`; build A's band (greeting, lead per person, the org corner from `useTeamBand` plus your manager) and This week as picked; reorder Needs you, This week, Around, Your year. Delete what A replaces.
2. **B for HR.** The 30 days line (anniversaries, returns from leave, planned changes; amber when one waits for you) from Core HR's upcoming events and change requests; Needs you answers a change in place (Approve says its date, D-139). Check the data exists for leave returns; if not, leave that pin out and put it on the board.
3. **C for a manager.** The org corner on the dot grid (the People chart's node, D-130), each report's one thing from goals and 1:1s, the first urgent one opened in place with Ask for an update and Talk it over.

Each: vitest on the touched Home parts, type-check by the hook, a cold shell build (Home's layout changes), screens of the new surface as each person on Carthage · Mid-year compared with the drawing, In review.

## Left out
- Data drawn but not real on Mid-year: nobody holds HR, no recent joiner, Meriem's change request, Khaled's leave. Demo data for them is a separate pass (memory `app-before-demo`).
