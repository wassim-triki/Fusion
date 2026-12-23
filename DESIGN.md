# Fusion Design

The design authority for Fusion's user-facing surfaces (shell and the micro-frontends built on `@repo/ds`). It records settled decisions and what breaks when one is undone. Exact values live in `Frontend/packages/ds/src/styles/tokens.css`; this file says how to use them.

**Index:** 1 Overview · 2 Colors · 3 Typography · 4 Layout · 5 Elevation & Depth · 6 Shapes · 7 Components · 8 Writing · 9 Do's and Don'ts (incl. the review checklist)

---

## 1. Overview

**Character: Structured Humanism.** A precise operating system for people: confident, composed, information-rich, unmistakably human. Users should describe it as clear, polished, confident, modern, and surprisingly pleasant for serious HR software. Never generic, sterile, card-heavy, flashy, or obviously stock shadcn.

| Be | Without becoming |
|---|---|
| Bold | Loud |
| Human | Cute |
| Dense | Cramped |
| Refined | Precious |
| Structured | Boxed-in |
| Minimal | Empty |
| Expressive | Decorative |

**The brief, for any design skill or agent:** Fusion is serious HR software that feels friendly and alive, never a legacy enterprise console or a marketing site. Friendly is never cute or playful. People come first: faces, names and real events give it life, and motion responds to what changes. Distinctiveness comes from hierarchy, typography, composition and polish inside a calm operational product, never from hero sections, gradients or bold aesthetic experiments. The goals: cleanliness, a "wow" that comes from polish and clarity, consistency across modules, and UI that explains itself.

### Principles

1. **Start from user intent.** Know why the user is here and design the flow around that job. Choose components after the interaction, not before.
2. **Design for the hunt, not the read.** People arrive with a question and scan for the answer. Composition must lead the eye to it before any sentence is read. Decide what users scan (key facts, status, figures) versus what they read in detail.
3. **The interface speaks first.** Placement, grouping, labels, visible state, defaults and action availability carry meaning. Copy supports; it never compensates for a weak layout. If a screen needs explaining, fix the screen.
4. **Choose the natural interaction, not the convenient CRUD.** Forms, tables, cards, selects and dialogs are tools, not defaults. Org structure is spatial and directly manipulable; repeated comparable records are a table; frequent light edits are inline; finding a known item is search; time-bound work is a timeline. Never map DTO fields one-to-one to inputs.
5. **Hierarchy before decoration,** in this order: position and layout, typography, spacing, contrast and color, surface, border and elevation, decoration. Every screen answers: where am I, what is this, what matters most, what can I do, what needs attention.
6. **One obvious primary path and one dominant state.** The primary task, current state and next action are clear within seconds. Controls, status, counts and results never contradict each other.
7. **Progressive disclosure.** Show what's needed to understand and act first; keep detail available without competing. Complexity may exist; it may not all demand attention at once.
8. **Leverage conventions.** Users expect navigation, actions and flow where they've always been. Break a convention only when it clearly improves the task.
9. **Controls are promises.** A control's visual weight matches its consequence. Reversible actions stay light; consequential or hard-to-reverse ones earn confirmation or review.
10. **Temporary work recedes.** Setup and processing stay truthful while active, then step back so the business result is the focus. Design the common journey first; edge cases must be safe, not dominant.
11. **Design for real content.** Long names, long translations, empty values, many items, one item, contrast on images. A layout that only works with ideal data is not done.
12. **Consistency over local cleverness,** bent on purpose. The system is a shared language; bending a rule is a deliberate, stated choice, never an accident. A pattern that recurs becomes a shared `@repo/ds` pattern instead of a fourth local copy.
13. **Existing UI is evidence, not authority.** "It already looks acceptable" is no reason to keep a weak interaction. Redesign freely instead of propagating it for consistency.

---

## 2. Colors

Tokens: `tokens.css` (`--background`, `--section`, `--card`, `--inlay`, `--popover`, `--primary`, `--primary-tint`, `--primary-ink`, `--success|warning|info|destructive` with `-subtle`, `--border`, `--ring`, `--chart-1..5`, `--identity-1..5`). Dark is the primary theme; light must keep the same hierarchy.

