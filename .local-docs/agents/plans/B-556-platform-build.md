# B-556 — Platform rebuilt: the build plan

Ports the accepted explorer (`B-556-platform-explorer.html`, verdict in `B-556-platform-explorer.answers.json`) literally. Five slices, one session each, in order; the old Platform screens are deleted as their replacement lands (no second pattern). Fusion's own team (I1) waits until after the demo.

## What the drawing needs that Identity doesn't have yet
- **Weekly sign-ins.** Today only `ApplicationUser.LastLoginAt` (overwritten). Needs a per tenant, per ISO week count of distinct people signed in, recorded at every sign-in (password, SSO, invitation acceptance). From now on only: no backdating (B-557's gotcha).
- **Stage per company.** Waiting on the first administrator → activated → people brought in → running; plus paused, archived and the "needs you" marks (waiting, no administrator who can sign in). Identity has activation status, continuity health and IsActive/IsArchived; "people brought in" and headcount live in Core HR.
- **Core HR facts.** Headcount and the last import (when, how many people and units) per tenant, through a new signed internal endpoint (`internal/corehr/...`, the `CoreRoleFacts` pattern). Identity calls it for the summary; Core stays the owner.
- **Module use.** Per module, per week, distinct people who opened it: a beacon from the shell on module entry to Identity, upserted per user, module, ISO week. Tenant from the token only.
- **Events that say what changed.** `TenantBootstrapAuditEvent.Metadata` carries the actor's name, the modules, the invitee, old and new name; the feed reads as sentences ("Platform Admin opened Sfax Ceramics with Core HR and Performance, and invited Yasmine Trabelsi"). Merged with administrator changes (`AccessAuditEvent`) and Core's imports. A company sees in its own history what Fusion did.
- **Logo and colour at opening.** Provisioning takes `BrandColor` and the logo (today set later by the company).

## Slices
1. **B-559 Identity: Platform's picture of every company.** Weekly sign-in record (migration), stage and marks, Core HR's internal facts endpoint and client, one `GET platform-admin/companies` summary (stage, people, administrators, modules, last 12 weeks of sign-ins, latest line, coming up such as an invitation expiring) and `GET platform-admin/activity` with filters. Platform-admin only; negatives for workforce and tenant administrators; relational suite; `security-review` (new authorization surface). High effort.
2. **B-560 Identity + shell: module use, events with what changed, brand at opening.** Module-visit beacon (authenticated, tenant from claims, cross-tenant negative), weekly per-module counts in the company detail, audit metadata filled at every write, provisioning with colour and logo. Medium.
3. **B-561 Platform app: frame, sidebar and Home.** Sidebar: Home, Activity, the companies with their marks, Open a company. Home: every company on one timeline, the three looks (over time, modules, administrators), week hover, quick-look panel, rescue/resend/resume in the row, Latest and Coming up. Old tenants list and its workspace deleted. Cold build (routes change).
4. **B-562 Platform app: opening a company.** Decide on the left (name then address, checked as typed; modules; colour and logo; first administrator); preview of their first day, sign-in and invitation on the right; after Open the same page becomes the live handover list. Old stepper deleted.
5. **B-563 Platform app: a company's page.** Its row from Home grown into a page: big lane and this week's figure, modules with weekly use, administrators (first when something is wrong), activity with filters, What Fusion sees, set by the company; pause, resume, rename, archive previewed in place and confirmed there. Old record pages deleted.

Then B-557 seeds the roster (several companies at every stage, weeks of sign-ins; ask before any Development-only seeder for the history).

## Verification per slice
Backend: `test-backend.ps1 Identity` (and `CoreHR` in slice 1), relational included; an API journey for the new endpoints with platform-admin and non-admin calls. Frontend: vitest on touched paths, `build:checked` before the commit, one screen per new surface compared with the explorer. Each UI slice goes In review on B-556 with what to look at.
