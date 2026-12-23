# B-808 Notifications, redesigned and polished (user 2026-12-21: "redesign and polish everything notifications")

Supersedes the 2026-12-18 "notification settings good enough" call. One item, four surfaces. Canvas first ([[canvas-first-for-taste-rework]],
[[redesigns-bold-not-tweaks]]): an HTML explorer of each surface in its states, the user picks, then code.

## What's there (seen 2026-12-21 on `fresh`, Karim and Nadia, screens in `.work/karim-bell.png`, `karim-settings.png`, `nadia-bell.png`)
- **Bell panel** (`@repo/ds/shell` `NotificationBell`, `notification-bell.tsx`; hosts `apps/shell/.../shell-notification-bell.tsx`,
  `apps/core/src/shell/fusion-notification-bell.tsx`): Karim's 14 items are all "X praised Y" between other people: noise, what's about
  him would drown. Everything under "Earlier"; a blue unread dot on every row; filter chips by module (All / Core HR / Performance), not
  by what the person needs (Unread); no action in place (react, book, approve); the actor's face with a tiny star badge that says
  nothing; "Notification settings" a bare text link in the footer.
- **Pop-up** (same file, `popup`): "Faten has 2 years on Monday", initials though she has a photo, no action (Home's card says Congrats).
- **Personal settings** (`apps/shell/src/features/settings/notifications.tsx`, `/settings/notifications`): a table (About / In Fusion /
  Email), a grey caption under every row ([[no-gray-caption-text]]), In Fusion as inert ticks beside Email switches, chevrons hiding
  the detail; Pop-ups and Sound as a card of grey sublines.
- **Company settings** (`apps/core/src/features/settings/sections/notifications.tsx`): not looked at yet.

## Direction (mine, to draw)
- Bell → an inbox: Today / This week / Earlier; Unread / All; unread carried by weight and a soft row tint, not dots; each row the
  kind's mark in its hue (`KindMark`, [[color-for-kinds-not-people]]) with the actor's face, one plain sentence, the time, and its one
  action in place (React to praise, Book, Approve, Open). Relevance: praise between others shows only for your team, the rest folds
  into one line ("6 praise around TMS Consult this week") or goes (check how Performance fans praise out first: backend).
- Pop-up: face, kind mark, the sentence, the one action, a quiet timer.
- Personal settings: by topic, one row each with the channels as a clear choice, a sample of what arrives instead of captions;
  Pop-ups and Sound with a live preview.
- Company settings: judge after looking.
- Every state: empty ("Nothing new" with what will land here), loading in shape, error row, 1 vs 50 items, long names.

## Checks when built
DS notification-bell vitest, shell settings vitest, type-checks, Performance tests if fan-out changes.