- **Color has four jobs:** identity, hierarchy, semantic state, interaction. Never decoration.
- **Amber is punctuation.** It marks primary actions, selected navigation, focus, key interactive state, progress fills and the one decision that matters. It never colors every heading, border, icon or card. A screen must still feel designed if the amber button disappeared.
- **Semantic colors are consistent** (success, warning, danger, info) and never carry meaning alone: pair with text, icon or position.
- **Neutrals stay perceptibly distinct:** canvas, surfaces, borders, primary, secondary, muted and disabled text. Avoid "gray soup", where everything lives in one narrow gray range.
- **No independent module palettes.** Interest comes from typography, composition, density and information design, not new hues.
- **Identity hues** (`--identity-1..5`) tell apart categories people recognise by colour, today the company values on praise and feedback. A category keeps its hue everywhere (assigned from its id); they never carry state, emphasis or decoration.

---

## 3. Typography

Families load centrally from `@repo/ds` (self-hosted, no CDN, no module font imports):
- **Geist**, the system voice: navigation, controls, labels, tables, operational text, metrics, numbers, dates, fields being edited.
- **Lora**, the human voice: page titles, section titles, rare display moments, and words people wrote for others to read (goal titles, praise, feedback, review answers) (D-47).
- **Geist Mono**, the identifier voice: codes, IDs, audit values, technical strings only.

Rule: **sans for the system, serif for the human,** visible but scarce. If unsure, use Geist. What a person wrote for others to read (a bio, praise, feedback, a note, a comment, an answer) always shows through `Said` (`@repo/ds/shell`): Lora, in quotes that follow the language, wherever it appears, cards included (user, 2026-10-31). A goal's title is words a person wrote and reads in Lora (D-47); names and values typed into fields (a job title, a code) are data and stay Geist, and so does any field being edited.

**Use semantic roles only** (utilities in `tokens.css`; metrics are owned there):

| Role | Use for |
|---|---|
| `type-display` (Lora) | a rare arrival or milestone moment |
| `type-moment` / `type-moment-figure` (Lora) | a page's one moment written large and the figures under it (the Year's next step, the release; D-105) |
| `type-page-title` (Lora) | the single `h1` of a page or workspace |
| `type-section-title` (Lora, D-47) | a major task section |
| `type-subsection-title` | a subdivision inside a section |
| `type-panel-title` | card, panel, dialog, drawer, inspector titles |
| `type-body` / `type-body-secondary` | operational copy / lower-priority copy (hierarchy by color, not smaller size) |
| `type-narrative` (Lora) | sustained people-authored prose, max `70ch` |
| `type-label` | form and control labels, compact descriptors |
| `type-meta` | timestamps, provenance, counts, secondary context |
| `type-meta-strong` | small text that must stand out: a count, a chip's word, a short state |
| `type-mark` | a character or figure inside a small mark (initials or a number in a 24px circle) |
| `type-eyebrow` | a short, meaningful overline, sparingly |
| `type-metric` | counts, percentages, scores (tabular numerals) |
| `type-metric-lg` / `type-metric-md` | company population / department counts on the company history page |
| `type-code` (Mono) | IDs, codes, technical strings |

- Exactly one page title per page; it must be unmistakable from section titles.
- Roles may combine with color, alignment, truncation and width utilities, never with family, size, weight, line-height or tracking overrides. A weight on its own is inline emphasis inside text (`<b>`); stacked on a role or a size it is an override. No `font-serif`, `font-mono` or literal families in modules; a missing role is a DS change.
- Numbers, dates and money stay Geist with tabular numerals where alignment matters.
- Readability: narrative lines 65–75ch; text inputs at least `1rem` on touch layouts; titles wrap without clipping (truncate repeated rows, never the only title); small text only for genuinely secondary information.

---

## 4. Layout

**Density is comfortable-compact.** Operational screens are not marketing pages, and forms are not spreadsheets. Density follows the task: compact for data exploration, moderate and well-grouped for configuration, airy with disclosure for guided setup, readable for self-service.

**Spacing is information.** Tight spacing shows belonging and larger spacing shows separation, with visible rhythm at page, section, component and control level (DS scale only). Large empty areas need a reason; "premium" is not sparse.

**Edges and grouping:**
- **Align to shared edges,** like a receipt, not a collage. Fill a gap by aligning what exists, never by inventing content for it.
- **Peers end together** (D-124): sections side by side in a grid share their top edge and end together; a column of sections shares the page's edges; no lone card in a half-empty row (it widens or moves beside what it relates to). The document sidebar stays unframed and never height-matched.
- **Differentiate rather than pad.** When a screen reads like a chore, group by the dimension users hunt by (date, status, owner) and vary row anchors (avatar, icon, chip, figure) so items are told apart before they're read. More whitespace is not the fix.
- **Dissolve containers.** Group with alignment, columns, a single rule and spacing first. No borders on borders, no cards in cards.

