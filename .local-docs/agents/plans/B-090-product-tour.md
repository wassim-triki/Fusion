# B-090 Product tour: research and scope

Scope page: `B-090-scope.html`, answers in `B-090-scope.answers.json` once the user picks. Started 2026-11-16.
User's ask, 2026-11-16: "product tour now, like always an extensive and clean research product wise, business and ui, followed by the artefact scoping.. then screens".

## What exists
- The setup guide on Home (D-09, B-188, B-474): five steps computed from what the company has (company, organization and people, invite, who does what, Performance), each an Open link to its screen; Hide is per browser (`fusion.guide.hidden.<tenant>.<user>` in localStorage). B-164 F1 made it the tour's administrator track: each step opens the real screen where the tour takes over.
- A joiner's first week on Home (D-117) and on the Team page (D-27, B-184 checklists).
- Helpful empty states in Core HR that name the next step.
- Ask Fusion (B-147): K4 rung 1, names a screen and opens it. Its K4 rung 3 was "shows you around the screen: the product tour".
- Help at the sidebar's foot (B-442) waits on sources; tours can be its first.

## Findings
- **Length kills tours.** Chameleon's benchmarks: 3–4-step tours ~72–74% finish, 5 steps ~22% (2024), 7+ ~16%. Tours started by the user finish far more often than ones that start themselves. So: many short tours, one per moment, never a long march.
- **Patterns combine.** Best onboarding mixes 2–4: a checklist (motivation; one already ticked raises completion, which our guide does with "your company ✓"), short tours (orientation), contextual hints (discovery), empty states (teach in place). Fifteen-item checklists read as homework.
- **Learn by doing beats pointing.** Linear has no tour: onboarding tasks are real issues. Slack centres on one real action, the first message. Notion tailors by what you said you'd use it for. Fusion's guide already does real work (the import); the tour should wait for the real thing, not a Next button.
- **HRIS practice.** BambooHR: setup modules for new customers (company, employee data, benefits); its new-hire packet shows when and where, get-to-know-you questions and the team's faces before day one. Workday: administrators author Guided Tours on tasks, now replaced by Guidance Workspace QuickTips (company-written tips, translated). HiBob, Personio, Rippling, Deel, Factorial document setup workflows and joiner checklists, not in-app tours.
- **AI guidance.** CHI 2025 (GuidedCopilot, "Do it with me"): people struggle to match a chat answer to the control on screen; visual cues fix it. WalkMe pins AI help on elements. HRIS assistants (Ask BambooHR, Bob, Rippling AI) answer in text. Ask Fusion lighting up the spot is the improvement.
- **Sample data.** Label it and make it removable (Amplitude, HubSpot). B-164 Q1 already chose the setup guide on the company's own data over a sample company; the demo presets give real data for the demo.
- **Libraries.** Shepherd.js is AGPL (commercial licence otherwise); driver.js and react-joyride are MIT but draw their own cards outside React and stop at an app's edge. Fusion's apps are separate Next zones (full page loads between Core HR and Performance), so a tour must resume from a server record.

## Architecture calls (on the page, C1–C7)
One guidance system (guide, welcome, screen tours, Show me) on one engine and one progress record; each module ships its tours beside its screens and Ask Fusion reads the same list; steps offered by what the person can do, skipped when their spot isn't there; real company and real actions; progress kept by Identity on the person's membership (the administrator may not be an employee), replacing today's browser-only Hide; at most four steps, Esc closes, the page stays usable; spotlight and step card in `@repo/ds`, right to left in Arabic.

## Settled scope (2026-11-17)
User: "everything looks good to me". Every pick as preselected ([artifact](https://claude.ai/artifact/MCkKPtGxfhNWDdvuz6Ty8R), `B-090-scope.answers.json`).
- Rungs: G1 setup guide with the tour 3 (tours on arrival, steps wait for the real thing, a finish view) · W1 welcome 3 (three stops, manager and team with faces, company colours) · W2 the company's own words 1 (one welcome message HR writes) · F1 your things to set up 2 (each opens its spot, ticks itself) · T1 screen tours 2 (every main screen of ours, four steps at most) · T2 empty states 2 (Show me how) · T3 what's new 0 · S1 Show me 3 (lights the spot, runs a how-to's tour) · E1 find a tour again 2 (Learn Fusion list in Help) · E2 languages 2 · E3 turning it off 1 (each person) · E4 for the demo 1 (start my tours over).
- Q1 it starts right after accepting the invitation (Home opens on the guide or the welcome). Q2 a screen's tour is offered the first time with a small Show me around, never started by itself.
- Not doing: N1–N8 as listed. Calls C1–C7 stand.

## Next
The screens explorer: drawn on real screenshots of the running app (dark, 1440×900) with real demo data, only the tour's parts drawn on top in the DS's tokens (memory `ui-decisions-shown-per-situation`, fourth round). Situations to draw: the spotlight and step card (a pointing step, a do-it step waiting, a skipped spot), the guide's hand-over and its finish view, the welcome's three stops for Leila Baccouche (employee) and for a manager, the first-week list, Show me around on first visit, Show me from Ask Fusion lighting a spot, Learn Fusion in Help, the company's welcome message in Settings. Variants only where taste decides; labels, not paragraphs.

## Screens explorer (2026-11-17)
[Artifact](https://claude.ai/artifact/35cNwujZWD9NiAFjK6QWvA), `B-090-explorer.html`, db doc `explorer/main`; snapshot to `B-090-explorer.answers.json` when the user picks. Backdrops in `B-090-screens/` (local). Nine moments, seven picks; what was decided without asking is in LOG.

## Sources
- Chameleon benchmark reports 2024, 2025: https://www.chameleon.io/benchmark-report-24 · https://chameleon.io/benchmark-report
- Appcues onboarding patterns: https://www.appcues.com/blog/user-onboarding-ui-ux-patterns
- BambooHR onboarding setup: https://bamboohr.screenstepslive.com/m/61969/l/1892247-onboarding-with-bamboohr · new hire packet: https://bamboohr.screenstepslive.com/m/53914/l/588010-employee-view-of-the-new-hire-packet
- Workday guided tours and Guidance Workspace: https://doc.workday.com/admin-guide/en-us/manage-workday/tenant-configuration/navigation/tar1454525177217.html · https://doc.workday.com/admin-guide/en-us/manage-workday/user-experience/guidance-workspace/faq--guidance-workspace.html.html
- GuidedCopilot, CHI 2025: https://arxiv.org/html/2504.15549v1
- WalkMe Pinned AI: https://www.sap.com/mena-ar/products/technology-platform/walkme-solutions-pinned-ai.html
- Linear's onboarding: https://uxdesign.cc/the-onboarding-linear-built-without-any-ab-testing-b035572ced72
- Tour libraries and licences: https://inlinemanual.com/blog/driverjs-vs-introjs-vs-shepherdjs-vs-reactour
- Sample data practice: https://resources.rework.com/libraries/saas-growth/user-onboarding-best-practices
