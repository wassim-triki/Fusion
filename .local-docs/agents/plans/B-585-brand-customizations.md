# B-585 Brand: many more things a company can make its own, each shown in a preview

User 2026-11-29, on Settings › Brand after the panel (B-584): "i really think we should have abundance of usefull customizations we can do apart from thses, where the previews show it clearly". Picked from a list: **sidebar style**, **sign-in cover**, and in their words "the welcoming text, the sign in bg, the emial in its entirety etc etc". Not picked (offered): logo variants, heading font, help contact, welcome values and photo, Home cover. "etc etc" leaves room: add what fits the same screens, but no second pattern.

## What gets added (each with its preview)

| Part | Choices | Shows on | Lives in |
|---|---|---|---|
| Sidebar style | Light (today) · Tinted (colour at ~8%) · Filled (company colour, ink from `readableText`) | Home preview; the real app's sidebar after save | Identity tenant brand; `brandCss` emits sidebar tokens |
| Sign-in cover | None · Colour band · Pattern (3 drawn, in the company colour) · Photo (upload, JPEG/PNG ≤ 5 MB, cropped 16:9 with the shared image editor); layout: beside the card or behind it | Sign-in preview; the real sign-in and the invitation activation page | Identity: stored like the logo; returned by the public `/brand/companies/{slug}` |
| Welcoming text | Sign-in headline (today fixed "Welcome back") + the existing welcome line; the invitation activation heading ("Join {company}") lead line | Sign-in preview | Identity tenant brand, one text in the company's default language (no per-language copies: i18n speed mode) |
| Email, in its entirety | Sender name (default "{company} via Fusion"), header (logo left / centred / colour band), the invitation's subject, heading, intro and button label with `{first}` `{company}` tokens, footer line (address, help contact) | Invitation preview (rendered by the server, as today) | Identity tenant brand; `FusionEmailLayout` (B-577) reads header and footer for every email; invitation copy overrides only the invitation |

Each text has a "Back to Fusion's wording" reset; empty = Fusion's default, never a blank email.

## Panel (B-584 grows, not redrawn)
Sections grouped by where they show, each group heading a preview tab: **Everywhere** (logo, colour, name, language, sidebar style) · **Sign-in** (cover, headline, welcome line) · **Emails** (sender, header, invitation text, footer) · **Welcome** (message). Picking a section switches the preview to its screen (already done for welcome line and message); clicking a part of the preview still jumps to its section.

## Slices
Board children: B-587 (1), B-588 (2), B-589 (3), B-590 (4).
1. ✓ 2026-11-29. Identity: fields + migration + validation (lengths, token whitelist, image type/size) + public brand read + tests (authz: Brand manage only; cross-tenant negative). Re-run demo data scripts.
2. ✓ 2026-11-29. Sign-in + activation page render cover and headline; sidebar style through `brandCss`; previews draw both.
3. ✓ 2026-11-29. Emails: layout header/footer/sender from the brand; invitation copy overrides; Identity, Core HR, Performance notification tests.
4. ✓ 2026-11-29. Brand panel groups and controls; Brand tests.

## Out
Per-language copies of the texts, fonts, dark-mode logo (offered, not picked).