**Page anatomy:** context or breadcrumb when meaningful → header (title; a description only when it adds what the title can't) → primary action plus limited secondary actions → status or context → filters or local navigation → main content → pagination or supporting detail. Don't invent a new page structure per feature, and don't narrate under the title.

**A section's title lives inside its section.** The title and its actions (a count, "Give praise", "My plan") sit on the first line inside the section's frame, never as a heading on the canvas with the frame starting below it (B-225). Use `Section` from `@repo/ds/shell` (padded body, or `flush` for rows edge to edge under a hairline); `SettingsBlock` is built on it. A list of rows is one section with its rows inside; objects set into a section step up to `bg-inlay`.

**Document + sidebar** (a page about one entity: a plan, a record, a review):
- Frame objects, never columns. Each section of the main column is one frame with its title inside; it ends where its content ends.
- The sidebar is unframed: property groups separated by hairlines, sticky (`lg:sticky lg:top-6`), never height-matched.
- Never stretch to fill: no `flex-1` last child, no stretched grid cells, no `mt-auto` footers to meet another column.
- Primary actions live in the page header; a section's action sits on that section's title line, inside the section.
- The sidebar carries only what the main column doesn't. A block that only balances height is deleted.
- Pages about scanning or comparing collections (roster, queue) are one full-width column of sections; context sits beside the section where it's acted on.

**Navigation represents jobs, not entities.** Feature ≠ page, entity ≠ nav item, permission ≠ persona. A sidebar item must be a distinct, recurring job people would name ("I need to go to X"); entities, scopes and states live inside an existing job. Sparse navigation is not a defect; never add entries to fill a sidebar. Users must always see the current module, location and selected item, and a way back; active state is unmistakable; tabs switch sibling views only; no hover-only critical navigation.
- **The top bar's breadcrumb** (D-119): every page of every module, one component (`AppBreadcrumb`): module › section › the record by its name (never an id); Settings › module › section; Home reads Home. The last crumb is the page; a level without a page isn't a link. Never a module's context (the year) or a tab, and never repeated in the page's body.
- **Overview** answers only: what state is this in, what needs me, where do I go next. Every section ends in a workspace or record; no roster tables, full trees, forms or dashboards. Sections compose from capabilities and state, never a persona switch.
- **One canonical record per object,** addressed by its owning context (e.g. `{cycleId, objectiveId}`), never by "current cycle". Reading a record is not entering the workspace that manages it.
- Performance's shape: Year · Goals · 1:1s · Feedback · Reviews (D-33); its settings live in Fusion Settings. 1:1s and Feedback belong to people, not years.
- **Modules in one sidebar** (D-45): each module is a group that folds, open by default; Home and Settings sit outside the groups. No module switcher.
- **Your menu** (D-82): your face, top right (profile, notifications, language, theme, sign out). The sidebar's foot holds only what earns its place there (B-415).
- **A record opened from a page** (D-61): a panel over the page it was opened from, Escape and the scrim closing it; the quick look for a record. A goal opens this way in every state, a company goal included.
- **An entity's panel** (D-122): `RecordPanel` from `@repo/ds/shell`, the Make a change panel's frame: 480 px, a header row (mark, eyebrow, name, one line, close), titled groups under a hairline, actions in a footer. People, open roles and units open in it; on the org chart it floats over the stage in the same frame.
- **A short task** (D-63): a small dialog over the page (a progress update), saved with a message and Undo.
- **A message** (D-191): `toast` from `@repo/ds/toast`, the one dark pill at the bottom centre that says what a click did. One sentence, one at a time, with at most one button (Undo, Retry, Reload). `success` when it went through, `warning` when it went through with something to know or couldn't be done as asked, `error` when it failed. Only for what the page doesn't already show: saving while someone writes is said quietly in the page's header, and speaks up only when it fails. A bar fixed at the bottom of a page carries `data-bottom-bar`, so the pill sits above it. News from someone else is the bell's card, never this.
- **Steps of a flow** (D-67): where a person stands in a flow they go through (a review round) is a line of its steps, the current one lit with who holds it.
- **Can't be taken back** (D-72): previewed in place on the page it changes (who it reaches, with faces and counts, and that it's final), then confirmed there. When the press needs a yes first, ask in a dialog (what happens, who is told, the way to keep things as they are); never swap a second button in under the first, where a double click confirms it. **Long work:** a live count as it happens, faces landing as each one is done.

