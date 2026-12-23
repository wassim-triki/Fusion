# B-808 Who is told, step by step

Asked by the user 2026-12-22: "makes sure each steps that deserve to be sending notifications, that they actually do." Coverage only; how the bell looks is B-808 itself.

**How it was checked.** Each step was done through the API in `midyear-28`, then the bell of the people around it was read, and Mailpit after it. "Rows" means read from what the company's own build recorded (recipient, repeats, email sent). In every step the person who did it was not told. Emails follow the company's and the person's email choice; the bell always shows.

**The fixes** were made in the code of 2026-12-22, each with a test (Core HR 18/0, Performance 26/0, calibration 4/0), then repeated in the running app after the restart, bell and email, except the calibration one.

## The demo's steps

| Step | Who is told, and why | Bell | Email | Proof | State |
|---|---|---|---|---|---|
| Invitation | The person: they need a way in | no (no account yet) | yes | Mailpit: 249 invitations, 249 people | works |
| Change sent for approval | Everyone in HR who can approve it | yes | yes | done | works |
| Change approved | The manager who asked | yes | yes | done | **fixed**: they also got "leaves your team" about their own request |
| | The person, the new manager | yes | yes | done | **fixed**: showed the approver's photo beside the asker's name |
| Change declined | The manager who asked, with the reason | yes | yes | done | works |
| Approved change cancelled by HR | Everyone it had told, and the manager who asked | yes | yes | done | works; kept for the asker with the fix above, and added for leave |
| Year launched | Everyone in the year except who launched it | yes | yes | rows: 224 of 225, 247 of 248, once each | works |
| Team goal published | The team | yes | yes | done | **added** (1) |
| Plan sent | The manager | yes | yes | rows: 274 of 274 to the right manager | works |
| Plan approved, returned | The person | yes | yes | rows: 240 and 39, all to the plan's owner | works |
| Update asked for | The person | yes | yes | done, opens the goal ready to update | works |
| Goal update answering it | Who asked | yes | yes | done | **fixed**: told twice when the goal also turned at risk; now only "at risk" |
| Goal turns at risk or off track | The manager | yes | yes | done | works |
| Ordinary goal update | Nobody | - | - | | left out: noise |
| Feedback asked for | Each colleague asked | yes | yes | done | works |
| Feedback answered or declined | Who asked | yes | yes | done | works |
| 1:1 booked or moved | The other person; both get the calendar invite | yes | invite | rows: 144; moved: done | works |
| 1:1 task added for someone | That person | yes | yes | done, opens on the task | works |
| 1:1 task handed to someone else | The new owner | yes | yes | done: nobody was told | **fixed** |
| Reviews opened | The person, and the three colleagues asked | yes | yes | done | works; wording **fixed** (3) |
| Self-review sent | The manager | yes | yes | done | works |
| Self-review taken back, sent again | The manager, again | yes | yes | done: **the second send was refused** | **fixed** |
| Review sent by the manager | Nobody: the person hears when results are out | - | - | | left out: would give it away early |
| Results released | The person | yes | yes | done | works |
| Results acknowledged | The manager | yes | yes | done | works |
| Praise | The person praised, and their manager | yes | yes | done | works |

## The rest of Performance

| Step | Who is told, and why | Bell | Email | Proof | State |
|---|---|---|---|---|---|
| Feedback given | The person | yes | yes | done | works |
| Feedback for the manager only | The manager, never the person | yes | yes | done | works |
| Development goal added | The other of the two | yes | yes | done, both ways | works |
| Colleague asked for review input | That colleague | yes | yes | done | **fixed**: the manager's photo stood beside the person's name |
| Colleague says no to review input | The manager | yes | yes | done | works |
| Colleague sends review input | Nobody | no | no | read in code | left out (4) |
| Nudge to write a review | The person nudged | yes | yes | done | works |
| Review date moved | Whoever has the task, and the other of the two | yes | yes | done | works |
| Rating changed or kept in calibration | The manager who gave it | yes | yes | tests only: my live try was refused (I sent an out-of-date version) and the results then went out | **fixed**: a manager deciding on their own report was told about it |
| Monthly goal reminder | People with goals to update | yes | yes | rows: 24, once each | works |
| Review reminder | Whoever is due or late | yes | yes | not proven here: runs on dates | |

## The rest of Core HR

| Step | Who is told, and why | Bell | Email | Proof | State |
|---|---|---|---|---|---|
| Leave recorded, moved, cancelled by HR | The person and their manager | yes | yes | done | works; the person **added** (2) |
| A manager's change that needed no approval, cancelled by HR | The manager | yes | yes | done | **fixed** (6) |
| Leave asked for by the manager, approved, then cancelled by HR | The manager | yes | yes | done | **fixed**: from the code, they weren't told of the cancellation |
| Last day set or cancelled | The person's manager | yes | yes | done | works |
| New hire, rehire | Their manager | yes | yes | not proven here (needs a new person) | |
| New home address asked for | HR, then the person | yes | yes | not proven here; an existing test covers the approval | |
| Administrator role given or taken, password changed | The person | no | yes | not proven here (would change real accounts) | |

## Left out on purpose

A reaction to praise, a request withdrawn before anyone answered, a comment on results already acknowledged, talking points added to a 1:1, how often a 1:1 happens, an ordinary goal update, a colleague taken off review input. Each is seen where it happens and would only add to the bell.

## Decided

The user, 2026-12-22: "Yes, tell the team", and "any jusdment calls that amke sense logically liek that, you should make those in the scope of teh notifications". Built the same day and checked live, bell and email, except 3 (tests only):

1. A published team goal tells everyone whose team it is (it opens that goal: the Goals page shows only one when a team has several), never the publisher, and only once the year has launched. Only the goal's own team: teams below it have their own goal page.
2. Leave recorded, changed, ended early or cancelled tells the person too.
3. The note that opens a self-review no longer says "choose colleagues for peer input": Fusion picks them, only the manager changes them.
6. Whoever a change concerns but who wasn't told because they recorded it themselves is told when someone else cancels it (a manager's change that needed no approval).
7. The development goal link goes down to How you'll grow.

Left out: 4, telling the manager each time a colleague sends review input (the review shows it); 5, telling the other person that a 1:1 task is done (the next 1:1 shows it).

## Links

Opened in a browser as Karim Belhadj and Yasmine Hamdi: self-review sent, feedback (own, team), praise, goal at risk, team change, approved request, 1:1 task and job change all land on the right thing. The development goal one stayed at the top of Goals; it now goes down to How you'll grow (7). The other links were checked only as an address the person may read.

Noticed beside it: an approved leave request opens as "Yasmine Hamdi works from Software Engineer, Design Software" on Changes and approvals, instead of naming the leave.