## Built in slice 1 (what the next slices read)
- `Tenant.Look` (`BrandLook`, jsonb `Look`, `'{}'` reads as Fusion's defaults). Values: sidebar `light|tinted|filled`; cover `none|band|pattern|photo`; pattern `dots|lines|waves` (only with pattern); layout `beside|behind`; email header `left|center|band`. Texts null = Fusion's wording.
- Tokens: sign-in headline, join heading, sender and footer take `{company}`; invitation subject, heading, intro and button take `{first}` and `{company}`. Intro and footer may hold line breaks (`\n`); the rest are one line (no CR/LF, so the sender can't inject headers).
- Save: `PUT /api/identity/brand` takes `look` (absent = unchanged), `coverPhoto` (`keep|replace|remove`, was `LogoChange`, now `ImageChange`) and `coverPhotoData` (base64 JPEG/PNG ≤ 5 MB). A photo cover without a photo is refused; any other cover drops the stored photo.
- Reads: tenant context and the save return `look` (photo as `coverPhotoUrl`); public `/brand/companies/{slug}` adds `signInHeadline`, `joinHeading`, `cover {kind, pattern, layout, photoUrl}` and never the email texts. Photo at `/api/identity/brand/covers/{tenantId}/{version}`, cached for good.
- Slice 3 must HTML-encode every text it puts in an email and fill tokens itself; slice 4 sends `look` on every save. A 5 MB photo is ~6.7 MB of base64: check the gateway's body limit when slice 4 uploads one.

## Built in slice 2
- Sidebar values are `graphite|tinted|filled` (slice 1 said `light`, but the app's sidebar is graphite since B-537; renamed in Identity, no company stored it). Tinted mixes the colour into graphite (light text); filled is the colour, text from `readableText`, the active mark in that text; dark mode deepens both. `brandCss(color, scope?, sidebar)`; the cookie carries `rrggbb[.tinted|.filled]` so the first paint has it. Sign-in only knows the colour and keeps the cookie's style.
- Cover `none` = today's column (Fusion's dots and rings on the colour); `band` = the colour alone; `pattern` = dots, stripes or waves on it; `photo` = the photo under a wash of the colour rising from the foot. `behind` lays the cover under the whole page (fixed on screen) and the form card floats on it; the phone layout has no cover.
- Join heading replaces only the "Join {company}" headings (workforce invitation and a new company's first administrator), not recovery. The Home and Welcome previews' sidebar now wears `graphite-panel` like the app's.
- Slice 4: the preview already reads `BrandDraftView.look` (sidebar, cover, headline); feed it the draft instead of the saved look. `data-brand-part` "headline" (sign-in preview) and "cover" (frame) are marked, not yet in `BrandPart`.

## Built in slice 3
- `FusionEmailLook(Sender, Header, Footer)` (SharedKernel) on `FusionEmailBrand`, `NotificationCompany` and `NotificationAudience.EmailLook`; Identity builds it from `BrandLook.Email`. The layout fills `{company}`, HTML-encodes, keeps footer and intro line breaks, and sets `RenderedEmail.SenderName` ("{company} via Fusion" in the email's language by default); `FusionMailer.From` puts it on the transport's address.
- Header `center` centres logo, heading and lead; `band` puts logo and name on the colour above the card's text (no logo repeated).
- `POST /api/identity/brand/email-preview` takes `look` (same shape as the save; invalid = Fusion's words) and returns `sender`: slice 4 sends the draft look and shows the sender as the inbox line.


## Built in slice 4
- Panel: four cards (Everywhere: logo, colour, name, sidebar, language · Sign-in: cover, headings, welcome line · Emails: sender, header, invitation, footer · Welcome: message), the column scrolls on its own beside the sticky preview. Working on a part brings up its group's screen; the sidebar brings Home unless Home or Welcome is up.
- Every save sends the whole `look`; texts trimmed, empty = Fusion's. The photo is kept in the draft while another cover is tried; save is blocked on a photo cover without one.
- Photo: JPEG or PNG, scaled to 2400 px on its longest side and sent as a JPEG data URL; no crop (deviation, see B-590).
- Preview parts added: `sidebar`, `cover`, `headline`. The sign-in preview now passes the cover to `SignInFrame` (slice 2 had left it out).

## B-591 the preview is the editor (explorer accepted 2026-11-29)
User on B-590's panel: "the editable things should be more clear, and the preview itself should be the editor, not this tall ass sidebar". Explorer `B-591-brand-editor-explorer.html` (artifact LDLmEgNwmkzddNgV2TK2jR), answers in `B-591-brand-editor-explorer.answers.json`; user: "perfect". Picks, to port literally:
- Page: a short panel (logo, colour, name, language, then the four screens as live thumbnails that switch the preview) beside a large preview. Nothing else in the panel; B-590's group cards go.
- Marks: every editable part has a dashed outline and a pencil; its name shows on hover and while selected.
- Styles (sidebar, cover + beside/on top, email top): a small menu of drawn options opens beside the clicked part.
- Words (sign-in heading and welcome line, sender, subject, email heading, message, button, footer, welcome message): typed on the page; a small bar beside it inserts First name / Company as pills and resets to Fusion's words. Enter ends one-line texts, Escape closes.
- User notes: the Welcome preview mimics the real joiner Welcome (`apps/shell/src/features/home/home-welcome.tsx`), not a stand-in card. In every preview, parts that need real data (tiles, lists, people) are skeletons; only the brand's own parts are drawn real.

## Built in B-591
- `PartEditor` (@repo/auth brand-previews): `labels` marks parts, `texts` makes a part typeable (max, tokens, multiline, placeholder), `onText` gets the raw text ("" = Fusion's), `menu` is what opens beside a style part. `Words` is the typeable text: display fills names; picked, it becomes contentEditable keyed fresh so React never fights the typing.
- Fusion's default words for the editable texts live in `BRAND_WORDS` (preview-text.ts): keep them in step with Identity's `invitation-*.json` and the join pages when those change.
- `SignInFrame` takes `welcome` (a node) so the editor can type the welcome line in the cover column.