**Responsive:** preserve the primary task and critical actions; reflow before shrinking text; collapse secondary controls; tables scroll inside their frame, never the page; no essential info behind unexplained icons.

---

## 5. Elevation & Depth

**Depth is tone** (D-32). The page and its bands share one soft tone; cards step up from it. Dark mode is graphite, never near-black, and each nested level is a step lighter. Light mode: white cards a full step above a mist page (`#EDEDF2`), inlays set into a card a step below it; light steps must look as large as dark ones (B-593).

| Tone | Utility | For |
|---|---|---|
| Canvas | `bg-background` | the page itself, never nested |
| Band | `bg-section` | heroes and bands (a person's or team's header, a front page's opening, chart stages): the page's own tone, so they read as the page, not a box. A frame that must stand out on the page is a card |
| Card | `bg-card` | objects: rows, cards, tables, rails, inspectors |
| Inlay | `bg-inlay` | blocks set into a card: notes, fact groups, editors, table headers, chips at rest |
| Overlay | `bg-popover` | dialogs, sheets, drawers, menus, floating bars (with shadow) |

1. A child is always a higher tier than its parent (band → card → inlay). Tiers may be skipped, never reversed.
2. No fourth neutral tone: inside an inlay, separate with dividers.
3. Peers share a tone.
4. Container fills are opaque tokens. Translucent neutrals (`bg-muted/30`, `bg-card/60`) are only for state variants, small marks and DS controls; lint warns at rest.
5. Groups inside an overlay are unfilled (border or divider). Sticky footers in an overlay take `bg-popover`.
6. Empty and drop placeholders have no fill: a dashed border on the parent's tone.
7. Emphasis is not a tone: semantic tints mark state on top of the right tier, never replace it.
8. Controls carry their own lift via DS variants; never paint them with a surface tone.
9. Section, card and inlay frames have no border: the tone step is their edge (`Card` ships borderless). Borders stay for controls, chips and picks at rest, dividers inside a frame, overlays, dashed placeholders and state rings (`border-primary-ring`). Light mode keeps the same rule: never a border in light where dark has none.

**Shadows mean real elevation** (`shadow-raised`, `shadow-overlay` only): dropdowns, dialogs, popovers, dragged objects. A shadow must answer "elevated above what?"; if nothing, remove it. Static content stays flat; nested elevation is rare. Borders clarify structure, state or separation; not every container gets one.

---

## 6. Shapes

**Corners are squircles** (continuous curvature, `corner-shape: squircle`), calibrated a step rounder than the ChatGPT desktop app. At half a control's height a squircle reads as a soft button, not a pill. Unsupported browsers fall back to smaller circular radii. Screens never set corner shape or tier themselves.

**Radius is a role, never a number** (`rounded-<role>`, values in `tokens.css` `--corner-*`):

| Role | Use |
|---|---|
| `surface` | cards, grouped settings, standalone rows, alerts, popovers, dialogs, empty states (size-independent) |
| `control` | buttons, inputs, selects, chips, icon buttons, tabs, tooltips, icon wells, containers nested in a padded surface |
| `control-sm` | controls under 32px tall |
| `menu` | dropdown, select, combobox, command, navigation-menu panels |
| `inset` | items inside a padded menu |
| `nested` | items inside a control-sized group (tab triggers, segmented thumbs) |
| `detail` | checkboxes, swatches, tiny marks |
| `full` | capsule semantics only: switch, avatar, status dots, progress |

- Hierarchy lives in the corner: surface > menu > control > nested > detail. Nested corners are concentric (child = parent − padding); a control is always visibly tighter than its container.
- Pills are a semantic exception (status, tags, segmented choices), not the default shape.
- Third-party chrome (chart tooltips, React Flow controls) uses `var(--radius-<role>)` too.
- Raw Tailwind radius steps and arbitrary values are banned in owned apps (lint-enforced).

**Sizes are roles too** (B-776, `--spacing-*` in `tokens.css`):

| Role | Use |
|---|---|
| `h-control` (36) | every control in a page, a header or a toolbar: buttons, fields, selects, pickers, segmented choices, tabs |
| `h-control-sm` (30) | dense spots: filter chips, a table's toolbar, row actions, pagination, small segmented choices |
| `p-surface` (24) | a card's inner edge; `Section`, `DataTable` and rows set into a card share it, so their edges line up |

Controls in one row share a height. A screen doesn't set a control's height or a card's padding with numbers; a missing size is a DS change.

---

## 7. Components

**Layers:** tokens → accessible primitives (shadcn/Radix) → Fusion components (`@repo/ds`) → product patterns → screens. Primitives give accessibility and behavior, not identity; default shadcn composition is never a design decision. Prefer, in order: an existing Fusion pattern, a Fusion component, an approved primitive, a new shared pattern (when recurrent), and a local one-off only when the need is truly local. Missing from the DS is not permission for generic UI: design the right thing, build it locally from accessible primitives in Fusion's character, and promote it once it recurs. `@repo/ui` is not reintroduced into migrated surfaces.

**Actions.** One primary per decision area, visually dominant. Secondary is visibly secondary; quiet actions don't compete; destructive is reserved for real risk and separated from safe actions. Never a row of equal buttons where wording alone sets priority. Icon-only only for conventional actions, always with an accessible name.

**Forms.** Guided, not bureaucratic: meaningful groups, visible labels (placeholders aren't labels), consistent required/optional, validation next to the field. Helper text only for a real constraint, consequence or ambiguity, never to restate the label; a field that keeps needing help needs a better label or control. Long forms use sections, disclosure and steps only for genuine sequential commitment; don't wizard a short form. Make clear whether a change is saved immediately, staged, submitted for approval, destructive or reversible. Reach for conditional fields, inline options, summaries and live previews before stacked `label | input` rows.
- **Fields are carved in:** an input, textarea or select sits darker than the surface it's on (`Input`, `Textarea` and the DS pickers carry it; never repaint them lighter). (B-227) A picker in a toolbar or a page's header is a control, not a field: `variant="control"` on `SelectTrigger`, `DatePicker` and `DateRangePicker` draws it like a quiet (`outline`) button (B-776, B-788).
- **DS controls only:** dates through `DatePicker` and `Calendar` from `@repo/ds`, never a native `type="date"` input or the browser's calendar (lint-guarded); the same for any primitive the DS has (select, combobox, switch, checkbox).

**Tables.** First-class, built on `<DataTable>` from `@repo/ds/data-table` (TanStack Table v9), never hand-rolled. Use a table when comparison matters; not when hierarchy, sequence or direct manipulation is the point.
- **One frame:** toolbar, `bg-inlay` header, rows and footer in one `bg-card` object; loading, empty and no-match states render inside it, so the table never changes shape.
- **One grid:** every band starts on the card's inset (`p-surface`), columns a tighter gap apart. Fixed heights: toolbar 56, header 40, rows 56, footer 48.
- **One control shape:** search leads, then filter chips, actions pinned to the end; `h-control-sm` controls with the control radius; no pills, no sort select, no separate views control.
- **Filters are chips** from one model (`useDataTable({ filters })`). A `pinned` field is the table's primary question (always shown, resets to "All"). "Filter" adds one via the DS dropdown (options submenu or date popover). Active filters read as sentences, edit in place, apply at once. Only options and date-range kinds. A filter that mirrors another control drives that control's state.
- **Headers:** sentence case, muted, click to sort; the default sort puts what needs action first.
- **Cells:** `DataTableCellStack` (entity + detail line), `StatusBadge`, `DataTableCellNumber` (tabular figures), `DataTableCellProgress` (bar + figure), `DataTableCellEmpty` (faint dash or a short note). A cell never restates another column.
- **Rows:** a row that opens something is clickable and ends in a chevron or a row menu, never both. Only a decision the user owns earns a button. Emphasize with one channel.
- **Accent:** amber marks state only (active count, sort arrow, current page, hover chevron, progress, the one decision button).
- **Footer:** range left ("1–10 of 14 people"), rows-per-page and pager right; controls disable rather than disappear.
- "No matches + Clear filters" differs from an empty dataset; skeletons use the live columns; below `minWidth` the table scrolls in its frame.

**Choices** come from `@repo/ds/choice`, never a hand-made group of pressed buttons or radios (lint-guarded). Pick by the job:
- **Segmented:** one of 2–4 short options, always visible: a view switch (with icons), a setting like cadence or language, a direction.
- **ChoiceMatrix:** many rows picking from the same few options; each option is a column said once.
- **FilterChips:** narrowing a list or feed, one at a time (optionally clearable) or several.
- **QuickPicks:** shortcuts beside a field that fill it; the field holds the answer.
- **OptionCards:** one choice whose options each need a line (or a picture) to explain.

Selection is an amber tint everywhere: the primary tint, with no ring on borderless choices (Segmented, tabs); bordered ones (chips, option cards) colour their border too. Segmented is the one exception (B-777, user picked "brand"): its chosen option is a brand-filled segment that slides between options, on the control fill among a toolbar's controls or carved in (`variant="field"`) as an answer in a form or settings. Its `views` tone (a page's own views, no track) stays drawn like the page's tabs. A real one-off toggle (a chart node, a single on/off filter) or a picker whose options carry their own meaning in colour (progress status, competency values, the rating scale) stays bespoke, with a lint-disable line saying why.

**Search and filters.** Searches with different scopes must look different. Active filters are visible and clearable; advanced ones use disclosure; filtered-empty differs from truly empty.

**States** (every async or stateful view): loading, empty, no results, success, warning, error, partial failure, disabled, permission denied.
- **Loading** (D-121): a page's first load draws its own layout in skeleton blocks (its bands, cards and rows where they will be), nothing under about 300 ms; the route's `loading.tsx` and the page's in-page skeleton are one component. A tab or view switch reloads only what changes; a refresh keeps the content with the thin running line; actions show local progress. The app frame always renders. Long work shows real activity, never fake progress or a static "Processing…".
- **Empty** (D-120), one family by situation, `EmptyState` from `@repo/ds/shell`: first use is a ghost (below); an empty part of a record stays in its frame, striped, one line and one action for whoever can fill it; a list that's fine empty says so in a few words, no box or icon; no results after a filter names it with Clear filters; no search results quote the words; an empty chart keeps its frame and axis with a striped band; not yet or waiting says when or on whom. No dashed box with an icon; one short line, one relevant action, no explanations or filler.
- **First use** (D-48, D-56): a page before anything exists shows a ghost of what fills in, in its real shape and with what's already true (everyone in the first step, the later steps as empty outlines), never a blank page or a sentence about it.
- **Waiting on someone** (D-49): who it's with, since when, and a nudge.
- **No summary tiles** (D-75): never a row of tiles of icon, bold title and muted caption (under a next step, a header or anywhere); show the thing itself or nothing.
- **Fusion's work, marked** (D-50): the sparkle for AI only; anything else Fusion filled in says so in a few quiet words ("Shared evenly", "From the measure"). A goal's grade shows as the number with a measure icon whose tooltip gives the measure's words (D-51).
- **Failure:** one family, `PageState`: plain words, no status codes, one small drawing with one movement, a next step, the frame kept around it. Only failure pages get a drawing; ordinary empty states don't.
- **Error:** what happened, what it affects, what to do. No vague "Something went wrong" when the cause is known.
- **Success:** lightweight confirmation; never a dialog for routine actions.

**Confirmation.** Only for destructive, hard-to-reverse, high-impact, permission-sensitive or surprising actions. Prefer undo when a safe model exists. Copy names the action and its consequence, never "Are you sure?".

**Overlays by task depth.** Dialog: confirmation, short focused tasks, compact edits. Drawer: contextual inspection or light editing without losing the list. Dedicated page: deep workflows, complex editing, multi-section tasks. Don't force complex forms into dialogs.

**Status.** Consistent across modules. No generic badges (D-52): state is carried by where a thing sits (a step, a group), a bar's colour, or its word in its state colour with its Hugeicons glyph (D-78: On track, At risk, Off track); an empty bar is striped, never a flat track (D-83); pills are for things that are pills (filters, a chosen value), never sprinkled on rows as status. Routine success is transient, not a permanent badge. Important state never hides in muted metadata.

**Visuals over labels.** Prefer a shape, mark, diagram, chip or state that registers instantly over text that must be read: a timeline over a date range, a filled segment over "2 of 3". The visual must encode meaning; a glyph beside every label is decoration.

**Icons.** Hugeicons everywhere (D-78), through the one adapter `@repo/ds/icons` (Lucide's names kept; `lucide-react` is lint-guarded out of our apps and packages). Tabs carry icons (`LinkTabs`' `icon`). Never mix sets in one composition. An icon must aid recognition, state, navigation or discoverability, or it goes. Same concept, same icon everywhere. Default `size-4`, baseline-aligned, text-colored unless semantic. Unfamiliar actions keep a visible label.

**Icon map (B-493).** One meaning per glyph; an alias in `icons.tsx` (`UserRoundPlus`, `UsersRound`, `CalendarRange`, …) is the same glyph and the same meaning. A new meaning gets a new export there, never a borrowed glyph.

| Glyph | Means | Not for |
| --- | --- | --- |
| `UserPlus` | Invite to Fusion (send or resend the invitation) | adding a person: `Joins` |
| `Joins` | Someone new: add a person, a joiner, someone moving in | |
| `User` | One person: a profile, you, an owner, a photo not yet set | |
| `Users` | People, a group of them (People, peers, a population) | your team: `Team` |
| `Team` | Your team: My team, the people you work with or lead | |
| `Mail` | Email: write to them (`mailto:`), an email address, an email sent | copying an address: `Copy` |
| `Copy` | Copy to the clipboard | |
| `Building2` | A unit (team, department) | the company: `Landmark` |
| `Landmark` | The company (a tenant on Platform) | |
| `Network` | The org chart and Organization | a unit: `Building2` |
| `MapPin` | A place | |
| `Briefcase` | A job, an open role | |
| `Layers` | A set of things: a job family, a review round, all tenants | products: `Blocks` |
| `Blocks` | Products a company has | |
| `Target` | Objectives, goals, the Performance tab | |
| `OneOnOnes` | 1:1s | |
| `MessagesSquare` (`FeedbackIcon`) | Feedback | 1:1s |
| `Sparkles` | Fusion suggested or drafted it (AI or rules) | |
| `Clock` | Time: when, due, how long, waiting | activity: `History` |
| `History` | What happened before: activity, history, carried from last year | |
| `CalendarDays` | Dates, a period, the year | |
| `RefreshCw` | Try again, reload, issue a fresh one, ask for an update | bringing back: `RotateCcw` |
| `RotateCcw` | Bring back (un-retire, reactivate), start over | try again: `RefreshCw` |
| `Undo2` | Undo an edit in place | |
| `Lock` | Can't be changed (fixed once sent, locked); the password field | private: `EyeOff` |
| `Eye` / `EyeOff` | Who sees it / private (only some see it); show or hide a password | |
| `LockKeyhole` | Access (the Access tab) | |
| `Archive` | Archive or retire, with a way back | |
| `LayoutDashboard` | Overview | |
| `LayoutGrid` | Cards view (beside `List`) | |

**Motion is functional.** It shows what changed, preserves orientation, or answers an action: expand and collapse, overlays, state changes, reordering, progress, revealing a control when it's needed (progressive disclosure). Use the DS duration and easing tokens (`--duration-*`, `--ease-*`) and plain `animate-*` utilities. Quick, controlled, coherent; never slow decoration, bounce, simultaneous unrelated movement, or anything that delays interaction. Nothing floats up on hover and nothing moves perpetually.

**People are people.** Person-centric surfaces use a consistent identity grammar: display name in a real type role, a quiet secondary identifier, meaningful current context, restrained initials (photos only when they exist). No invented avatars or illustrations.

**Permissions: hide, don't deny.** Never show an action that fails only after submission. Disable only when seeing the unavailable capability helps understanding; otherwise hide it. Sensitive actions show their impact; tenant context is never ambiguous; roles use human language.

**AI moments.** Sparkles belongs only to deliberate AI-interpretation experiences (e.g. organization import). It never means "new", "smart" or "premium". AI shows through the result, not a motif.

**Accessibility is built in:** keyboard operation, visible focus, semantic HTML, accessible names, contrast that meets standards, state never by color alone, usable hit targets, heading order that matches the hierarchy, disabled distinct from read-only. Don't break primitives' built-in accessibility with styling.

---

## 8. Writing

Product language, not assistant language: concise, specific, factual, calm, human, action-oriented, in the user's domain. Words exist to make the UI easier to understand and use; each element does one job. If a sentence can be removed without losing understanding, confidence, safety or recovery, remove it.

- **Name things from the user's side.** "Notifications", not "webhook config". No DTO, API, service or permission-internal terms. Keep one name per concept; no synonyms for variety.
- **Actions say what happens:** "Save changes", "Send invitation", "Approve objectives"; never "OK", "Yes", "Submit", "Continue" or "Confirm" when the outcome can be named. An action keeps its name through the flow ("Publish" → "Published").
- **Labels carry meaning.** Descriptions and helper text only for a non-obvious constraint, a consequence, a likely misunderstanding, or information needed to decide; never because a component has a `description` prop.
- **Sentence case** for titles, labels, buttons and headers. Active voice.
- **Errors:** what happened, what it affects, what to do. Factual, no apology or drama.
- **Empty states:** state, one line if needed, one action.
- **Warnings and confirmations** name the real risk; routine actions get no ceremony.
- A human sentence is welcome when a transition, outcome or recovery needs it: plain, specific, proportional. Never narration, simulated conversation or enthusiasm.

**Never write (AI and marketing tells):**
- em dashes in UI copy;
- negative parallelisms: "not X, but Y", "it's not just X, it's Y", "no X, no Y, just Z";
- rhythmic triplets ("fast, simple, and powerful") and stacked adjectives;
- hype and filler: seamless, effortless, powerful, robust, smart, intuitive, unlock, elevate, streamline, leverage, empower, delve, journey, game-changing;
- softeners: simply, just, easily;
- assistant phrasing: "Let's get started", "Here's what you can do", "You're all set!", "We've made it simple to…";
- exclamation marks and emoji;
- a subtitle under every heading, helper text restating the label, banners restating visible state, tooltips on obvious controls, step-by-step narration;
- "Title: subtitle" headings and ALL-CAPS labels, unless the role (`type-eyebrow`) calls for it.

---

## 9. Do's and Don'ts

**Defaults to avoid.** Each is valid only when chosen for a reason, never by default:
- **Generic admin:** every section a bordered card; component examples copied into screens; equal-weight blocks with no hierarchy.
- **Card soup and bento:** cards in cards, equal KPI tiles, three equal feature cards, symmetric grids for asymmetric importance, every settings group floating alone. Boxed columns height-matched with filler (use document + sidebar).
- **Rounded-rectangle monoculture:** every object the same soft rectangle; one radius everywhere.
- **Gray soup:** canvas and surfaces flattened to one value; timid contrast; tiny text everywhere; borders around every group.
- **One-accent syndrome:** black, white and gray plus amber doing all the work.
- **Pastel-pill syndrome:** every state a tinted pill sprinkled for color.
- **Dot legends:** a coloured dot before every status or count, and the segmented status strip with its dot key. Say it in words ("664 of 744 goals are on track", "54 at risk"); colour the number when it needs attention.
- **Stock typography:** hierarchy reduced to `text-sm font-medium text-muted-foreground`; one accented word in a headline; ALL-CAPS eyebrows above every heading.
- **Side-stripe accents:** a thick coloured left or right border on a card, row or callout to carry status, AI or emphasis. Use the status badge, a mark or structure instead.
- **Decorative chrome:** gradients (purple-blue or otherwise), glows, orbs, glass without purpose, neon, dot grids, fake terminals, decorative shadows on static content.
- **Second-wave "less AI" looks:** warm cream with a serif and terracotta accent; near-black with one acid-green accent; broadsheet hairlines with zero radius; tinted near-black for black; "A · B · C" meta strings; "WORD — fragment" labels; a "→" appended to every link; numbered 01/02/03 markers on content that isn't a sequence.
- **Marketing composition in the app:** hero headings, centered sections, icon-tile grids.
- **Ledger detail pages:** heading, divider, four equal facts, label/value rows repeated down the page. Decide what defines the entity and show that.
- **Generated forms:** stacked `label | input` rows mirroring the data model.
- **Icon filler:** an icon beside every heading; `icon + heading + muted sentence` blocks.
- **Motion fluff:** fade-and-slide on every section, hover lifts, bouncing icons, fake progress.
- **Component improvisation:** local button variants, arbitrary radius, shadow, spacing or color, custom badge semantics, ad hoc page headers.
- **Weak action hierarchy:** five equal actions, hidden critical actions, destructive next to safe, success modals.

**Do:**
- Concentrate character in one or two places per screen; keep everything around them quiet.
- Make the most important thing look most important through width, weight, position and contrast, not color alone.
- Let emphasis come from contrast with neighbours: one channel per signal, neighbours quiet.
- Strengthen composition, typography and shared patterns when a screen feels bland; never add decoration.

**Review checklist** (when a visual review is requested; passing lint and tests does not answer these):
- Can the main task and current state be grasped in about three seconds, before reading a sentence?
- Is the page title dominant and supporting information visibly secondary?
- Do containers earn their boundaries? Is anything nested or equal-weight without reason?
- Is the hierarchy from type roles, or does it all read as `text-sm font-medium`?
- Are canvas, surfaces and overlays distinct in dark and light? In light mode, does anything read brown (D-95)? Amber marks and charts stay a clear yellow-gold, or step to ink.
- Would it still feel designed without the amber? Are pastels or icons used as decoration?
- Do items share edges and differ by anchors, so they're told apart before they're read?
- Is any sentence, label or tooltip replaceable by a shape, mark or state? Is anything repeated just because the data exists?
- Are loading, empty, no-results, error and success states designed?
- Does async work visibly feel active, and is every animation functional?
- Could someone name shadcn, Tailwind or the icon library from this screen? Could it belong to any HR template? If yes, it isn't finished.

